import { UserAccount } from './user';

export type Gender = 'M' | 'F';

export interface Student {
  id: string;
  seatNumber: number;
  name: string;
  gender: Gender;
  notes?: string;
  specialTags?: Array<'近視' | '視力受損' | '身高關照' | '特殊生' | '過動/易分心' | string>;
  lockedSeatId?: string | null;
}

export interface SeatCell {
  id: string;
  row: number;
  col: number;
  isAisle: boolean;
  isEmpty: boolean;
  studentId: string | null;
  locked: boolean;
}

export interface CadreAssignment {
  id: string;
  title: string;
  studentId: string | null;
  studentIds?: string[];
  isCustom?: boolean;
}

export type AvoidanceRuleType =
  | 'no_orthogonal'
  | 'no_surrounding'
  | 'no_diagonal'
  | 'cannot_be_adjacent'
  | 'cannot_be_front_back';

export interface AvoidanceRule {
  id: string;
  studentAId: string;
  studentBId: string;
  reason?: string;
  type: AvoidanceRuleType;
}

export type RowPreferenceZone = 'front' | 'back' | 'first_row' | 'last_row';

export interface StudentRowPreference {
  id: string;
  studentId: string;
  zone: RowPreferenceZone;
}

export interface PreAssignmentItem {
  studentId: string;
  row: number;
  col: number;
}

export interface PreAssignmentPreset {
  id: string;
  createdAt: string;
  note?: string;
  assignments: PreAssignmentItem[];
}

export type LotteryActivityType = 'draw_seat' | 'pick_seat' | 'auto_random';

export interface ClassData {
  id: string;
  ownerId?: string;
  coManagerIds?: string[];
  notificationTime?: string;
  name: string;
  academicYear: string;
  grade: string;
  rows: number;
  cols: number;
  seats: SeatCell[][];
  students: Student[];
  cadres: CadreAssignment[];
  avoidanceRules: AvoidanceRule[];
  rowPreferences?: StudentRowPreference[];
  excludedRowsByStudent?: Record<string, number[]>;
  preAssignmentPresets?: PreAssignmentPreset[];
  updatedAt: string;
}

export interface SeatingHistoryRecord {
  id: string;
  classId: string;
  title: string;
  description?: string;
  createdAt: string;
  classSnapshot: ClassData;
}

export type SeatingHistorySnapshot = SeatingHistoryRecord;

export interface AppConfig {
  installMode: 'standard' | 'portable';
  portableDirectory: string;
  defaultView: 'teacher' | 'student';
  zoom: number;
  autoSaveIntervalMs: number;
  showGenderColors: boolean;
  showSpecialTags: boolean;
  soundEffects: boolean;
  gasWebAppUrl?: string;
}

export interface LicenseRecord {
  licenseKey: string;
  status: 'ACTIVE' | 'EXPIRED' | 'BANNED' | 'UNACTIVATED';
  boundUuid: string;
  userName: string;
  schoolName?: string;
  effectiveDate?: string;
  expireDate: string;
  activationDate?: string;
  remark?: string;
  token?: string;
  isOfflineCached?: boolean;
}

declare global {
  interface Window {
    electronAPI?: {
      isElectron: boolean;
      getDataDir: () => Promise<string>;
      loadLocalData: () => Promise<{
        success: boolean;
        classes?: ClassData[] | null;
        config?: AppConfig | null;
        history?: SeatingHistorySnapshot[] | null;
        users?: UserAccount[] | null;
        error?: string;
      }>;
      saveLocalData: (payload: {
        classes?: ClassData[];
        config?: AppConfig;
        history?: SeatingHistorySnapshot[];
        users?: UserAccount[];
      }) => Promise<{ success: boolean; dataDir?: string; error?: string }>;
      deleteClass: (classId: string, folderName?: string) => Promise<{ success: boolean; error?: string }>;
      loadLicense: () => Promise<{ success: boolean; license?: LicenseRecord | null; error?: string }>;
      saveLicense: (license: LicenseRecord | null) => Promise<{ success: boolean; error?: string }>;
      openDataFolder: () => Promise<{ success: boolean; message?: string }>;
      recordOperationLog?: (logEntry: any) => Promise<{ success: boolean; error?: string }>;
      getOperationLogDates?: () => Promise<{ success: boolean; dates: string[]; error?: string }>;
      getOperationLogsByDate?: (dateStr: string) => Promise<{ success: boolean; logs: any[]; error?: string }>;
      getAllOperationLogs?: () => Promise<{ success: boolean; logsMap: Record<string, any[]>; error?: string }>;
      saveAllOperationLogs?: (logsMap: Record<string, any[]>) => Promise<{ success: boolean; error?: string }>;
    };
  }
}
