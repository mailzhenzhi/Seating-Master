import { AppConfig, ClassData, SeatingHistorySnapshot, SeatCell, CadreAssignment } from '../types/seating';

const CONFIG_KEY = 'seating_master_data_config_json';
const CLASSES_INDEX_KEY = 'seating_master_data_classes_index';
const CLASS_PREFIX = 'seating_master_data_class_';
const HISTORY_PREFIX = 'seating_master_data_history_';

export const DEFAULT_CONFIG: AppConfig = {
  installMode: 'portable',
  portableDirectory: './軟體資料/',
  defaultView: 'teacher',
  zoom: 1.0,
  autoSaveIntervalMs: 1000,
  showGenderColors: true,
  showSpecialTags: true,
  soundEffects: true,
  gasWebAppUrl: '',
};

export function createDefaultClass(): ClassData {
  const rows = 5;
  const cols = 6;
  const classId = `class_${Date.now()}`;

  const seats: SeatCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const rowCells: SeatCell[] = [];
    for (let c = 0; c < cols; c++) {
      rowCells.push({
        id: `seat_${r}_${c}`,
        row: r,
        col: c,
        isAisle: false,
        isEmpty: false,
        studentId: null,
        locked: false,
      });
    }
    seats.push(rowCells);
  }

  const cadres: CadreAssignment[] = [
    { id: 'c1', title: '班長', studentId: null },
    { id: 'c2', title: '副班長', studentId: null },
    { id: 'c3', title: '風紀股長', studentId: null },
    { id: 'c4', title: '學藝股長', studentId: null },
    { id: 'c5', title: '衛生股長', studentId: null },
    { id: 'c6', title: '體育股長', studentId: null },
    { id: 'c7', title: '總務股長', studentId: null },
    { id: 'c8', title: '輔導股長', studentId: null },
  ];

  return {
    id: classId,
    name: '一年一班',
    academicYear: '114學年度第1學期',
    grade: '一年級',
    rows,
    cols,
    seats,
    students: [],
    cadres,
    avoidanceRules: [],
    rowPreferences: [],
    excludedRowsByStudent: {},
    preAssignmentPresets: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadAppConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.warn('讀取 config.json 失敗:', e);
  }
  return DEFAULT_CONFIG;
}

export function saveAppConfig(config: AppConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config, null, 2));
  } catch (e) {
    console.error('儲存 config.json 失敗:', e);
  }
}

export function loadAllClasses(): ClassData[] {
  try {
    const indexRaw = localStorage.getItem(CLASSES_INDEX_KEY);
    let classIds: string[] = indexRaw ? JSON.parse(indexRaw) : [];

    if (classIds.includes('class_302_default')) {
      localStorage.removeItem(`${CLASS_PREFIX}class_302_default`);
      classIds = classIds.filter(id => id !== 'class_302_default');
      localStorage.setItem(CLASSES_INDEX_KEY, JSON.stringify(classIds));
    }

    if (classIds.length === 0) {
      return [];
    }

    const classes: ClassData[] = [];
    for (const id of classIds) {
      const classRaw = localStorage.getItem(`${CLASS_PREFIX}${id}`);
      if (classRaw) {
        classes.push(JSON.parse(classRaw));
      }
    }

    return classes;
  } catch (e) {
    console.error('載入班級資料庫失敗:', e);
    return [];
  }
}

export function saveClass(classData: ClassData): void {
  try {
    const updated = {
      ...classData,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(`${CLASS_PREFIX}${classData.id}`, JSON.stringify(updated));

    const indexRaw = localStorage.getItem(CLASSES_INDEX_KEY);
    const classIds: string[] = indexRaw ? JSON.parse(indexRaw) : [];
    if (!classIds.includes(classData.id)) {
      classIds.push(classData.id);
      localStorage.setItem(CLASSES_INDEX_KEY, JSON.stringify(classIds));
    }

    if (window.electronAPI) {
      const all = loadAllClasses();
      const allHistory: SeatingHistorySnapshot[] = [];
      for (const c of all) {
        allHistory.push(...loadClassHistory(c.id));
      }
      window.electronAPI.saveLocalData({ classes: all, history: allHistory });
    }
  } catch (e) {
    console.error('儲存班級資料失敗:', e);
  }
}

export function saveAllClasses(classes: ClassData[]): void {
  try {
    const ids = classes.map((c) => c.id);
    localStorage.setItem(CLASSES_INDEX_KEY, JSON.stringify(ids));
    for (const c of classes) {
      localStorage.setItem(`${CLASS_PREFIX}${c.id}`, JSON.stringify(c));
    }
    if (window.electronAPI) {
      const allHistory: SeatingHistorySnapshot[] = [];
      for (const c of classes) {
        allHistory.push(...loadClassHistory(c.id));
      }
      window.electronAPI.saveLocalData({ classes, history: allHistory });
    }
  } catch (e) {
    console.error('批次儲存班級失敗:', e);
  }
}

export async function deleteClass(classId: string, folderName?: string): Promise<void> {
  try {
    localStorage.removeItem(`${CLASS_PREFIX}${classId}`);
    const indexRaw = localStorage.getItem(CLASSES_INDEX_KEY);
    if (indexRaw) {
      const classIds: string[] = JSON.parse(indexRaw).filter((id: string) => id !== classId);
      localStorage.setItem(CLASSES_INDEX_KEY, JSON.stringify(classIds));
    }
    if (window.electronAPI) {
      await window.electronAPI.deleteClass(classId, folderName);
      const all = loadAllClasses();
      await window.electronAPI.saveLocalData({ classes: all });
    }
  } catch (e) {
    console.error('刪除班級失敗:', e);
  }
}

export function loadClassHistory(classId: string): SeatingHistorySnapshot[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_PREFIX}${classId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('讀取歷史紀錄庫失敗:', e);
  }
  return [];
}

export function saveHistorySnapshot(snapshot: SeatingHistorySnapshot): void {
  try {
    const history = loadClassHistory(snapshot.classId);
    history.unshift(snapshot);

    if (history.length > 20) history.pop();
    localStorage.setItem(`${HISTORY_PREFIX}${snapshot.classId}`, JSON.stringify(history));
  } catch (e) {
    console.error('儲存歷史紀錄失敗:', e);
  }
}

export function deleteHistorySnapshot(snapshotId: string): void {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(HISTORY_PREFIX)) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const list: SeatingHistorySnapshot[] = JSON.parse(raw);
          const updated = list.filter((item) => item.id !== snapshotId);
          if (updated.length !== list.length) {
            localStorage.setItem(key, JSON.stringify(updated));
            break;
          }
        }
      }
    }
  } catch (e) {
    console.error('刪除歷史紀錄失敗:', e);
  }
}

const DRAFT_PREFIX = 'seating_master_data_draft_';

export function saveClassDraft(classId: string, seats: any): void {
  try {
    if (!classId) return;
    localStorage.setItem(`${DRAFT_PREFIX}${classId}`, JSON.stringify(seats));
  } catch (e) {
    console.warn('暫存草稿失敗:', e);
  }
}

export function loadClassDraft(classId: string): any | null {
  try {
    if (!classId) return null;
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${classId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('讀取暫存草稿失敗:', e);
  }
  return null;
}

export function clearClassDraft(classId: string): void {
  try {
    if (!classId) return;
    localStorage.removeItem(`${DRAFT_PREFIX}${classId}`);
  } catch (e) {
    console.warn('清除暫存草稿失敗:', e);
  }
}

export const saveHistoryRecord = saveHistorySnapshot;
export const deleteHistoryRecord = deleteHistorySnapshot;

export function exportPortableDataBundle(): string {
  const config = loadAppConfig();
  const classes = loadAllClasses();
  const allHistory: Record<string, SeatingHistorySnapshot[]> = {};
  for (const c of classes) {
    allHistory[c.id] = loadClassHistory(c.id);
  }

  const bundle = {
    meta: {
      generator: 'Seating Master Portable Export',
      version: '2026.1.0',
      exportedAt: new Date().toISOString(),
      targetDirectory: './軟體資料/',
    },
    config,
    classes,
    history: allHistory,
  };

  return JSON.stringify(bundle, null, 2);
}

export function importPortableDataBundle(jsonStr: string): { success: boolean; message: string } {
  try {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || !parsed.classes || !Array.isArray(parsed.classes)) {
      return { success: false, message: '無效的 Seating Master 備份檔案格式。' };
    }

    if (parsed.config) {
      saveAppConfig(parsed.config);
    }

    for (const c of parsed.classes) {
      saveClass(c);
    }

    if (parsed.history) {
      for (const [classId, snapshots] of Object.entries(parsed.history)) {
        localStorage.setItem(`${HISTORY_PREFIX}${classId}`, JSON.stringify(snapshots));
      }
    }

    return { success: true, message: `成功還原 ${parsed.classes.length} 個班級資料與歷史紀錄！` };
  } catch (err) {
    return { success: false, message: '還原失敗：檔案解析錯誤。' };
  }
}
