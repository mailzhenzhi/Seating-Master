import {
  AppConfig,
  ClassData,
  SeatingHistorySnapshot,
  SeatCell,
  CadreAssignment,
  Student,
  AvoidanceRule,
  StudentRowPreference,
  PreAssignmentPreset,
  PreAssignmentItem,
} from '../types/seating';

const CONFIG_KEY = 'seating_master_data_config_json';
const CLASSES_INDEX_KEY = 'seating_master_data_classes_index';
const CLASS_PREFIX = 'seating_master_data_class_';
const HISTORY_PREFIX = 'seating_master_data_history_';
const DRAFT_PREFIX = 'seating_master_data_draft_';
const LEGACY_CLASSES_KEYS = [
  'seating_master_data_classes',
  'seating_master_classes',
  'seating_classes',
  'classes',
  'class_data',
];
const MAX_HISTORY_PER_CLASS = 50;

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

export function stripJsonBom(text: string): string {
  return String(text || '').replace(/^\uFEFF/, '');
}

export function safeReadJson<T = unknown>(raw: string): T | null {
  try {
    return JSON.parse(stripJsonBom(raw)) as T;
  } catch {
    return null;
  }
}

function buildStableFallbackId(raw: any): string {
  const year = String(raw?.academicYear || '114-1').trim();
  const grade = String(raw?.grade || '一年級').trim();
  const name = String(raw?.name || '未命名班級').trim();
  return `class_legacy_${year}_${grade}_${name}`.replace(/[\\/:*?"<>|\s]+/g, '_');
}

function normalizeSeatCell(rawCell: any, r: number, c: number): SeatCell {
  const cell = rawCell && typeof rawCell === 'object' ? rawCell : {};
  return {
    id: typeof cell.id === 'string' && cell.id.trim() ? cell.id : `seat_${r}_${c}`,
    row: typeof cell.row === 'number' ? cell.row : r,
    col: typeof cell.col === 'number' ? cell.col : c,
    isAisle: Boolean(cell.isAisle),
    isEmpty: Boolean(cell.isEmpty),
    studentId: typeof cell.studentId === 'string' && cell.studentId ? cell.studentId : null,
    locked: Boolean(cell.locked),
  };
}

function normalizeSeatsMatrix(rawSeats: any, targetRows: number, targetCols: number): {
  rows: number;
  cols: number;
  seats: SeatCell[][];
} {
  const safeInput = Array.isArray(rawSeats) ? rawSeats : [];
  let rows = Math.max(1, Number.isFinite(targetRows) && targetRows > 0 ? Math.floor(targetRows) : safeInput.length || 5);
  let cols = Math.max(
    1,
    Number.isFinite(targetCols) && targetCols > 0
      ? Math.floor(targetCols)
      : safeInput.reduce((max, row) => (Array.isArray(row) ? Math.max(max, row.length) : max), 0) || 6
  );

  if (safeInput.length > rows) rows = safeInput.length;
  for (const row of safeInput) {
    if (Array.isArray(row) && row.length > cols) {
      cols = row.length;
    }
  }

  const seats: SeatCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const rawRow = Array.isArray(safeInput[r]) ? safeInput[r] : [];
    const rowCells: SeatCell[] = [];
    for (let c = 0; c < cols; c++) {
      rowCells.push(normalizeSeatCell(rawRow[c], r, c));
    }
    seats.push(rowCells);
  }

  return { rows, cols, seats };
}

function normalizeStudent(rawStudent: any, idx: number): Student | null {
  if (!rawStudent || typeof rawStudent !== 'object') return null;
  const seatNumber = Number(rawStudent.seatNumber ?? rawStudent.number ?? idx + 1);
  const name = String(rawStudent.name || '').trim();
  const id = typeof rawStudent.id === 'string' && rawStudent.id.trim()
    ? rawStudent.id
    : `stu_legacy_${seatNumber}_${idx}`;
  if (!name && !rawStudent.id) return null;
  const gender = rawStudent.gender === 'F' || rawStudent.gender === '女' ? 'F' : 'M';
  return {
    ...rawStudent,
    id,
    seatNumber: Number.isFinite(seatNumber) && seatNumber > 0 ? Math.floor(seatNumber) : idx + 1,
    name: name || `${seatNumber}號`,
    gender,
    specialTags: Array.isArray(rawStudent.specialTags) ? rawStudent.specialTags : undefined,
    lockedSeatId: rawStudent.lockedSeatId ?? null,
  };
}

function normalizeCadre(rawCadre: any, idx: number): CadreAssignment | null {
  if (!rawCadre || typeof rawCadre !== 'object') return null;
  const title = String(rawCadre.title || '').trim();
  if (!title) return null;
  return {
    ...rawCadre,
    id: typeof rawCadre.id === 'string' && rawCadre.id.trim() ? rawCadre.id : `cad_legacy_${idx}`,
    title,
    studentId: typeof rawCadre.studentId === 'string' && rawCadre.studentId ? rawCadre.studentId : null,
    studentIds: Array.isArray(rawCadre.studentIds)
      ? rawCadre.studentIds.filter((x: unknown) => typeof x === 'string')
      : undefined,
  };
}

function normalizeAvoidanceRule(rawRule: any, idx: number): AvoidanceRule | null {
  if (!rawRule || typeof rawRule !== 'object') return null;
  const studentAId = typeof rawRule.studentAId === 'string' ? rawRule.studentAId : '';
  const studentBId = typeof rawRule.studentBId === 'string' ? rawRule.studentBId : '';
  if (!studentAId || !studentBId) return null;
  return {
    ...rawRule,
    id: typeof rawRule.id === 'string' && rawRule.id.trim() ? rawRule.id : `rule_legacy_${idx}`,
    studentAId,
    studentBId,
    type: rawRule.type || 'no_orthogonal',
  };
}

function normalizeRowPreference(rawPref: any, idx: number): StudentRowPreference | null {
  if (!rawPref || typeof rawPref !== 'object') return null;
  if (typeof rawPref.studentId !== 'string' || !rawPref.studentId) return null;
  const zone = rawPref.zone;
  if (zone !== 'front' && zone !== 'back' && zone !== 'first_row' && zone !== 'last_row') return null;
  return {
    id: typeof rawPref.id === 'string' && rawPref.id.trim() ? rawPref.id : `pref_legacy_${idx}`,
    studentId: rawPref.studentId,
    zone,
  };
}

function normalizeExcludedRows(raw: any): Record<string, number[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, number[]> = {};
  for (const [sid, list] of Object.entries(raw)) {
    if (!sid || !Array.isArray(list)) continue;
    const valid = Array.from(
      new Set(list.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n >= 0))
    ).sort((a, b) => a - b);
    if (valid.length > 0) {
      result[sid] = valid;
    }
  }
  return result;
}

function normalizePreAssignmentPresets(raw: any): PreAssignmentPreset[] {
  if (!Array.isArray(raw)) return [];
  const result: PreAssignmentPreset[] = [];
  for (let i = 0; i < raw.length; i++) {
    const preset = raw[i];
    if (!preset || typeof preset !== 'object') continue;
    const rawItems = Array.isArray(preset.assignments) ? preset.assignments : [];
    const assignments: PreAssignmentItem[] = rawItems
      .filter(
        (item: any) =>
          item &&
          typeof item.studentId === 'string' &&
          item.studentId &&
          Number.isInteger(Number(item.row)) &&
          Number(item.row) >= 0 &&
          Number.isInteger(Number(item.col)) &&
          Number(item.col) >= 0
      )
      .map((item: any) => ({
        studentId: item.studentId,
        row: Number(item.row),
        col: Number(item.col),
      }));
    if (assignments.length === 0) continue;
    result.push({
      id: typeof preset.id === 'string' && preset.id.trim() ? preset.id : `pre_legacy_${i}`,
      createdAt:
        typeof preset.createdAt === 'string' && preset.createdAt.trim()
          ? preset.createdAt
          : new Date().toISOString(),
      note: typeof preset.note === 'string' && preset.note.trim() ? preset.note.trim() : undefined,
      assignments,
    });
  }
  return result;
}

export function normalizeClassData(raw: any): ClassData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!raw.name && !raw.id && !Array.isArray(raw.students) && !Array.isArray(raw.seats)) {
    return null;
  }

  const rawRows = Number(raw.rows);
  const rawCols = Number(raw.cols);
  const { rows, cols, seats } = normalizeSeatsMatrix(raw.seats, rawRows, rawCols);

  const students = Array.isArray(raw.students)
    ? raw.students.map((s: any, i: number) => normalizeStudent(s, i)).filter((s: Student | null): s is Student => s !== null)
    : [];

  const cadres = Array.isArray(raw.cadres)
    ? raw.cadres.map((c: any, i: number) => normalizeCadre(c, i)).filter((c: CadreAssignment | null): c is CadreAssignment => c !== null)
    : [];

  const avoidanceRules = Array.isArray(raw.avoidanceRules)
    ? raw.avoidanceRules.map((r: any, i: number) => normalizeAvoidanceRule(r, i)).filter((r: AvoidanceRule | null): r is AvoidanceRule => r !== null)
    : [];

  const rowPreferences = Array.isArray(raw.rowPreferences)
    ? raw.rowPreferences.map((p: any, i: number) => normalizeRowPreference(p, i)).filter((p: StudentRowPreference | null): p is StudentRowPreference => p !== null)
    : [];

  const excludedRowsByStudent = normalizeExcludedRows(raw.excludedRowsByStudent);
  const preAssignmentPresets = normalizePreAssignmentPresets(raw.preAssignmentPresets);

  const coManagerIds = Array.isArray(raw.coManagerIds)
    ? Array.from(new Set(raw.coManagerIds.filter((id: unknown) => typeof id === 'string' && id.trim())))
    : undefined;

  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : buildStableFallbackId(raw);

  return {
    ...raw,
    id,
    ownerId: typeof raw.ownerId === 'string' && raw.ownerId.trim() ? raw.ownerId : undefined,
    coManagerIds,
    notificationTime:
      typeof raw.notificationTime === 'string' && raw.notificationTime.trim()
        ? raw.notificationTime
        : undefined,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '未命名班級',
    academicYear:
      typeof raw.academicYear === 'string' && raw.academicYear.trim()
        ? raw.academicYear.trim()
        : '114學年度第1學期',
    grade: typeof raw.grade === 'string' && raw.grade.trim() ? raw.grade.trim() : '一年級',
    rows,
    cols,
    seats,
    students,
    cadres,
    avoidanceRules,
    rowPreferences,
    excludedRowsByStudent,
    preAssignmentPresets,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt
        : new Date(0).toISOString(),
  };
}

export function normalizeHistorySnapshot(
  raw: any,
  fallbackClassId?: string
): SeatingHistorySnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const rawSnapshot = raw.classSnapshot
    ? raw.classSnapshot
    : Array.isArray(raw.seats)
    ? {
        id: raw.classId || fallbackClassId || 'unknown',
        name: raw.className || '歷史班級',
        rows: raw.rows,
        cols: raw.cols,
        seats: raw.seats,
        students: raw.students || [],
        cadres: raw.cadres || [],
        avoidanceRules: raw.avoidanceRules || [],
      }
    : null;

  const normalizedClass = normalizeClassData(rawSnapshot);
  if (!normalizedClass) return null;

  const classId =
    typeof raw.classId === 'string' && raw.classId.trim()
      ? raw.classId.trim()
      : fallbackClassId || normalizedClass.id;

  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt.trim()
      ? raw.createdAt
      : normalizedClass.updatedAt || new Date().toISOString();

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `history_legacy_${classId}_${createdAt}`;

  return {
    id,
    classId,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : '歷史排位',
    description: typeof raw.description === 'string' && raw.description.trim() ? raw.description : undefined,
    createdAt,
    classSnapshot: normalizedClass,
  };
}

export function mergeHistorySnapshots(
  existing: SeatingHistorySnapshot[],
  incoming: SeatingHistorySnapshot[]
): SeatingHistorySnapshot[] {
  const byId = new Map<string, SeatingHistorySnapshot>();
  for (const item of existing) {
    if (item && item.id) byId.set(item.id, item);
  }
  for (const item of incoming) {
    if (item && item.id) byId.set(item.id, item);
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, MAX_HISTORY_PER_CLASS);
}

export function mergeClassesById(existing: ClassData[], incoming: ClassData[]): ClassData[] {
  const map = new Map<string, ClassData>();
  for (const c of existing) {
    const normalized = normalizeClassData(c);
    if (normalized) map.set(normalized.id, normalized);
  }
  for (const c of incoming) {
    const normalized = normalizeClassData(c);
    if (!normalized) continue;
    const prev = map.get(normalized.id);
    if (!prev) {
      map.set(normalized.id, normalized);
      continue;
    }
    const prevTime = new Date(prev.updatedAt || 0).getTime();
    const nextTime = new Date(normalized.updatedAt || 0).getTime();
    if (Number.isNaN(prevTime) || nextTime >= prevTime) {
      map.set(normalized.id, normalized);
    }
  }
  return Array.from(map.values());
}

export function collectAllHistory(): SeatingHistorySnapshot[] {
  const byId = new Map<string, SeatingHistorySnapshot>();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(HISTORY_PREFIX)) continue;
      const fallbackClassId = key.slice(HISTORY_PREFIX.length);
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = safeReadJson<any>(raw);
      if (!Array.isArray(parsed)) continue;
      for (const item of parsed) {
        const snap = normalizeHistorySnapshot(item, fallbackClassId);
        if (snap) byId.set(snap.id, snap);
      }
    }
  } catch (e) {
    console.warn('彙整歷史紀錄失敗:', e);
  }
  return Array.from(byId.values());
}

export function mergeHistoryFromDisk(rawHistory: unknown): void {
  if (!rawHistory) return;
  const grouped = new Map<string, SeatingHistorySnapshot[]>();

  const pushSnap = (item: any, fallbackClassId?: string) => {
    const snap = normalizeHistorySnapshot(item, fallbackClassId);
    if (!snap) return;
    const list = grouped.get(snap.classId) || [];
    list.push(snap);
    grouped.set(snap.classId, list);
  };

  if (Array.isArray(rawHistory)) {
    for (const item of rawHistory) {
      pushSnap(item);
    }
  } else if (typeof rawHistory === 'object') {
    for (const [key, value] of Object.entries(rawHistory as Record<string, any>)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          pushSnap(item, key);
        }
      }
    }
  }

  for (const [classId, snapshots] of grouped.entries()) {
    try {
      const existing = loadClassHistory(classId);
      const merged = mergeHistorySnapshots(existing, snapshots);
      localStorage.setItem(`${HISTORY_PREFIX}${classId}`, JSON.stringify(merged));
    } catch (e) {
      console.warn('合併歷史紀錄失敗:', e);
    }
  }
}

export function saveHistoryMap(historyMap: Record<string, SeatingHistorySnapshot[]>): void {
  mergeHistoryFromDisk(historyMap);
  if (window.electronAPI) {
    window.electronAPI.saveLocalData({ history: collectAllHistory() });
  }
}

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
      const parsed = safeReadJson<Partial<AppConfig>>(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_CONFIG, ...parsed };
      }
    }
  } catch (e) {
    console.warn('讀取 config.json 失敗:', e);
  }
  return DEFAULT_CONFIG;
}

export function saveAppConfig(config: AppConfig, skipElectronSync: boolean = false): void {
  try {
    const merged: AppConfig = { ...DEFAULT_CONFIG, ...config };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(merged, null, 2));
    if (!skipElectronSync && window.electronAPI) {
      window.electronAPI.saveLocalData({ config: merged });
    }
  } catch (e) {
    console.error('儲存 config.json 失敗:', e);
  }
}

export function loadAllClasses(): ClassData[] {
  try {
    const byId = new Map<string, ClassData>();
    const indexRaw = localStorage.getItem(CLASSES_INDEX_KEY);
    const parsedIndex = indexRaw ? safeReadJson<any>(indexRaw) : null;
    const classIds: string[] = Array.isArray(parsedIndex)
      ? parsedIndex.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];

    for (const id of classIds) {
      const classRaw = localStorage.getItem(`${CLASS_PREFIX}${id}`);
      if (!classRaw) continue;
      const parsed = safeReadJson<any>(classRaw);
      const normalized = normalizeClassData(parsed);
      if (normalized) {
        byId.set(normalized.id, normalized);
      }
    }

    let recoveredOrphan = false;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(CLASS_PREFIX)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = safeReadJson<any>(raw);
      const normalized = normalizeClassData(parsed);
      if (normalized && !byId.has(normalized.id)) {
        byId.set(normalized.id, normalized);
        recoveredOrphan = true;
      }
    }

    if (byId.size === 0) {
      for (const legacyKey of LEGACY_CLASSES_KEYS) {
        const legacyRaw = localStorage.getItem(legacyKey);
        if (!legacyRaw) continue;
        const parsed = safeReadJson<any>(legacyRaw);
        const candidates = Array.isArray(parsed)
          ? parsed
          : parsed && Array.isArray(parsed.classes)
          ? parsed.classes
          : [];
        for (const item of candidates) {
          const normalized = normalizeClassData(item);
          if (normalized && !byId.has(normalized.id)) {
            byId.set(normalized.id, normalized);
            localStorage.setItem(`${CLASS_PREFIX}${normalized.id}`, JSON.stringify(normalized));
            recoveredOrphan = true;
          }
        }
        if (byId.size > 0) break;
      }
    }

    const classes = Array.from(byId.values());
    if (recoveredOrphan && classes.length > 0) {
      localStorage.setItem(CLASSES_INDEX_KEY, JSON.stringify(classes.map((c) => c.id)));
    }

    return classes;
  } catch (e) {
    console.error('載入班級資料庫失敗:', e);
    return [];
  }
}

export function saveClass(classData: ClassData, skipElectronSync: boolean = false): void {
  try {
    const normalized = normalizeClassData({
      ...classData,
      updatedAt: new Date().toISOString(),
    });
    if (!normalized) return;

    localStorage.setItem(`${CLASS_PREFIX}${normalized.id}`, JSON.stringify(normalized));

    const indexRaw = localStorage.getItem(CLASSES_INDEX_KEY);
    const parsedIndex = indexRaw ? safeReadJson<any>(indexRaw) : null;
    const classIds: string[] = Array.isArray(parsedIndex)
      ? parsedIndex.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
    if (!classIds.includes(normalized.id)) {
      classIds.push(normalized.id);
      localStorage.setItem(CLASSES_INDEX_KEY, JSON.stringify(classIds));
    }

    if (!skipElectronSync && window.electronAPI) {
      const all = loadAllClasses();
      window.electronAPI.saveLocalData({ classes: all, history: collectAllHistory() });
    }
  } catch (e) {
    console.error('儲存班級資料失敗:', e);
  }
}

export function saveAllClasses(classes: ClassData[], skipElectronSync: boolean = false): void {
  try {
    const normalizedList = classes
      .map((c) => normalizeClassData(c))
      .filter((c): c is ClassData => c !== null);

    const ids = normalizedList.map((c) => c.id);
    localStorage.setItem(CLASSES_INDEX_KEY, JSON.stringify(ids));
    for (const c of normalizedList) {
      localStorage.setItem(`${CLASS_PREFIX}${c.id}`, JSON.stringify(c));
    }
    if (!skipElectronSync && window.electronAPI) {
      window.electronAPI.saveLocalData({ classes: normalizedList, history: collectAllHistory() });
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
      const parsedIndex = safeReadJson<any>(indexRaw);
      if (Array.isArray(parsedIndex)) {
        const classIds = parsedIndex.filter((id: unknown) => typeof id === 'string' && id !== classId);
        localStorage.setItem(CLASSES_INDEX_KEY, JSON.stringify(classIds));
      }
    }
    if (window.electronAPI) {
      await window.electronAPI.deleteClass(classId, folderName);
    }
  } catch (e) {
    console.error('刪除班級失敗:', e);
  }
}

export function loadClassHistory(classId: string): SeatingHistorySnapshot[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_PREFIX}${classId}`);
    if (raw) {
      const parsed = safeReadJson<any>(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => normalizeHistorySnapshot(item, classId))
          .filter((item): item is SeatingHistorySnapshot => item !== null)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
    }
  } catch (e) {
    console.warn('讀取歷史紀錄庫失敗:', e);
  }
  return [];
}

export function saveHistorySnapshot(snapshot: SeatingHistorySnapshot, skipElectronSync: boolean = false): void {
  try {
    const normalized = normalizeHistorySnapshot(snapshot, snapshot.classId);
    if (!normalized) return;
    const existing = loadClassHistory(normalized.classId);
    const merged = mergeHistorySnapshots(existing, [normalized]);
    localStorage.setItem(`${HISTORY_PREFIX}${normalized.classId}`, JSON.stringify(merged));
    if (!skipElectronSync && window.electronAPI) {
      window.electronAPI.saveLocalData({ history: collectAllHistory() });
    }
  } catch (e) {
    console.error('儲存歷史紀錄失敗:', e);
  }
}

export function deleteHistorySnapshot(snapshotId: string): void {
  try {
    let changed = false;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(HISTORY_PREFIX)) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = safeReadJson<any>(raw);
          if (Array.isArray(parsed)) {
            const updated = parsed.filter((item) => item && item.id !== snapshotId);
            if (updated.length !== parsed.length) {
              localStorage.setItem(key, JSON.stringify(updated));
              changed = true;
              break;
            }
          }
        }
      }
    }
    if (changed && window.electronAPI) {
      window.electronAPI.saveLocalData({ history: collectAllHistory() });
    }
  } catch (e) {
    console.error('刪除歷史紀錄失敗:', e);
  }
}

export function saveClassDraft(classId: string, seats: any): void {
  try {
    if (!classId) return;
    localStorage.setItem(`${DRAFT_PREFIX}${classId}`, JSON.stringify(seats));
  } catch (e) {
    console.warn('暫存草稿失敗:', e);
  }
}

export function loadClassDraft(classId: string): SeatCell[][] | null {
  try {
    if (!classId) return null;
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${classId}`);
    if (raw) {
      const parsed = safeReadJson<any>(raw);
      if (Array.isArray(parsed) && parsed.every((row) => Array.isArray(row))) {
        return parsed.map((row, r) => row.map((cell: any, c: number) => normalizeSeatCell(cell, r, c)));
      }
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
    const parsed = safeReadJson<any>(jsonStr);
    let rawClasses: any[] = [];
    if (Array.isArray(parsed)) {
      rawClasses = parsed;
    } else if (parsed && Array.isArray(parsed.classes)) {
      rawClasses = parsed.classes;
    } else {
      const single = normalizeClassData(parsed);
      if (single) {
        rawClasses = [single];
      }
    }

    if (rawClasses.length === 0) {
      return { success: false, message: '無效的 Seating Master 備份檔案格式。' };
    }

    const normalizedClasses = rawClasses
      .map((c) => normalizeClassData(c))
      .filter((c): c is ClassData => c !== null);

    if (parsed && parsed.config) {
      saveAppConfig(parsed.config, true);
    }

    if (parsed && parsed.history) {
      mergeHistoryFromDisk(parsed.history);
    }

    const mergedClasses = mergeClassesById(loadAllClasses(), normalizedClasses);
    saveAllClasses(mergedClasses, true);

    if (window.electronAPI) {
      window.electronAPI.saveLocalData({
        classes: mergedClasses,
        config: parsed?.config ? { ...DEFAULT_CONFIG, ...parsed.config } : undefined,
        history: collectAllHistory(),
      });
    }

    return { success: true, message: `成功還原 ${normalizedClasses.length} 個班級資料與歷史紀錄！` };
  } catch {
    return { success: false, message: '還原失敗：檔案解析錯誤。' };
  }
}
