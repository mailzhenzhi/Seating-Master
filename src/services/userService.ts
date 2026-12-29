import { UserAccount, UserRole, ActiveSession } from '../types/user';
import {
  generateSalt,
  hashPassword,
  verifyPassword,
  generateRandomNumericPassword,
  validatePasswordPolicy,
} from '../utils/cryptoAuth';

const USERS_STORAGE_KEY = 'seating_master_data_users_json';

const SESSION_STORAGE_KEY = 'seating_master_active_session';

function stripJsonBom(text: string): string {
  return String(text || '').replace(/^\uFEFF/, '');
}

export function normalizeUserAccount(raw: any): UserAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const username = typeof raw.username === 'string' ? raw.username.trim() : '';
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : username ? `usr_legacy_${username}` : '';
  if (!id || !username) return null;
  const role: UserRole =
    raw.role === 'admin' || raw.role === 'teacher' || raw.role === 'user'
      ? raw.role
      : username.toLowerCase() === 'admin'
      ? 'admin'
      : 'user';
  const now = new Date().toISOString();
  return {
    ...raw,
    id,
    username,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : username,
    role,
    passwordSalt: typeof raw.passwordSalt === 'string' ? raw.passwordSalt : '',
    passwordHash: typeof raw.passwordHash === 'string' ? raw.passwordHash : '',
    mustChangePassword: Boolean(raw.mustChangePassword),
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt.trim() ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt.trim() ? raw.updatedAt : now,
  };
}

export function mergeUsers(existing: UserAccount[], incoming: UserAccount[]): UserAccount[] {
  const byKey = new Map<string, UserAccount>();
  for (const u of existing) {
    const normalized = normalizeUserAccount(u);
    if (normalized) byKey.set(normalized.username.toLowerCase(), normalized);
  }
  for (const u of incoming) {
    const normalized = normalizeUserAccount(u);
    if (!normalized) continue;
    const key = normalized.username.toLowerCase();
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, normalized);
      continue;
    }
    const prevTime = new Date(prev.updatedAt || 0).getTime();
    const nextTime = new Date(normalized.updatedAt || 0).getTime();
    if (Number.isNaN(prevTime) || nextTime >= prevTime) {
      byKey.set(key, normalized);
    }
  }
  return Array.from(byKey.values());
}

export async function initAndGetUsers(): Promise<UserAccount[]> {
  let localUsers: UserAccount[] = [];
  let diskUsers: UserAccount[] = [];

  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(stripJsonBom(raw));
      if (Array.isArray(parsed)) {
        localUsers = parsed
          .map((u) => normalizeUserAccount(u))
          .filter((u): u is UserAccount => u !== null);
      }
    }
  } catch (err) {
    console.warn('讀取本機快取使用者資料庫失敗:', err);
  }

  try {
    if (window.electronAPI) {
      const diskData = await window.electronAPI.loadLocalData();
      if (diskData && Array.isArray(diskData.users)) {
        diskUsers = diskData.users
          .map((u) => normalizeUserAccount(u))
          .filter((u): u is UserAccount => u !== null);
      }
    }
  } catch (err) {
    console.warn('讀取硬碟使用者資料庫失敗:', err);
  }

  const merged = mergeUsers(localUsers, diskUsers);
  if (merged.length > 0) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(merged, null, 2));
    if (window.electronAPI && diskUsers.length === 0 && localUsers.length > 0) {
      window.electronAPI.saveLocalData({ users: merged });
    }
    return merged;
  }

  const salt = generateSalt();
  const hash = await hashPassword('admin123', salt);
  const now = new Date().toISOString();

  const defaultAdmin: UserAccount = {
    id: 'usr_admin_root',
    username: 'admin',
    name: '系統管理員',
    role: 'admin',
    passwordSalt: salt,
    passwordHash: hash,
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
  };

  const initialList = [defaultAdmin];
  saveUsers(initialList);
  return initialList;
}

export function saveUsers(users: UserAccount[], skipElectronSync: boolean = false): void {
  try {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users, null, 2));
    if (!skipElectronSync && window.electronAPI) {
      window.electronAPI.saveLocalData({ users });
    }
  } catch (err) {
    console.error('儲存使用者資料庫失敗:', err);
  }
}

export function getAllUsersSync(): UserAccount[] {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(stripJsonBom(raw));
      if (Array.isArray(parsed)) {
        return parsed
          .map((u) => normalizeUserAccount(u))
          .filter((u): u is UserAccount => u !== null);
      }
    }
  } catch (err) {
    console.error('讀取使用者失敗:', err);
  }
  return [];
}

export async function authenticateUser(
  usernameAttempt: string,
  passwordAttempt: string
): Promise<UserAccount> {
  const users = await initAndGetUsers();
  const normalizedUsername = usernameAttempt.trim().toLowerCase();

  const user = users.find(
    (u) => u.username.toLowerCase() === normalizedUsername
  );

  if (!user) {
    throw new Error('帳號不存在，請確認輸入是否正確。');
  }

  const isMatch = await verifyPassword(
    passwordAttempt,
    user.passwordSalt,
    user.passwordHash
  );

  if (!isMatch) {
    throw new Error('密碼錯誤，請重新輸入。');
  }

  setActiveSession(user);
  return user;
}

export async function createUserByAdmin(
  username: string,
  name: string,
  role: UserRole
): Promise<{ user: UserAccount; initialNumericPassword: string }> {
  const users = await initAndGetUsers();
  const cleanUsername = username.trim().toLowerCase();
  const cleanName = name.trim();

  if (!cleanUsername) {
    throw new Error('使用者帳號不可為空。');
  }
  if (!cleanName) {
    throw new Error('使用者姓名不可為空。');
  }
  if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanUsername)) {
    throw new Error('帳號僅限使用 3~24 字元之英文、數字、底線或點符號。');
  }

  const existing = users.find(
    (u) => u.username.toLowerCase() === cleanUsername
  );
  if (existing) {
    throw new Error(`帳號「${cleanUsername}」已被使用，請更換其他帳號。`);
  }

  const initialNumericPassword = generateRandomNumericPassword(6);
  const salt = generateSalt();
  const hash = await hashPassword(initialNumericPassword, salt);
  const now = new Date().toISOString();

  const newUser: UserAccount = {
    id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    username: cleanUsername,
    name: cleanName,
    role,
    passwordSalt: salt,
    passwordHash: hash,
    mustChangePassword: true,
    createdAt: now,
    updatedAt: now,
  };

  users.push(newUser);
  saveUsers(users);

  return { user: newUser, initialNumericPassword };
}

export async function updateUserPassword(
  userId: string,
  newPassword: string
): Promise<UserAccount> {
  const policy = validatePasswordPolicy(newPassword);
  if (!policy.isValid) {
    throw new Error('新密碼不符合安全強度規範（需同時包含大小寫英文、數字與符號，且至少8碼）。');
  }

  const users = await initAndGetUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    throw new Error('找不到指定使用者。');
  }

  const newSalt = generateSalt();
  const newHash = await hashPassword(newPassword, newSalt);

  users[idx] = {
    ...users[idx],
    passwordSalt: newSalt,
    passwordHash: newHash,
    mustChangePassword: false,
    updatedAt: new Date().toISOString(),
  };

  saveUsers(users);

  const currentSession = getActiveSession();
  if (currentSession && currentSession.user.id === userId) {
    setActiveSession(users[idx]);
  }

  return users[idx];
}

export async function updateUserProfile(
  userId: string,
  newName: string
): Promise<UserAccount> {
  const trimmed = newName.trim();
  if (!trimmed) {
    throw new Error('使用者名稱不能為空。');
  }

  const users = await initAndGetUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    throw new Error('找不到指定使用者。');
  }

  users[idx] = {
    ...users[idx],
    name: trimmed,
    updatedAt: new Date().toISOString(),
  };

  saveUsers(users);

  const currentSession = getActiveSession();
  if (currentSession && currentSession.user.id === userId) {
    setActiveSession(users[idx]);
  }

  return users[idx];
}

export async function resetUserPasswordByAdmin(
  userId: string
): Promise<{ user: UserAccount; newNumericPassword: string }> {
  const users = await initAndGetUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    throw new Error('找不到指定使用者。');
  }

  const newNumericPassword = generateRandomNumericPassword(6);
  const salt = generateSalt();
  const hash = await hashPassword(newNumericPassword, salt);

  users[idx] = {
    ...users[idx],
    passwordSalt: salt,
    passwordHash: hash,
    mustChangePassword: true,
    updatedAt: new Date().toISOString(),
  };

  saveUsers(users);
  return { user: users[idx], newNumericPassword };
}

export function getUserRoleLabel(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '系統管理員';
    case 'teacher':
      return '教師';
    default:
      return '一般使用者';
  }
}

export async function updateUserRoleByAdmin(
  targetUserId: string,
  newRole: UserRole,
  operatorUserId: string
): Promise<UserAccount> {
  if (targetUserId === operatorUserId) {
    throw new Error('不可變更目前登入帳號自身的身份組。');
  }
  if (newRole !== 'admin' && newRole !== 'teacher' && newRole !== 'user') {
    throw new Error('無效的使用者身份組。');
  }

  const users = await initAndGetUsers();
  const idx = users.findIndex((u) => u.id === targetUserId);
  if (idx === -1) {
    throw new Error('找不到該使用者帳號。');
  }

  users[idx] = {
    ...users[idx],
    role: newRole,
    updatedAt: new Date().toISOString(),
  };

  saveUsers(users);
  return users[idx];
}

export async function deleteUserByAdmin(
  targetUserId: string,
  operatorUserId: string
): Promise<void> {
  if (targetUserId === operatorUserId) {
    throw new Error('不可刪除目前正在登入的管理員帳號自身。');
  }

  const users = await initAndGetUsers();
  const filtered = users.filter((u) => u.id !== targetUserId);

  if (filtered.length === users.length) {
    throw new Error('找不到該使用者帳號。');
  }

  saveUsers(filtered);
}

export function getActiveSession(): ActiveSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('讀取 session 失敗:', err);
  }
  return null;
}

export function setActiveSession(user: UserAccount): void {
  try {
    const session: ActiveSession = {
      user,
      loginAt: new Date().toISOString(),
    };
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch (err) {
    console.error('寫入 session 失敗:', err);
  }
}

export function clearActiveSession(): void {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (err) {
    console.error('清除 session 失敗:', err);
  }
}
