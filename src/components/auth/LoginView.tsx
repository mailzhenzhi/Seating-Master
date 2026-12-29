import React, { useState } from 'react';
import { UserAccount } from '../../types/user';
import { authenticateUser } from '../../services/userService';
import { recordAuditLog } from '../../services/auditLogService';
import { AppIcon } from '../AppIcon';
import { AlertCircle } from 'lucide-react';
import { SYSTEM_VERSION } from '../../config/version';

interface LoginViewProps {
  onLoginSuccess: (user: UserAccount) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMessage('請輸入帳號與密碼。');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const user = await authenticateUser(username, password);
      recordAuditLog({
        category: 'auth',
        action: '登入系統',
        details: `使用者【${user.name}】(帳號: ${user.username}) 成功驗證登入系統`,
        user,
      });
      onLoginSuccess(user);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('登入時發生未預期錯誤，請重新再試。');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 w-full flex flex-col items-center justify-center p-6 bg-[#f8fafc] select-none min-h-[calc(100vh-85px)]">

      <div className="w-full max-w-[400px] bg-white rounded-2xl border border-slate-200/90 shadow-xs p-8 sm:p-9 transition-all">

        <div className="flex flex-col items-center">
          <div className="w-20 h-20 bg-indigo-50/70 border border-indigo-100/70 rounded-2xl flex items-center justify-center mb-4 shadow-2xs">
            <AppIcon className="w-12 h-12" roundedClass="rounded-xl" />
          </div>
          <h1 className="text-xl font-bold text-slate-800 tracking-tight text-center">
            {SYSTEM_VERSION.appName}
          </h1>
        </div>

        <div className="my-6 border-t border-slate-100" />

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-2 text-xs text-rose-700 animate-in fade-in duration-150">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <div className="font-medium">{errorMessage}</div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              帳號
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="請輸入帳號"
              autoFocus
              autoComplete="username"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              密碼
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="請輸入密碼"
              autoComplete="current-password"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-2.5 px-4 bg-[#4f46e5] hover:bg-[#4338ca] active:bg-[#3730a3] disabled:opacity-60 text-white font-medium text-sm rounded-lg shadow-2xs transition-colors flex items-center justify-center cursor-pointer"
          >
            {isLoading ? '登入驗證中...' : '登入系統'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-100 text-center">
          <span className="text-[11px] text-slate-400 font-mono">
            {SYSTEM_VERSION.getFullVersionString()}
          </span>
        </div>
      </div>
    </div>
  );
};
