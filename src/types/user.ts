export type UserRole = 'admin' | 'teacher' | 'user';

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  passwordSalt: string;
  passwordHash: string;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveSession {
  user: UserAccount;
  loginAt: string;
}
