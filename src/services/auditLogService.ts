import { UserAccount, UserRole } from '../types/user';
import { getActiveSession } from './userService';

export type AuditLogCategory =
  | 'auth'
  | 'class'
  | 'seating'
  | 'student'
  | 'data'
  | 'user_mgmt';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  dateStr: string;
  timeStr: string;
  userId: string;
  username: string;
  userName: string;
  role: UserRole;
  category: AuditLogCategory;
  action: string;
  details: string;
}

const AUDIT_LOG_DATES_KEY = 'seating_audit_log_all_dates_idx';
const AUDIT_LOG_PREFIX = 'seating_audit_log_day_';

export function getTaiwanDateAndTimeString(d: Date = new Date()): { dateStr: string; timeStr: string } {
  try {
    const dateParts = new Intl.DateTimeFormat('zh-TW', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);

    const year = dateParts.find((p) => p.type === 'year')?.value || '2026';
    const month = dateParts.find((p) => p.type === 'month')?.value || '01';
    const day = dateParts.find((p) => p.type === 'day')?.value || '01';
    const dateStr = `${year}-${month}-${day}`;

    const timeParts = new Intl.DateTimeFormat('zh-TW', {
      timeZone: 'Asia/Taipei',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d);

    return { dateStr, timeStr: timeParts };
  } catch {
    const pad = (n: number) => String(n).padStart(2, '0');
    const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    return { dateStr, timeStr };
  }
}

export async function recordAuditLog(params: {
  category: AuditLogCategory;
  action: string;
  details: string;
  user?: UserAccount | null;
}): Promise<AuditLogEntry> {
  const now = new Date();
  const { dateStr, timeStr } = getTaiwanDateAndTimeString(now);

  const active = params.user ?? getActiveSession()?.user ?? null;

  const entry: AuditLogEntry = {
    id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    timestamp: now.toISOString(),
    dateStr,
    timeStr,
    userId: active?.id || 'system_guest',
    username: active?.username || 'guest',
    userName: active?.name || '訪客/未登入',
    role: active?.role || 'user',
    category: params.category,
    action: params.action,
    details: params.details,
  };

  if (window.electronAPI?.recordOperationLog) {
    try {
      await window.electronAPI.recordOperationLog(entry);
    } catch (err) {
      console.warn('寫入 Electron 系統操作紀錄失敗:', err);
    }
  }

  try {
    const key = `${AUDIT_LOG_PREFIX}${dateStr}`;
    const raw = localStorage.getItem(key);
    let dailyList: AuditLogEntry[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) dailyList = parsed;
      } catch {}
    }
    dailyList.push(entry);
    localStorage.setItem(key, JSON.stringify(dailyList));

    const rawDates = localStorage.getItem(AUDIT_LOG_DATES_KEY);
    let dates: string[] = [];
    if (rawDates) {
      try {
        const parsedDates = JSON.parse(rawDates);
        if (Array.isArray(parsedDates)) dates = parsedDates;
      } catch {}
    }
    if (!dates.includes(dateStr)) {
      dates.push(dateStr);
      dates.sort((a, b) => b.localeCompare(a));
      localStorage.setItem(AUDIT_LOG_DATES_KEY, JSON.stringify(dates));
    }
  } catch (err) {
    console.warn('寫入本地儲存操作紀錄失敗:', err);
  }

  return entry;
}

export async function getAuditLogDates(): Promise<string[]> {

  if (window.electronAPI?.getOperationLogDates) {
    try {
      const res = await window.electronAPI.getOperationLogDates();
      if (res && res.success && Array.isArray(res.dates)) {
        return res.dates;
      }
    } catch (err) {
      console.warn('讀取 Electron 紀錄日期清單失敗:', err);
    }
  }

  try {
    const rawDates = localStorage.getItem(AUDIT_LOG_DATES_KEY);
    if (rawDates) {
      const parsed = JSON.parse(rawDates);
      if (Array.isArray(parsed)) {
        return parsed.sort((a, b) => b.localeCompare(a));
      }
    }
  } catch {}

  const today = getTaiwanDateAndTimeString().dateStr;
  return [today];
}

export async function getAuditLogsForDate(dateStr: string): Promise<AuditLogEntry[]> {

  if (window.electronAPI?.getOperationLogsByDate) {
    try {
      const res = await window.electronAPI.getOperationLogsByDate(dateStr);
      if (res && res.success && Array.isArray(res.logs)) {
        return res.logs;
      }
    } catch (err) {
      console.warn('讀取 Electron 每日紀錄失敗:', err);
    }
  }

  try {
    const key = `${AUDIT_LOG_PREFIX}${dateStr}`;
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}

  return [];
}

export async function getAllAuditLogsMap(): Promise<Record<string, AuditLogEntry[]>> {

  if (window.electronAPI?.getAllOperationLogs) {
    try {
      const res = await window.electronAPI.getAllOperationLogs();
      if (res && res.success && res.logsMap && Object.keys(res.logsMap).length > 0) {
        return res.logsMap;
      }
    } catch (err) {
      console.warn('讀取全域操作紀錄失敗:', err);
    }
  }

  const result: Record<string, AuditLogEntry[]> = {};
  const dates = await getAuditLogDates();
  for (const d of dates) {
    const logs = await getAuditLogsForDate(d);
    if (logs.length > 0) {
      result[d] = logs;
    }
  }
  return result;
}

export async function restoreAllAuditLogs(logsMap: Record<string, AuditLogEntry[]>): Promise<void> {
  if (!logsMap || typeof logsMap !== 'object') return;

  if (window.electronAPI?.saveAllOperationLogs) {
    try {
      await window.electronAPI.saveAllOperationLogs(logsMap);
    } catch (err) {
      console.warn('還原 Electron 操作紀錄失敗:', err);
    }
  }

  try {
    const dates: string[] = [];
    for (const [dateStr, list] of Object.entries(logsMap)) {
      if (Array.isArray(list) && list.length > 0) {
        dates.push(dateStr);
        localStorage.setItem(`${AUDIT_LOG_PREFIX}${dateStr}`, JSON.stringify(list));
      }
    }
    dates.sort((a, b) => b.localeCompare(a));
    localStorage.setItem(AUDIT_LOG_DATES_KEY, JSON.stringify(dates));
  } catch (err) {
    console.warn('還原本地操作紀錄失敗:', err);
  }
}
