import JSZip from 'jszip';
import {
  loadAllClasses,
  saveClass,
  loadAppConfig,
  saveAppConfig,
  loadClassHistory,
} from './storage';
import {
  loadOfflineLicense,
  saveOfflineLicense,
} from './api';
import { getAllAuditLogsMap, restoreAllAuditLogs, AuditLogEntry } from './auditLogService';
import { ClassData, LicenseRecord, SeatingHistorySnapshot, AppConfig } from '../types/seating';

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

      const classMeta = {
        id: c.id,
        ownerId: c.ownerId,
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

      classFolder.file('students.json', JSON.stringify(c.students || [], null, 2));

      classFolder.file('cadres.json', JSON.stringify(c.cadres || [], null, 2));

      classFolder.file('rules.json', JSON.stringify(c.avoidanceRules || [], null, 2));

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
    '第一層: classes.json, config.json, history.json, manifest.json',
    '第二層: [學年]_[班級]_[班級名稱]/ 資料夾',
    '內層檔案: class.json, students.json, cadres.json, rules.json, history.json',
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

export async function restoreFromZipBlob(file: File | Blob): Promise<{
  success: boolean;
  message: string;
  restoredClasses: ClassData[];
  restoredLicense: LicenseRecord | null;
}> {
  try {
    const zip = await JSZip.loadAsync(file);

    let restoredClasses: ClassData[] = [];
    let restoredLicense: LicenseRecord | null = null;

    const classesFile = zip.file('classes.json');
    if (classesFile) {
      const classesText = await classesFile.async('text');
      const parsedClasses = JSON.parse(classesText);
      if (Array.isArray(parsedClasses)) {
        restoredClasses = parsedClasses;
        for (const c of parsedClasses) {
          saveClass(c);
        }
      }
    }

    const classesFolderFiles = Object.keys(zip.files).filter(
      (f) => f.startsWith('classes/') && f.endsWith('.json') && !zip.files[f].dir
    );
    if (classesFolderFiles.length > 0) {
      const classMap = new Map<string, ClassData>();
      restoredClasses.forEach((c) => classMap.set(c.id, c));

      for (const filePath of classesFolderFiles) {
        try {
          const contentText = await zip.file(filePath)!.async('text');
          const parsedSingleClass = JSON.parse(contentText);
          if (parsedSingleClass && parsedSingleClass.id && parsedSingleClass.name) {
            classMap.set(parsedSingleClass.id, parsedSingleClass);
            saveClass(parsedSingleClass);
          }
        } catch (e) {
          console.warn('解析獨立班級檔案失敗:', filePath, e);
        }
      }
      restoredClasses = Array.from(classMap.values());
    }

    const classJsonFiles = Object.keys(zip.files).filter(
      (f) => f.endsWith('/class.json') && !zip.files[f].dir
    );
    if (classJsonFiles.length > 0) {
      const classMap = new Map<string, ClassData>();
      restoredClasses.forEach((c) => classMap.set(c.id, c));

      for (const classPath of classJsonFiles) {
        try {
          const folderPrefix = classPath.substring(0, classPath.lastIndexOf('/') + 1);
          const metaText = await zip.file(classPath)!.async('text');
          const classMeta = JSON.parse(metaText);

          let students: any[] = [];
          const studentsFile = zip.file(`${folderPrefix}students.json`);
          if (studentsFile) {
            students = JSON.parse(await studentsFile.async('text'));
          }

          let cadres: any[] = [];
          const cadresFile = zip.file(`${folderPrefix}cadres.json`);
          if (cadresFile) {
            cadres = JSON.parse(await cadresFile.async('text'));
          }

          let avoidanceRules: any[] = [];
          const rulesFile = zip.file(`${folderPrefix}rules.json`);
          if (rulesFile) {
            avoidanceRules = JSON.parse(await rulesFile.async('text'));
          }

          let rowPreferences: any[] = [];
          const rowPrefsFile = zip.file(`${folderPrefix}rowPreferences.json`);
          if (rowPrefsFile) {
            rowPreferences = JSON.parse(await rowPrefsFile.async('text'));
          }

          let excludedRowsByStudent: Record<string, number[]> = {};
          const excludedRowsFile = zip.file(`${folderPrefix}excludedRows.json`);
          if (excludedRowsFile) {
            excludedRowsByStudent = JSON.parse(await excludedRowsFile.async('text'));
          }

          let preAssignmentPresets: any[] = [];
          const preAssignmentsFile = zip.file(`${folderPrefix}preAssignments.json`);
          if (preAssignmentsFile) {
            const parsedPresets = JSON.parse(await preAssignmentsFile.async('text'));
            if (Array.isArray(parsedPresets)) {
              preAssignmentPresets = parsedPresets;
            }
          }

          const historyFile = zip.file(`${folderPrefix}history.json`);
          if (historyFile) {
            try {
              const hList = JSON.parse(await historyFile.async('text'));
              if (Array.isArray(hList) && classMeta.id) {
                localStorage.setItem(`seating_master_data_history_${classMeta.id}`, JSON.stringify(hList));
              }
            } catch (e) {}
          }

          const fullClass: ClassData = {
            ...classMeta,
            students: students.length > 0 ? students : classMeta.students || [],
            cadres: cadres.length > 0 ? cadres : classMeta.cadres || [],
            avoidanceRules: avoidanceRules.length > 0 ? avoidanceRules : classMeta.avoidanceRules || [],
            rowPreferences: rowPreferences.length > 0 ? rowPreferences : classMeta.rowPreferences || [],
            excludedRowsByStudent:
              Object.keys(excludedRowsByStudent).length > 0
                ? excludedRowsByStudent
                : classMeta.excludedRowsByStudent || {},
            preAssignmentPresets:
              preAssignmentPresets.length > 0
                ? preAssignmentPresets
                : Array.isArray(classMeta.preAssignmentPresets)
                ? classMeta.preAssignmentPresets
                : [],
          };

          if (fullClass.id) {
            classMap.set(fullClass.id, fullClass);
            saveClass(fullClass);
          }
        } catch (e) {
          console.warn('解析專屬班級資料夾失敗:', classPath, e);
        }
      }
      restoredClasses = Array.from(classMap.values());
    }

    const licenseFile = zip.file('license.json');
    if (licenseFile) {
      try {
        const licenseText = await licenseFile.async('text');
        const parsedLic = JSON.parse(licenseText);
        if (parsedLic && parsedLic.licenseKey && parsedLic.status === 'ACTIVE') {
          saveOfflineLicense(parsedLic);
          restoredLicense = parsedLic;
        }
      } catch (e) {
        console.warn('解析授權檔警告:', e);
      }
    }

    try {
      const logFiles = Object.keys(zip.files).filter(
        (filename) =>
          filename.startsWith('系統操作紀錄/') &&
          filename.endsWith('.json') &&
          !zip.files[filename].dir
      );
      if (logFiles.length > 0) {
        const restoredLogsMap: Record<string, AuditLogEntry[]> = {};
        for (const logPath of logFiles) {
          const dateStr = logPath.replace('系統操作紀錄/', '').replace('.json', '');
          const fileObj = zip.file(logPath);
          if (fileObj) {
            const content = await fileObj.async('text');
            const parsed = JSON.parse(content);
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

    const configFile = zip.file('config.json');
    if (configFile) {
      try {
        const configText = await configFile.async('text');
        const parsedConfig = JSON.parse(configText);
        if (parsedConfig) {
          saveAppConfig(parsedConfig);
        }
      } catch (e) {
        console.warn('解析設定檔警告:', e);
      }
    }

    const historyFile = zip.file('history.json');
    if (historyFile) {
      try {
        const historyText = await historyFile.async('text');
        const parsedHistory = JSON.parse(historyText);
        if (parsedHistory && typeof parsedHistory === 'object') {
          for (const [classId, snapshots] of Object.entries(parsedHistory)) {
            localStorage.setItem(`seating_master_data_history_${classId}`, JSON.stringify(snapshots));
          }
        }
      } catch (e) {
        console.warn('解析歷史紀錄警告:', e);
      }
    }

    if (restoredClasses.length === 0) {

      const allFiles = Object.keys(zip.files);
      const mainJsonFile = allFiles.find((f) => f.endsWith('.json') && !f.includes('/'));
      if (mainJsonFile) {
        const fallbackText = await zip.file(mainJsonFile)!.async('text');
        const parsedFallback = JSON.parse(fallbackText);
        if (parsedFallback && Array.isArray(parsedFallback.classes)) {
          restoredClasses = parsedFallback.classes;
          for (const c of restoredClasses) {
            saveClass(c);
          }
          if (parsedFallback.license && parsedFallback.license.licenseKey) {
            saveOfflineLicense(parsedFallback.license);
            restoredLicense = parsedFallback.license;
          }
        }
      }
    }

    if (restoredClasses.length === 0 && !restoredLicense) {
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
      message: `成功還原 ${restoredClasses.length} 個班級資料${licenseNote}！`,
      restoredClasses,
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
    const parsed = JSON.parse(jsonStr);
    let classes: ClassData[] = [];
    let license: LicenseRecord | null = null;

    if (Array.isArray(parsed)) {
      classes = parsed;
    } else if (parsed && Array.isArray(parsed.classes)) {
      classes = parsed.classes;
      if (parsed.license && parsed.license.licenseKey) {
        saveOfflineLicense(parsed.license);
        license = parsed.license;
      }
      if (parsed.config) {
        saveAppConfig(parsed.config);
      }
    }

    for (const c of classes) {
      saveClass(c);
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
