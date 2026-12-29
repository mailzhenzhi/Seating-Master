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

// IPC 處理常式：資料存取於「班級座位編排系統-資料」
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
    const configFile = path.join(dataDir, 'config.json');
    let config = null;
    if (fs.existsSync(configFile)) {
      config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
    }

    let classes = [];
    const history = [];

    // 優先讀取第二層結構資料夾：[學年]_[班級]_[班級名稱]/
    if (fs.existsSync(dataDir)) {
      const entries = fs.readdirSync(dataDir, { withFileTypes: true });
      for (const entry of entries) {
        if (
          entry.isDirectory() &&
          entry.name !== 'classes' &&
          entry.name !== 'history' &&
          entry.name !== '系統操作紀錄' &&
          entry.name !== '.app_data'
        ) {
          const classDir = path.join(dataDir, entry.name);
          const classFile = path.join(classDir, 'class.json');
          if (fs.existsSync(classFile)) {
            try {
              const classMeta = JSON.parse(fs.readFileSync(classFile, 'utf8'));
              const studentsFile = path.join(classDir, 'students.json');
              const cadresFile = path.join(classDir, 'cadres.json');
              const rulesFile = path.join(classDir, 'rules.json');
              const historyFile = path.join(classDir, 'history.json');

              const students = fs.existsSync(studentsFile)
                ? JSON.parse(fs.readFileSync(studentsFile, 'utf8'))
                : [];
              const cadres = fs.existsSync(cadresFile)
                ? JSON.parse(fs.readFileSync(cadresFile, 'utf8'))
                : [];
              const avoidanceRules = fs.existsSync(rulesFile)
                ? JSON.parse(fs.readFileSync(rulesFile, 'utf8'))
                : [];

              if (fs.existsSync(historyFile)) {
                try {
                  const hList = JSON.parse(fs.readFileSync(historyFile, 'utf8'));
                  if (Array.isArray(hList)) {
                    history.push(...hList);
                  }
                } catch (e) {}
              }

              classes.push({
                ...classMeta,
                students,
                cadres,
                avoidanceRules,
              });
            } catch (err) {
              console.error('讀取班級目錄失敗:', entry.name, err);
            }
          }
        }
      }
    }

    // 若第二層資料夾尚未建立，相容讀取舊版 classes.json
    if (classes.length === 0) {
      const classesFile = path.join(dataDir, 'classes.json');
      if (fs.existsSync(classesFile)) {
        try {
          const oldClasses = JSON.parse(fs.readFileSync(classesFile, 'utf8'));
          if (Array.isArray(oldClasses)) {
            classes = oldClasses;
          }
        } catch (e) {}
      }
    }

    // 若各班資料夾內無歷史紀錄，相容讀取全域 history.json
    if (history.length === 0) {
      const historyFile = path.join(dataDir, 'history.json');
      if (fs.existsSync(historyFile)) {
        try {
          const oldHist = JSON.parse(fs.readFileSync(historyFile, 'utf8'));
          if (Array.isArray(oldHist)) {
            history.push(...oldHist);
          }
        } catch (e) {}
      }
    }

    // 讀取班級座位編排系統-資料層中的 users.json (使用者帳號與加鹽雜湊密碼)
    const usersFile = path.join(dataDir, 'users.json');
    let users = null;
    if (fs.existsSync(usersFile)) {
      try {
        const parsedUsers = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
        if (Array.isArray(parsedUsers)) {
          users = parsedUsers;
        }
      } catch (e) {}
    }

    return { success: true, classes, config, history, users };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('save-local-data', (event, payload) => {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // 1. 清理根目錄下舊的 classes.json 與 history.json（確保「班級座位編排系統-資料」根目錄只有乾淨的各班資料夾）
    const rootClassesFile = path.join(dataDir, 'classes.json');
    if (fs.existsSync(rootClassesFile)) {
      try { fs.unlinkSync(rootClassesFile); } catch (e) {}
    }
    const rootHistoryFile = path.join(dataDir, 'history.json');
    if (fs.existsSync(rootHistoryFile)) {
      try { fs.unlinkSync(rootHistoryFile); } catch (e) {}
    }

    if (payload.classes !== undefined && Array.isArray(payload.classes)) {
      const currentClassIds = new Set(payload.classes.map((c) => c.id));
      const currentFolderNames = new Set(payload.classes.map((c) => getClassFolderName(c)));

      // 2. 徹底清理已被刪除或因更名/變更學年年級而廢棄的舊班級資料夾
      if (fs.existsSync(dataDir)) {
        const entries = fs.readdirSync(dataDir, { withFileTypes: true });
        for (const entry of entries) {
          if (
            entry.isDirectory() &&
            entry.name !== 'classes' &&
            entry.name !== 'history' &&
            entry.name !== '.app_data'
          ) {
            const classDir = path.join(dataDir, entry.name);
            const classFile = path.join(classDir, 'class.json');
            let shouldDelete = false;

            if (fs.existsSync(classFile)) {
              try {
                const meta = JSON.parse(fs.readFileSync(classFile, 'utf8'));
                if (meta.id) {
                  if (!currentClassIds.has(meta.id)) {
                    shouldDelete = true;
                  } else {
                    // 若此 id 存在，但目前的預期資料夾名稱與現有資料夾不符 (例如修改了班級名稱、學年、年級)，將舊資料夾清除
                    const targetCls = payload.classes.find((c) => c.id === meta.id);
                    if (targetCls && getClassFolderName(targetCls) !== entry.name) {
                      shouldDelete = true;
                    }
                  }
                } else if (!currentFolderNames.has(entry.name)) {
                  shouldDelete = true;
                }
              } catch (e) {
                if (!currentFolderNames.has(entry.name)) {
                  shouldDelete = true;
                }
              }
            } else if (!currentFolderNames.has(entry.name)) {
              shouldDelete = true;
            }

            if (shouldDelete) {
              try {
                fs.rmSync(classDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
              } catch (err) {
                console.error('刪除舊班級資料夾失敗:', entry.name, err);
              }
            }
          }
        }
      }

      // 3. 第二層資料夾依【學年_班級_班級名稱】建立，內層檔案均以標準英文命名
      for (const cls of payload.classes) {
        if (!cls || !cls.id) continue;
        const folderName = getClassFolderName(cls);
        const classFolder = path.join(dataDir, folderName);
        if (!fs.existsSync(classFolder)) {
          fs.mkdirSync(classFolder, { recursive: true });
        }

        // 3-1. class.json (班級網格與基本設定)
        const classMeta = {
          id: cls.id,
          ownerId: cls.ownerId,
          name: cls.name,
          academicYear: cls.academicYear,
          grade: cls.grade,
          rows: cls.rows,
          cols: cls.cols,
          seats: cls.seats,
          updatedAt: cls.updatedAt || new Date().toISOString(),
        };
        fs.writeFileSync(path.join(classFolder, 'class.json'), JSON.stringify(classMeta, null, 2), 'utf8');

        // 3-2. students.json (學生名冊)
        fs.writeFileSync(path.join(classFolder, 'students.json'), JSON.stringify(cls.students || [], null, 2), 'utf8');

        // 3-3. cadres.json (幹部配置)
        fs.writeFileSync(path.join(classFolder, 'cadres.json'), JSON.stringify(cls.cadres || [], null, 2), 'utf8');

        // 3-4. rules.json (排座與避讓規則)
        fs.writeFileSync(path.join(classFolder, 'rules.json'), JSON.stringify(cls.avoidanceRules || [], null, 2), 'utf8');

        // 3-5. history.json (班級歷史快照)
        if (payload.history && Array.isArray(payload.history)) {
          const classHist = payload.history.filter((h) => h.classId === cls.id);
          fs.writeFileSync(path.join(classFolder, 'history.json'), JSON.stringify(classHist, null, 2), 'utf8');
        }
      }
    }

    if (payload.config !== undefined) {
      fs.writeFileSync(path.join(dataDir, 'config.json'), JSON.stringify(payload.config, null, 2), 'utf8');
    }

    if (payload.history !== undefined) {
      fs.writeFileSync(path.join(dataDir, 'history.json'), JSON.stringify(payload.history, null, 2), 'utf8');
    }

    // 儲存使用者帳號與加鹽雜湊密碼至「班級座位編排系統-資料」層的 users.json
    if (payload.users !== undefined && Array.isArray(payload.users)) {
      fs.writeFileSync(path.join(dataDir, 'users.json'), JSON.stringify(payload.users, null, 2), 'utf8');
    }

    return { success: true, dataDir };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC 處理常式：徹底刪除指定班級之實體磁碟資料夾與相關檔案
ipcMain.handle('delete-class', (event, arg) => {
  try {
    const classId = typeof arg === 'string' ? arg : arg?.classId;
    const folderName = typeof arg === 'object' ? arg?.folderName : undefined;

    if (!fs.existsSync(dataDir)) return { success: true };

    const entries = fs.readdirSync(dataDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.isDirectory() &&
        entry.name !== 'classes' &&
        entry.name !== 'history' &&
        entry.name !== '系統操作紀錄' &&
        entry.name !== '.app_data'
      ) {
        const classDir = path.join(dataDir, entry.name);
        const classFile = path.join(classDir, 'class.json');
        let isTarget = false;

        if (folderName && entry.name === folderName) {
          isTarget = true;
        } else if (fs.existsSync(classFile)) {
          try {
            const meta = JSON.parse(fs.readFileSync(classFile, 'utf8'));
            if (meta.id === classId) {
              isTarget = true;
            }
          } catch (e) {}
        }

        if (isTarget) {
          try {
            fs.rmSync(classDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
          } catch (err) {
            console.error('刪除指定班級資料夾失敗:', entry.name, err);
          }
        }
      }
    }

    // 更新 classes.json
    const classesFile = path.join(dataDir, 'classes.json');
    if (fs.existsSync(classesFile)) {
      try {
        const list = JSON.parse(fs.readFileSync(classesFile, 'utf8'));
        if (Array.isArray(list)) {
          const filtered = list.filter((c) => c.id !== classId);
          fs.writeFileSync(classesFile, JSON.stringify(filtered, null, 2), 'utf8');
        }
      } catch (e) {}
    }

    // 更新 history.json
    const historyFile = path.join(dataDir, 'history.json');
    if (fs.existsSync(historyFile)) {
      try {
        const history = JSON.parse(fs.readFileSync(historyFile, 'utf8'));
        if (Array.isArray(history)) {
          const filtered = history.filter((h) => h.classId !== classId);
          fs.writeFileSync(historyFile, JSON.stringify(filtered, null, 2), 'utf8');
        }
      } catch (e) {}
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
