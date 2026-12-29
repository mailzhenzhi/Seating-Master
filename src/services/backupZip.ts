import JSZip from 'jszip';
import {
  loadAllClasses,
  loadAppConfig,
  saveAppConfig,
  loadClassHistory,
  normalizeClassData,
  mergeClassesById,
  mergeHistoryFromDisk,
  safeReadJson,
} from './storage';
import {
  loadOfflineLicense,
  saveOfflineLicense,
} from './api';
import { getAllAuditLogsMap, restoreAllAuditLogs, AuditLogEntry } from './auditLogService';
import { getAllUsersSync, mergeUsers, saveUsers } from './userService';
import { ClassData, LicenseRecord, SeatingHistorySnapshot, AppConfig } from '../types/seating';
import { UserAccount } from '../types/user';

export interface BackupDataBundle {
  meta: {
    generator: string;
    version: string;
    exportedAt: string;
    classCount: number;
    hasLicense: boolean;
  };
  config: AppConfig;
  classes: ClassData[];
  license: LicenseRecord | null;
  history: Record<string, SeatingHistorySnapshot[]>;
  users?: UserAccount[];
}

function sanitizeFolderName(str: string): string {
  return String(str || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_');
}

export function getClassFolderName(cls: ClassData): string {
  let year = sanitizeFolderName(cls.academicYear || '114-1');
  const match = year.match(/(\d+)學年度第(\d+)學期/);
  if (match) {
    year = `${match[1]}-${match[2]}`;
  }
  const grade = sanitizeFolderName(cls.grade || '一年級');
  const name = sanitizeFolderName(cls.name || '一年一班');
  return `${year}_${grade}_${name}`;
}

export function getFullBackupBundle(): BackupDataBundle {
  const config = loadAppConfig();
  const classes = loadAllClasses();
  const license = loadOfflineLicense();
  const users = getAllUsersSync();
  const history: Record<string, SeatingHistorySnapshot[]> = {};

  for (const c of classes) {
    history[c.id] = loadClassHistory(c.id);
  }

  return {
    meta: {
      generator: '班級座位編排系統 Web版',
      version: '2026.1.0',
      exportedAt: new Date().toISOString(),
      classCount: classes.length,
      hasLicense: true,
    },
    config,
    classes,
    license,
    history,
    users,
  };
}

export async function generateBackupZipBlob(): Promise<Blob> {
  const bundle = getFullBackupBundle();
  const zip = new JSZip();

  zip.file('classes.json', JSON.stringify(bundle.classes, null, 2));

  for (const c of bundle.classes) {
    const folderName = getClassFolderName(c);
    const classFolder = zip.folder(folderName);
    if (classFolder) {
      const {
        students: rawStudents,
        cadres: rawCadres,
        avoidanceRules: rawRules,
        ...restMeta
      } = c;

      const classMeta = {
        ...restMeta,
        id: c.id,
        ownerId: c.ownerId,
        coManagerIds: c.coManagerIds,
        notificationTime: c.notificationTime,
        name: c.name,
        academicYear: c.academicYear,
        grade: c.grade,
        rows: c.rows,
        cols: c.cols,
        seats: c.seats,
        rowPreferences: c.rowPreferences || [],
        excludedRowsByStudent: c.excludedRowsByStudent || {},
        preAssignmentPresets: c.preAssignmentPresets || [],
        updatedAt: c.updatedAt || new Date().toISOString(),
      };
      classFolder.file('class.json', JSON.stringify(classMeta, null, 2));
      classFolder.file('students.json', JSON.stringify(rawStudents || [], null, 2));
      classFolder.file('cadres.json', JSON.stringify(rawCadres || [], null, 2));
      classFolder.file('rules.json', JSON.stringify(rawRules || [], null, 2));
      classFolder.file('rowPreferences.json', JSON.stringify(c.rowPreferences || [], null, 2));
      classFolder.file(
        'excludedRows.json',
        JSON.stringify(c.excludedRowsByStudent || {}, null, 2)
      );
      classFolder.file(
        'preAssignments.json',
        JSON.stringify(c.preAssignmentPresets || [], null, 2)
      );

      const classHistory = bundle.history[c.id] || [];
      classFolder.file('history.json', JSON.stringify(classHistory, null, 2));
    }
  }

  zip.file('config.json', JSON.stringify(bundle.config, null, 2));
  zip.file('history.json', JSON.stringify(bundle.history, null, 2));
  if (bundle.users && bundle.users.length > 0) {
    zip.file('users.json', JSON.stringify(bundle.users, null, 2));
  }
  zip.file('manifest.json', JSON.stringify(bundle.meta, null, 2));

  try {
    const logsMap = await getAllAuditLogsMap();
    if (logsMap && Object.keys(logsMap).length > 0) {
      const logsFolder = zip.folder('系統操作紀錄');
      if (logsFolder) {
        for (const [dateStr, list] of Object.entries(logsMap)) {
          if (Array.isArray(list) && list.length > 0) {
            logsFolder.file(`${dateStr}.json`, JSON.stringify(list, null, 2));
          }
        }
      }
    }
  } catch (err) {
    console.warn('打包系統操作紀錄失敗:', err);
  }

  const readmeContent = [
    '========================================',
    ' 班級座位編排系統 資料備份包',
    '========================================',
    `備份時間: ${new Date().toLocaleString('zh-TW')}`,
    `班級總數: ${bundle.classes.length} 間班級`,
    '',
    '【結構說明】',
    '第一層: classes.json, config.json, history.json, users.json, manifest.json',
    '第二層: [學年]_[班級]_[班級名稱]/ 資料夾',
    '內層檔案: class.json, students.json, cadres.json, rules.json, rowPreferences.json, excludedRows.json, preAssignments.json, history.json',
    '',
    '【還原方式】',
    '下次開啟軟體時，點擊「還原備份檔案」並上傳本 ZIP 檔案，即可無縫接續進度。',
  ].join('\r\n');
  zip.file('README_使用說明.txt', readmeContent);

  return await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function downloadBackupZip(): Promise<string> {
  const blob = await generateBackupZipBlob();
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hour = String(now.getHours()).padStart(2, '0');
  const minute = String(now.getMinutes()).padStart(2, '0');
  const filename = `班級座位編排系統備份_${year}${month}${day}_${hour}${minute}.zip`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}

export async function restoreFromZip(file: File | Blob): Promise<{
  success: boolean;
  message: string;
  classes: ClassData[];
  license: LicenseRecord | null;
}> {
  const result = await restoreFromZipBlob(file);
  return {
    success: result.success,
    message: result.message,
    classes: result.restoredClasses,
    license: result.restoredLicense,
  };
}

function findZipEntriesByFileName(zip: JSZip, targetName: string): string[] {
  const lower = targetName.toLowerCase();
  return Object.keys(zip.files).filter((path) => {
    if (zip.files[path].dir) return false;
    const parts = path.split('/');
    return parts.length <= 2 && parts[parts.length - 1].toLowerCase() === lower;
  });
}

export async function restoreFromZipBlob(file: File | Blob): Promise<{
  success: boolean;
  message: string;
  restoredClasses: ClassData[];
  restoredLicense: LicenseRecord | null;
}> {
  try {
    const zip = await JSZip.loadAsync(file);

    let collectedClasses: ClassData[] = [];
    let restoredLicense: LicenseRecord | null = null;

    const rootClassesFiles = findZipEntriesByFileName(zip, 'classes.json');
    for (const filePath of rootClassesFiles) {
      const classesText = await zip.file(filePath)!.async('text');
      const parsed = safeReadJson<any>(classesText);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && Array.isArray(parsed.classes)
        ? parsed.classes
        : [];
      collectedClasses = mergeClassesById(collectedClasses, list);
    }

    const classesFolderFiles = Object.keys(zip.files).filter(
      (f) => /(^|\/)classes\/[^/]+\.json$/i.test(f) && !zip.files[f].dir
    );
    for (const filePath of classesFolderFiles) {
      try {
        const contentText = await zip.file(filePath)!.async('text');
        const parsedSingleClass = normalizeClassData(safeReadJson<any>(contentText));
        if (parsedSingleClass) {
          collectedClasses = mergeClassesById(collectedClasses, [parsedSingleClass]);
        }
      } catch (e) {
        console.warn('解析獨立班級檔案失敗:', filePath, e);
      }
    }

    const classJsonFiles = Object.keys(zip.files).filter(
      (f) => f.endsWith('/class.json') && !zip.files[f].dir
    );
    for (const classPath of classJsonFiles) {
      try {
        const folderPrefix = classPath.substring(0, classPath.lastIndexOf('/') + 1);
        const metaText = await zip.file(classPath)!.async('text');
        const classMeta = safeReadJson<any>(metaText);
        if (!classMeta || typeof classMeta !== 'object') continue;

        const readSiblingJson = async (name: string): Promise<any> => {
          const sibling = zip.file(`${folderPrefix}${name}`);
          if (!sibling) return null;
          return safeReadJson<any>(await sibling.async('text'));
        };

        const students = await readSiblingJson('students.json');
        const cadres = await readSiblingJson('cadres.json');
        const avoidanceRules = await readSiblingJson('rules.json');
        const rowPreferences = await readSiblingJson('rowPreferences.json');
        const excludedRowsByStudent = await readSiblingJson('excludedRows.json');
        const preAssignmentPresets = await readSiblingJson('preAssignments.json');
        const classHistory = await readSiblingJson('history.json');

        if (classHistory) {
          if (Array.isArray(classHistory)) {
            mergeHistoryFromDisk(
              classHistory.map((item) =>
                item && typeof item === 'object' && !item.classId
                  ? { ...item, classId: classMeta.id }
                  : item
              )
            );
          } else {
            mergeHistoryFromDisk(classHistory);
          }
        }

        const fullClass = normalizeClassData({
          ...classMeta,
          students:
            Array.isArray(students) && students.length > 0 ? students : classMeta.students || [],
          cadres: Array.isArray(cadres) && cadres.length > 0 ? cadres : classMeta.cadres || [],
          avoidanceRules:
            Array.isArray(avoidanceRules) && avoidanceRules.length > 0
              ? avoidanceRules
              : classMeta.avoidanceRules || [],
          rowPreferences:
            Array.isArray(rowPreferences) && rowPreferences.length > 0
              ? rowPreferences
              : classMeta.rowPreferences || [],
          excludedRowsByStudent:
            excludedRowsByStudent &&
            typeof excludedRowsByStudent === 'object' &&
            !Array.isArray(excludedRowsByStudent) &&
            Object.keys(excludedRowsByStudent).length > 0
              ? excludedRowsByStudent
              : classMeta.excludedRowsByStudent || {},
          preAssignmentPresets:
            Array.isArray(preAssignmentPresets) && preAssignmentPresets.length > 0
              ? preAssignmentPresets
              : Array.isArray(classMeta.preAssignmentPresets)
              ? classMeta.preAssignmentPresets
              : [],
        });

        if (fullClass) {
          collectedClasses = mergeClassesById(collectedClasses, [fullClass]);
        }
      } catch (e) {
        console.warn('解析專屬班級資料夾失敗:', classPath, e);
      }
    }

    const legacyHistoryFiles = Object.keys(zip.files).filter(
      (f) => /(^|\/)history\/[^/]+\.json$/i.test(f) && !zip.files[f].dir
    );
    for (const histPath of legacyHistoryFiles) {
      const parsed = safeReadJson<any>(await zip.file(histPath)!.async('text'));
      if (Array.isArray(parsed)) {
        const classId = histPath.split('/').pop()?.replace(/\.json$/i, '') || '';
        mergeHistoryFromDisk(
          parsed.map((item) =>
            item && typeof item === 'object' && !item.classId ? { ...item, classId } : item
          )
        );
      }
    }

    const rootHistoryFiles = findZipEntriesByFileName(zip, 'history.json');
    for (const histPath of rootHistoryFiles) {
      const parsedHistory = safeReadJson<any>(await zip.file(histPath)!.async('text'));
      if (parsedHistory) {
        mergeHistoryFromDisk(parsedHistory);
      }
    }

    const licenseFiles = findZipEntriesByFileName(zip, 'license.json');
    for (const licPath of licenseFiles) {
      try {
        const parsedLic = safeReadJson<any>(await zip.file(licPath)!.async('text'));
        if (parsedLic && parsedLic.licenseKey && parsedLic.status === 'ACTIVE') {
          saveOfflineLicense(parsedLic);
          restoredLicense = parsedLic;
        }
      } catch (e) {
        console.warn('解析授權檔警告:', e);
      }
    }

    const usersFiles = findZipEntriesByFileName(zip, 'users.json');
    for (const userPath of usersFiles) {
      try {
        const parsedUsers = safeReadJson<any>(await zip.file(userPath)!.async('text'));
        if (Array.isArray(parsedUsers) && parsedUsers.length > 0) {
          const mergedUsers = mergeUsers(getAllUsersSync(), parsedUsers);
          saveUsers(mergedUsers);
        }
      } catch (e) {
        console.warn('還原使用者帳號警告:', e);
      }
    }

    try {
      const logFiles = Object.keys(zip.files).filter(
        (filename) =>
          /(^|\/)系統操作紀錄\/[^/]+\.json$/.test(filename) && !zip.files[filename].dir
      );
      if (logFiles.length > 0) {
        const restoredLogsMap: Record<string, AuditLogEntry[]> = {};
        for (const logPath of logFiles) {
          const dateStr = (logPath.split('/').pop() || '').replace(/\.json$/i, '');
          const fileObj = zip.file(logPath);
          if (fileObj && dateStr) {
            const parsed = safeReadJson<any>(await fileObj.async('text'));
            if (Array.isArray(parsed)) {
              restoredLogsMap[dateStr] = parsed;
            }
          }
        }
        await restoreAllAuditLogs(restoredLogsMap);
      }
    } catch (e) {
      console.warn('還原系統操作紀錄失敗:', e);
    }

    const configFiles = findZipEntriesByFileName(zip, 'config.json');
    for (const configPath of configFiles) {
      try {
        const parsedConfig = safeReadJson<any>(await zip.file(configPath)!.async('text'));
        if (parsedConfig && typeof parsedConfig === 'object') {
          saveAppConfig(parsedConfig);
        }
      } catch (e) {
        console.warn('解析設定檔警告:', e);
      }
    }

    if (collectedClasses.length === 0) {
      const allFiles = Object.keys(zip.files);
      const mainJsonFile = allFiles.find((f) => f.endsWith('.json') && !zip.files[f].dir);
      if (mainJsonFile) {
        const parsedFallback = safeReadJson<any>(await zip.file(mainJsonFile)!.async('text'));
        if (parsedFallback && Array.isArray(parsedFallback.classes)) {
          collectedClasses = mergeClassesById(collectedClasses, parsedFallback.classes);
          if (parsedFallback.history) {
            mergeHistoryFromDisk(parsedFallback.history);
          }
          if (parsedFallback.config) {
            saveAppConfig(parsedFallback.config);
          }
          if (parsedFallback.license && parsedFallback.license.licenseKey) {
            saveOfflineLicense(parsedFallback.license);
            restoredLicense = parsedFallback.license;
          }
        }
      }
    }

    if (collectedClasses.length === 0 && !restoredLicense) {
      return {
        success: false,
        message: '壓縮檔內未找到有效的班級或授權資料（請確認是否為本系統匯出的備份 ZIP）。',
        restoredClasses: [],
        restoredLicense: null,
      };
    }

    const licenseNote = restoredLicense
      ? `，已同步還原有效授權金鑰（${restoredLicense.userName || restoredLicense.schoolName || '授權用戶'}）`
      : '';

    return {
      success: true,
      message: `成功還原 ${collectedClasses.length} 個班級資料${licenseNote}！`,
      restoredClasses: collectedClasses,
      restoredLicense,
    };
  } catch (err: any) {
    console.error('還原備份 ZIP 失敗:', err);
    return {
      success: false,
      message: `還原失敗：${err.message || '檔案格式損毀或不是合法的 ZIP 壓縮檔'}`,
      restoredClasses: [],
      restoredLicense: null,
    };
  }
}

export function restoreFromJsonText(jsonStr: string): {
  success: boolean;
  message: string;
  restoredClasses: ClassData[];
  restoredLicense: LicenseRecord | null;
} {
  try {
    const parsed = safeReadJson<any>(jsonStr);
    if (!parsed) {
      return {
        success: false,
        message: '還原失敗：JSON 格式解析錯誤。',
        restoredClasses: [],
        restoredLicense: null,
      };
    }

    let rawClasses: any[] = [];
    let license: LicenseRecord | null = null;

    if (Array.isArray(parsed)) {
      rawClasses = parsed;
    } else if (parsed && Array.isArray(parsed.classes)) {
      rawClasses = parsed.classes;
      if (parsed.license && parsed.license.licenseKey) {
        saveOfflineLicense(parsed.license);
        license = parsed.license;
      }
      if (parsed.config && typeof parsed.config === 'object') {
        saveAppConfig(parsed.config);
      }
      if (parsed.history) {
        mergeHistoryFromDisk(parsed.history);
      }
      if (Array.isArray(parsed.users) && parsed.users.length > 0) {
        saveUsers(mergeUsers(getAllUsersSync(), parsed.users));
      }
    } else {
      const single = normalizeClassData(parsed);
      if (single) {
        rawClasses = [single];
      }
    }

    const classes = rawClasses
      .map((c) => normalizeClassData(c))
      .filter((c): c is ClassData => c !== null);

    if (classes.length === 0 && !license) {
      return {
        success: false,
        message: '檔案內未找到有效的班級資料格式。',
        restoredClasses: [],
        restoredLicense: null,
      };
    }

    return {
      success: true,
      message: `成功還原 ${classes.length} 個班級資料！`,
      restoredClasses: classes,
      restoredLicense: license,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `還原失敗：${err.message || 'JSON 格式解析錯誤'}`,
      restoredClasses: [],
      restoredLicense: null,
    };
  }
}
