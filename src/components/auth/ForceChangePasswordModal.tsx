import React, { useState } from 'react';
import { UserAccount } from '../../types/user';
import { updateUserPassword } from '../../services/userService';
import { validatePasswordPolicy } from '../../utils/cryptoAuth';
import { KeyRound, Check, X, Eye, EyeOff, AlertCircle, ShieldAlert } from 'lucide-react';

interface ForceChangePasswordModalProps {
  user: UserAccount;
  onPasswordChanged: (updatedUser: UserAccount) => void;
}

export const ForceChangePasswordModal: React.FC<ForceChangePasswordModalProps> = ({
  user,
  onPasswordChanged,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const policy = validatePasswordPolicy(newPassword);
  const isMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit = policy.isValid && isMatch && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policy.isValid) {
      setErrorMessage('請確認新密碼已符合全部五項安全規則。');
      return;
    }
    if (!isMatch) {
      setErrorMessage('兩次輸入的新密碼不一致，請再次確認。');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const updated = await updateUserPassword(user.id, newPassword);
      onPasswordChanged(updated);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('變更密碼失敗，請稍後再試。');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/85 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-amber-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">

        <div className="bg-gradient-to-r from-amber-600 to-amber-700 text-white p-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-xl">
              <ShieldAlert className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-tight">
                首次登入安全升級：請立即設定專屬新密碼
              </h2>
              <p className="text-xs text-amber-100 mt-0.5">
                帳號：<span className="font-mono font-bold text-white">{user.username}</span>（{user.name}）
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed">
            系統管理員核發之初始密碼為隨機純數字，為了保障您的班級學生名冊與座位資料安全，系統規定初次登入必須立即更新為包含大小寫英文字母、數字與特殊符號之強密碼。
          </div>

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="font-medium leading-relaxed">{errorMessage}</div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              設定新密碼
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="請輸入符合強度規範之新密碼"
                autoFocus
                className="w-full pl-3 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-100 transition-all font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
            <div className="text-xs font-bold text-slate-700 mb-1">密碼強度即時檢核：</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
              <div className={`flex items-center gap-1.5 ${policy.hasUpper ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                {policy.hasUpper ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5 text-slate-400" />}
                <span>至少 1 個英文大寫字母 (A-Z)</span>
              </div>
              <div className={`flex items-center gap-1.5 ${policy.hasLower ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                {policy.hasLower ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5 text-slate-400" />}
                <span>至少 1 個英文小寫字母 (a-z)</span>
              </div>
              <div className={`flex items-center gap-1.5 ${policy.hasDigit ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                {policy.hasDigit ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5 text-slate-400" />}
                <span>至少 1 個數字 (0-9)</span>
              </div>
              <div className={`flex items-center gap-1.5 ${policy.hasSpecial ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                {policy.hasSpecial ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5 text-slate-400" />}
                <span>至少 1 個符號 (!@#$%^&*...)</span>
              </div>
              <div className={`flex items-center gap-1.5 sm:col-span-2 ${policy.hasMinLength ? 'text-emerald-700 font-semibold' : 'text-slate-500'}`}>
                {policy.hasMinLength ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <X className="w-3.5 h-3.5 text-slate-400" />}
                <span>長度至少 8 碼（目前 {newPassword.length} 碼）</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              再次確認新密碼
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="請再次輸入相同的新密碼"
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-100 transition-all font-mono"
            />
            {confirmPassword && !isMatch && (
              <div className="text-[11px] text-rose-600 font-medium">
                兩次輸入的密碼不一致
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full mt-2 py-2.5 px-4 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 disabled:opacity-50 text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>{isSubmitting ? '儲存中...' : '確認更新密碼並進入系統'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
