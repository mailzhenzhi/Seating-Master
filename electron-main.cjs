const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// 捕獲所有未捕獲的異常並以視窗彈出，避免無聲閃退
process.on('uncaughtException', (error) => {
  try {
    dialog.showErrorBox('程式啟動錯誤', error.stack || error.message);
  } catch (e) {
    console.error(error);
  }
});

process.on('unhandledRejection', (reason) => {
  try {
    dialog.showErrorBox('非同步錯誤', String(reason));
  } catch (e) {
    console.error(reason);
  }
});

// 計算「班級座位編排系統-資料」路徑：
// 在已打包的 exe 中，放在 exe 檔案同一個資料夾；在開發時放在專案根目錄
function getDataDirectory() {
  const baseDir = app.isPackaged
    ? (process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath))
    : process.cwd();
  const targetDir = path.join(baseDir, '班級座位編排系統-資料');
  if (!fs.existsSync(targetDir)) {
    try {
      fs.mkdirSync(targetDir, { recursive: true });
    } catch (err) {
      console.error('建立資料夾失敗:', err);
    }
  }
  return targetDir;
}

const dataDir = getDataDirectory();

// 真正的便攜化（Green Portable）：
// 將 Chromium 的 LocalStorage、Session、Cookies 等所有暫存目錄統一設在「班級座位編排系統-資料/.app_data」
// 當使用者將整個軟體資料夾或資料夾刪除時，所有快取與資料保證 100% 徹底清空，絕對不殘留在作業系統的 AppData\Roaming 中！
try {
  const portableUserData = path.join(dataDir, '.app_data');
  if (!fs.existsSync(portableUserData)) {
    fs.mkdirSync(portableUserData, { recursive: true });
  }
  app.setPath('userData', portableUserData);
} catch (err) {
  console.warn('設定便攜式 userData 失敗:', err);
}

function sanitizeFolderName(str) {
  return String(str || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_');
}

function getClassFolderName(cls) {
  let year = sanitizeFolderName(cls.academicYear || '114-1');
  const match = year.match(/(\d+)學年度第(\d+)學期/);
  if (match) {
    year = `${match[1]}-${match[2]}`;
  }
  const grade = sanitizeFolderName(cls.grade || '一年級');
  const name = sanitizeFolderName(cls.name || '一年一班');
  return `${year}_${grade}_${name}`;
}

function stripBom(text) {
  return String(text || '').replace(/^\uFEFF/, '');
}

function readJsonFileSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(stripBom(raw));
  } catch (err) {
    console.warn('讀取 JSON 檔案失敗:', filePath, err.message);
    return null;
  }
}

function writeFileAtomicSync(targetPath, content) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  try {
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    try {
      fs.writeFileSync(targetPath, content, 'utf8');
    } finally {
      if (fs.existsSync(tmpPath)) {
        try { fs.unlinkSync(tmpPath); } catch (e) {}
      }
    }
  }
}

function archiveLegacyFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return;
    const backupDir = path.join(dataDir, '.legacy_backup');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dest = path.join(backupDir, `${stamp}_${path.basename(filePath)}`);
    fs.renameSync(filePath, dest);
  } catch (err) {
    console.warn('備份舊版檔案失敗:', filePath, err.message);
  }
}

const RESERVED_DIRS = new Set(['classes', 'history', '系統操作紀錄', '.app_data', '.legacy_backup']);

function flattenHistoryPayload(rawHistory) {
  const list = [];
  if (!rawHistory) return list;
  if (Array.isArray(rawHistory)) {
    for (const item of rawHistory) {
      if (item && typeof item === 'object') list.push(item);
    }
    return list;
  }
  if (typeof rawHistory === 'object') {
    for (const [classId, items] of Object.entries(rawHistory)) {
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (item && typeof item === 'object') {
          list.push(item.classId ? item : { ...item, classId });
        }
      }
    }
  }
  return list;
}

function mergeClassRecord(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;
  const existingTime = new Date(existing.updatedAt || 0).getTime();
  const incomingTime = new Date(incoming.updatedAt || 0).getTime();
  const preferIncoming = Number.isNaN(existingTime) || incomingTime >= existingTime;
  const primary = preferIncoming ? incoming : existing;
  const fallback = preferIncoming ? existing : incoming;
  return {
    ...fallback,
    ...primary,
    students: Array.isArray(primary.students) && primary.students.length > 0 ? primary.students : (Array.isArray(fallback.students) ? fallback.students : []),
    cadres: Array.isArray(primary.cadres) && primary.cadres.length > 0 ? primary.cadres : (Array.isArray(fallback.cadres) ? fallback.cadres : []),
    avoidanceRules: Array.isArray(primary.avoidanceRules) && primary.avoidanceRules.length > 0 ? primary.avoidanceRules : (Array.isArray(fallback.avoidanceRules) ? fallback.avoidanceRules : []),
    rowPreferences: Array.isArray(primary.rowPreferences) && primary.rowPreferences.length > 0 ? primary.rowPreferences : (Array.isArray(fallback.rowPreferences) ? fallback.rowPreferences : []),
    excludedRowsByStudent:
      primary.excludedRowsByStudent && Object.keys(primary.excludedRowsByStudent).length > 0
        ? primary.excludedRowsByStudent
        : (fallback.excludedRowsByStudent || {}),
    preAssignmentPresets:
      Array.isArray(primary.preAssignmentPresets) && primary.preAssignmentPresets.length > 0
        ? primary.preAssignmentPresets
        : (Array.isArray(fallback.preAssignmentPresets) ? fallback.preAssignmentPresets : []),
  };
}

function registerClass(map, cls) {
  if (!cls || typeof cls !== 'object' || Array.isArray(cls)) return;
  const id = cls.id || `class_legacy_${sanitizeFolderName(cls.academicYear || '114-1')}_${sanitizeFolderName(cls.grade || '一年級')}_${sanitizeFolderName(cls.name || '未命名班級')}`;
  const normalized = { ...cls, id };
  map.set(id, mergeClassRecord(map.get(id), normalized));
}

function registerHistoryItem(map, item, fallbackClassId) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return;
  const classId = item.classId || fallbackClassId || (item.classSnapshot && item.classSnapshot.id) || '';
  const createdAt = item.createdAt || new Date().toISOString();
  const id = item.id || `history_legacy_${classId}_${createdAt}`;
  if (!map.has(id)) {
    map.set(id, { ...item, id, classId, createdAt });
  }
}

ipcMain.handle('get-data-dir', () => dataDir);

ipcMain.handle('open-data-folder', async () => {
  if (fs.existsSync(dataDir)) {
    await shell.openPath(dataDir);
    return { success: true };
  }
  return { success: false, message: '資料夾尚未建立' };
});

ipcMain.handle('load-local-data', () => {
  try {
    const config = readJsonFileSafe(path.join(dataDir, 'config.json'));
    const classMap = new Map();
    const historyMap = new Map();

    const rootClassesParsed = readJsonFileSafe(path.join(dataDir, 'classes.json'));
    if (Array.isArray(rootClassesParsed)) {
      for (const c of rootClassesParsed) registerClass(classMap, c);
    } else if (rootClassesParsed && Array.isArray(rootClassesParsed.classes)) {
      for (const c of rootClassesParsed.classes) registerClass(classMap, c);
    }

    const legacyClassesDir = path.join(dataDir, 'classes');
    if (fs.existsSync(legacyClassesDir)) {
      try {
        const files = fs.readdirSync(legacyClassesDir);
        for (const f of files) {
          if (!f.endsWith('.json')) continue;
          const parsed = readJsonFileSafe(path.join(legacyClassesDir, f));
          if (parsed) registerClass(classMap, parsed);
        }
      } catch (err) {
        console.warn('讀取舊版 classes/ 資料夾失敗:', err.message);
      }
    }

    const rootHistoryParsed = readJsonFileSafe(path.join(dataDir, 'history.json'));
    if (Array.isArray(rootHistoryParsed)) {
      for (const h of rootHistoryParsed) registerHistoryItem(historyMap, h);
    } else if (rootHistoryParsed && typeof rootHistoryParsed === 'object') {
      for (const [cid, list] of Object.entries(rootHistoryParsed)) {
        if (!Array.isArray(list)) continue;
        for (const h of list) registerHistoryItem(historyMap, h, cid);
      }
    }

    const legacyHistoryDir = path.join(dataDir, 'history');
    if (fs.existsSync(legacyHistoryDir)) {
      try {
        const files = fs.readdirSync(legacyHistoryDir);
        for (const f of files) {
          if (!f.endsWith('.json')) continue;
          const fallbackClassId = f.replace(/\.json$/i, '');
          const parsed = readJsonFileSafe(path.join(legacyHistoryDir, f));
          if (Array.isArray(parsed)) {
            for (const h of parsed) registerHistoryItem(historyMap, h, fallbackClassId);
          }
        }
      } catch (err) {
        console.warn('讀取舊版 history/ 資料夾失敗:', err.message);
      }
    }

    if (fs.existsSync(dataDir)) {
      const entries = fs.readdirSync(dataDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() || RESERVED_DIRS.has(entry.name)) continue;
        const classDir = path.join(dataDir, entry.name);
        const classFile = path.join(classDir, 'class.json');
        if (!fs.existsSync(classFile)) continue;

        const classMeta = readJsonFileSafe(classFile);
        if (!classMeta || typeof classMeta !== 'object') continue;

        const studentsFile = readJsonFileSafe(path.join(classDir, 'students.json'));
        const cadresFile = readJsonFileSafe(path.join(classDir, 'cadres.json'));
        const rulesFile = readJsonFileSafe(path.join(classDir, 'rules.json'));
        const rowPrefsFile = readJsonFileSafe(path.join(classDir, 'rowPreferences.json'));
        const excludedRowsFile = readJsonFileSafe(path.join(classDir, 'excludedRows.json'));
        const preAssignmentsFile = readJsonFileSafe(path.join(classDir, 'preAssignments.json'));
        const historyFile = readJsonFileSafe(path.join(classDir, 'history.json'));

        const students = Array.isArray(studentsFile) && studentsFile.length > 0
          ? studentsFile
          : (Array.isArray(classMeta.students) ? classMeta.students : []);
        const cadres = Array.isArray(cadresFile) && cadresFile.length > 0
          ? cadresFile
          : (Array.isArray(classMeta.cadres) ? classMeta.cadres : []);
        const avoidanceRules = Array.isArray(rulesFile) && rulesFile.length > 0
          ? rulesFile
          : (Array.isArray(classMeta.avoidanceRules) ? classMeta.avoidanceRules : []);
        const rowPreferences = Array.isArray(rowPrefsFile) && rowPrefsFile.length > 0
          ? rowPrefsFile
          : (Array.isArray(classMeta.rowPreferences) ? classMeta.rowPreferences : []);
        const excludedRowsByStudent =
          excludedRowsFile && typeof excludedRowsFile === 'object' && !Array.isArray(excludedRowsFile) && Object.keys(excludedRowsFile).length > 0
            ? excludedRowsFile
            : (classMeta.excludedRowsByStudent || {});
        const preAssignmentPresets = Array.isArray(preAssignmentsFile) && preAssignmentsFile.length > 0
          ? preAssignmentsFile
          : (Array.isArray(classMeta.preAssignmentPresets) ? classMeta.preAssignmentPresets : []);

        if (Array.isArray(historyFile)) {
          for (const h of historyFile) registerHistoryItem(historyMap, h, classMeta.id);
        }

        registerClass(classMap, {
          ...classMeta,
          students,
          cadres,
          avoidanceRules,
          rowPreferences,
          excludedRowsByStudent,
          preAssignmentPresets,
        });
      }
    }

    const parsedUsers = readJsonFileSafe(path.join(dataDir, 'users.json'));
    const users = Array.isArray(parsedUsers) ? parsedUsers : null;

    return {
      success: true,
      classes: Array.from(classMap.values()),
      config,
      history: Array.from(historyMap.values()),
      users,
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('save-local-data', (event, payload) => {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const hasHistoryPayload = payload && payload.history !== undefined;
    const flatHistory = hasHistoryPayload ? flattenHistoryPayload(payload.history) : null;

    if (payload && payload.classes !== undefined && Array.isArray(payload.classes)) {
      const validClasses = payload.classes.filter((c) => c && typeof c === 'object' && c.id);

      if (validClasses.length > 0) {
        const expectedFolderById = new Map();
        for (const cls of validClasses) {
          expectedFolderById.set(cls.id, getClassFolderName(cls));
        }

        const entries = fs.readdirSync(dataDir, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isDirectory() || RESERVED_DIRS.has(entry.name)) continue;
          const classDir = path.join(dataDir, entry.name);
          const classFile = path.join(classDir, 'class.json');
          if (!fs.existsSync(classFile)) continue;

          const meta = readJsonFileSafe(classFile);
          if (!meta || !meta.id) continue;

          const targetFolder = expectedFolderById.get(meta.id);
          if (targetFolder && targetFolder !== entry.name) {
            try {
              fs.rmSync(classDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
            } catch (err) {
              console.error('刪除更名後的舊班級資料夾失敗:', entry.name, err);
            }
          }
        }

        for (const cls of validClasses) {
          const folderName = expectedFolderById.get(cls.id);
          const classFolder = path.join(dataDir, folderName);
          if (!fs.existsSync(classFolder)) {
            fs.mkdirSync(classFolder, { recursive: true });
          }

          const {
            students: rawStudents,
            cadres: rawCadres,
            avoidanceRules: rawRules,
            ...restMeta
          } = cls;

          const classMeta = {
            ...restMeta,
            id: cls.id,
            ownerId: cls.ownerId,
            coManagerIds: cls.coManagerIds,
            notificationTime: cls.notificationTime,
            name: cls.name,
            academicYear: cls.academicYear,
            grade: cls.grade,
            rows: cls.rows,
            cols: cls.cols,
            seats: cls.seats,
            rowPreferences: cls.rowPreferences || [],
            excludedRowsByStudent: cls.excludedRowsByStudent || {},
            preAssignmentPresets: cls.preAssignmentPresets || [],
            updatedAt: cls.updatedAt || new Date().toISOString(),
          };
          writeFileAtomicSync(path.join(classFolder, 'class.json'), JSON.stringify(classMeta, null, 2));
          writeFileAtomicSync(path.join(classFolder, 'students.json'), JSON.stringify(rawStudents || [], null, 2));
          writeFileAtomicSync(path.join(classFolder, 'cadres.json'), JSON.stringify(rawCadres || [], null, 2));
          writeFileAtomicSync(path.join(classFolder, 'rules.json'), JSON.stringify(rawRules || [], null, 2));
          writeFileAtomicSync(path.join(classFolder, 'rowPreferences.json'), JSON.stringify(cls.rowPreferences || [], null, 2));
          writeFileAtomicSync(path.join(classFolder, 'excludedRows.json'), JSON.stringify(cls.excludedRowsByStudent || {}, null, 2));
          writeFileAtomicSync(path.join(classFolder, 'preAssignments.json'), JSON.stringify(cls.preAssignmentPresets || [], null, 2));

          if (flatHistory !== null) {
            const classHist = flatHistory.filter((h) => h.classId === cls.id);
            writeFileAtomicSync(path.join(classFolder, 'history.json'), JSON.stringify(classHist, null, 2));
          }
        }

        const rootClassesFile = path.join(dataDir, 'classes.json');
        if (fs.existsSync(rootClassesFile)) {
          archiveLegacyFile(rootClassesFile);
        }
      }
    }

    if (flatHistory !== null) {
      writeFileAtomicSync(path.join(dataDir, 'history.json'), JSON.stringify(flatHistory, null, 2));

      if (fs.existsSync(dataDir)) {
        const entries = fs.readdirSync(dataDir, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isDirectory() || RESERVED_DIRS.has(entry.name)) continue;
          const classDir = path.join(dataDir, entry.name);
          const classFile = path.join(classDir, 'class.json');
          if (!fs.existsSync(classFile)) continue;
          const meta = readJsonFileSafe(classFile);
          if (!meta || !meta.id) continue;
          const classHist = flatHistory.filter((h) => h.classId === meta.id);
          writeFileAtomicSync(path.join(classDir, 'history.json'), JSON.stringify(classHist, null, 2));
        }
      }
    }

    if (payload && payload.config !== undefined) {
      writeFileAtomicSync(path.join(dataDir, 'config.json'), JSON.stringify(payload.config, null, 2));
    }

    if (payload && payload.users !== undefined && Array.isArray(payload.users)) {
      writeFileAtomicSync(path.join(dataDir, 'users.json'), JSON.stringify(payload.users, null, 2));
    }

    return { success: true, dataDir };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('delete-class', (event, arg) => {
  try {
    const classId = typeof arg === 'string' ? arg : arg?.classId;
    const folderName = typeof arg === 'object' ? arg?.folderName : undefined;

    if (!fs.existsSync(dataDir)) return { success: true };

    const entries = fs.readdirSync(dataDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || RESERVED_DIRS.has(entry.name)) continue;
      const classDir = path.join(dataDir, entry.name);
      const classFile = path.join(classDir, 'class.json');
      let isTarget = false;

      if (folderName && entry.name === folderName && fs.existsSync(classFile)) {
        const meta = readJsonFileSafe(classFile);
        if (!classId || !meta || !meta.id || meta.id === classId) {
          isTarget = true;
        }
      } else if (fs.existsSync(classFile)) {
        const meta = readJsonFileSafe(classFile);
        if (meta && meta.id === classId) {
          isTarget = true;
        }
      }

      if (isTarget) {
        try {
          fs.rmSync(classDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
        } catch (err) {
          console.error('刪除指定班級資料夾失敗:', entry.name, err);
        }
      }
    }

    const classesFile = path.join(dataDir, 'classes.json');
    if (fs.existsSync(classesFile)) {
      const list = readJsonFileSafe(classesFile);
      if (Array.isArray(list)) {
        const filtered = list.filter((c) => c && c.id !== classId);
        writeFileAtomicSync(classesFile, JSON.stringify(filtered, null, 2));
      }
    }

    const historyFile = path.join(dataDir, 'history.json');
    if (fs.existsSync(historyFile)) {
      const history = readJsonFileSafe(historyFile);
      if (Array.isArray(history)) {
        const filtered = history.filter((h) => h && h.classId !== classId);
        writeFileAtomicSync(historyFile, JSON.stringify(filtered, null, 2));
      } else if (history && typeof history === 'object') {
        delete history[classId];
        writeFileAtomicSync(historyFile, JSON.stringify(history, null, 2));
      }
    }

    return { success: true };
  } catch (err) {
    console.error('刪除班級失敗:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('load-license', () => {
  try {
    const licFile = path.join(dataDir, 'license.json');
    if (fs.existsSync(licFile)) {
      const data = JSON.parse(fs.readFileSync(licFile, 'utf8'));
      return { success: true, license: data };
    }
    return { success: true, license: null };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('save-license', (event, licenseData) => {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const licFile = path.join(dataDir, 'license.json');
    fs.writeFileSync(licFile, JSON.stringify(licenseData, null, 2), 'utf8');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// ==========================================
// 系統操作紀錄 IPC 處理常式 (每日獨立檔案儲存於「班級座位編排系統-資料/系統操作紀錄/」)
// ==========================================
const getLogsDir = () => path.join(dataDir, '系統操作紀錄');

// 記錄單次操作紀錄 (寫入或附加至當日 JSON 檔案中)
ipcMain.handle('record-operation-log', (event, logEntry) => {
  try {
    const logsFolder = getLogsDir();
    if (!fs.existsSync(logsFolder)) {
      fs.mkdirSync(logsFolder, { recursive: true });
    }

    const dateStr = logEntry.dateStr || new Date().toISOString().split('T')[0];
    const logFilePath = path.join(logsFolder, `${dateStr}.json`);

    let dailyLogs = [];
    if (fs.existsSync(logFilePath)) {
      try {
        const content = fs.readFileSync(logFilePath, 'utf8');
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) {
          dailyLogs = parsed;
        }
      } catch (e) {
        console.warn('解析歷史紀錄檔案異常，將覆蓋重建:', logFilePath);
      }
    }

    dailyLogs.push(logEntry);
    fs.writeFileSync(logFilePath, JSON.stringify(dailyLogs, null, 2), 'utf8');
    return { success: true };
  } catch (err) {
    console.error('寫入操作紀錄失敗:', err);
    return { success: false, error: err.message };
  }
});

// 取得所有具備操作紀錄的日期列表 (由近至遠排序)
ipcMain.handle('get-operation-log-dates', () => {
  try {
    const logsFolder = getLogsDir();
    if (!fs.existsSync(logsFolder)) {
      return { success: true, dates: [] };
    }

    const files = fs.readdirSync(logsFolder);
    const dates = files
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace('.json', ''))
      .sort((a, b) => b.localeCompare(a));

    return { success: true, dates };
  } catch (err) {
    return { success: false, error: err.message, dates: [] };
  }
});

// 讀取指定日期的操作紀錄列表
ipcMain.handle('get-operation-logs-by-date', (event, dateStr) => {
  try {
    const logsFolder = getLogsDir();
    const logFilePath = path.join(logsFolder, `${dateStr}.json`);
    if (fs.existsSync(logFilePath)) {
      const content = fs.readFileSync(logFilePath, 'utf8');
      const parsed = JSON.parse(content);
      return { success: true, logs: Array.isArray(parsed) ? parsed : [] };
    }
    return { success: true, logs: [] };
  } catch (err) {
    return { success: false, error: err.message, logs: [] };
  }
});

// 取得所有日期的操作紀錄字典 (備份打包使用)
ipcMain.handle('get-all-operation-logs', () => {
  try {
    const logsFolder = getLogsDir();
    const result = {};
    if (fs.existsSync(logsFolder)) {
      const files = fs.readdirSync(logsFolder);
      for (const file of files) {
        if (file.endsWith('.json')) {
          const dateStr = file.replace('.json', '');
          try {
            const content = fs.readFileSync(path.join(logsFolder, file), 'utf8');
            const parsed = JSON.parse(content);
            if (Array.isArray(parsed)) {
              result[dateStr] = parsed;
            }
          } catch (e) {}
        }
      }
    }
    return { success: true, logsMap: result };
  } catch (err) {
    return { success: false, error: err.message, logsMap: {} };
  }
});

// 還原儲存所有日期的操作紀錄 (資料還原使用)
ipcMain.handle('save-all-operation-logs', (event, logsMap) => {
  try {
    const logsFolder = getLogsDir();
    if (!fs.existsSync(logsFolder)) {
      fs.mkdirSync(logsFolder, { recursive: true });
    }
    if (logsMap && typeof logsMap === 'object') {
      for (const [dateStr, list] of Object.entries(logsMap)) {
        if (Array.isArray(list)) {
          const targetFile = path.join(logsFolder, `${dateStr}.json`);
          fs.writeFileSync(targetFile, JSON.stringify(list, null, 2), 'utf8');
        }
      }
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

let mainWindow = null;

if (process.platform === 'win32') {
  app.setAppUserModelId('com.seating.master');
}

function getAppIconPath() {
  const candidates = [
    path.join(__dirname, 'public', 'icon.ico'),
    path.join(__dirname, 'dist', 'icon.ico'),
    path.join(__dirname, 'public', 'icon.png'),
    path.join(__dirname, 'dist', 'icon.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function createWindows() {
  const iconPath = getAppIconPath();

  // 建立主應用視窗 (直接開啟顯示主軟體畫面)
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: '班級座位編排系統',
    icon: iconPath,
    backgroundColor: '#0f172a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: false,
    },
    show: true,
  });

  mainWindow.maximize();
  Menu.setApplicationMenu(null);

  const indexPath = path.join(__dirname, 'dist', 'index.html');
  if (!fs.existsSync(indexPath)) {
    dialog.showErrorBox(
      '找不到系統畫面檔案 (dist/index.html)',
      `找不到前端編譯檔案：\n${indexPath}\n\n請先在命令提示字元執行「npm run build」！`
    );
    return;
  }

  mainWindow.loadFile(indexPath).catch((err) => {
    dialog.showErrorBox('載入頁面失敗', `無法載入主頁面：\n${err.message}`);
  });

  // 監聽失敗
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    dialog.showErrorBox(
      '頁面載入錯誤',
      `錯誤代碼：${errorCode}\n說明：${errorDescription}\n路徑：${validatedURL}`
    );
  });

  // 快捷鍵 F11 全螢幕 / F12 開發者工具
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    } else if ((input.control && input.shift && input.key.toLowerCase() === 'i') || input.key === 'F12') {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindows);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindows();
  }
});
