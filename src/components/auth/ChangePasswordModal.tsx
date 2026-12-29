import React, { useState } from 'react';
import { UserAccount } from '../../types/user';
import { updateUserPassword } from '../../services/userService';
import { recordAuditLog } from '../../services/auditLogService';
import { verifyPassword, validatePasswordPolicy } from '../../utils/cryptoAuth';
import { KeyRound, Check, X, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { ClassicDialog } from '../ClassicDialog';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount;
  onSuccess: (updatedUser: UserAccount) => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSuccess,
}) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const policy = validatePasswordPolicy(newPassword);
  const isMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit = oldPassword && policy.isValid && isMatch && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword) {
      setErrorMessage('請輸入目前的舊密碼。');
      return;
    }
    if (!policy.isValid) {
      setErrorMessage('新密碼不符合安全強度規範。');
      return;
    }
    if (!isMatch) {
      setErrorMessage('兩次輸入的新密碼不一致。');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {

      const isOldCorrect = await verifyPassword(
        oldPassword,
        currentUser.passwordSalt,
        currentUser.passwordHash
      );
      if (!isOldCorrect) {
        setErrorMessage('目前的舊密碼輸入不正確，請重新確認。');
        setIsSubmitting(false);
        return;
      }

      const updated = await updateUserPassword(currentUser.id, newPassword);
      recordAuditLog({
        category: 'auth',
        action: '修改登入密碼',
        details: `使用者【${currentUser.name}】更新了自己的高強度登入密碼`,
        user: updated,
      });
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('變更密碼時發生錯誤。');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="修改登入密碼"
      maxWidth="max-w-md"
      showFooter={false}
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-1 text-xs">
        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="font-medium">{errorMessage}</div>
          </div>
        )}

        <div className="space-y-1">
          <label className="block font-bold text-slate-700">目前舊密碼</label>
          <input
            type={showPassword ? 'text' : 'password'}
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            placeholder="請輸入目前的密碼"
            autoFocus
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 font-mono"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="block font-bold text-slate-700">設定新密碼</label>
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPassword ? '隱藏' : '顯示'}</span>
            </button>
          </div>
          <input
            type={showPassword ? 'text' : 'password'}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="請輸入符合規範的新密碼"
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 font-mono"
          />
        </div>

        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
          <div className="font-bold text-slate-700">密碼強度規範：</div>
          <div className="grid grid-cols-2 gap-1 text-[11px]">
            <div className={`flex items-center gap-1 ${policy.hasUpper ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
              {policy.hasUpper ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-slate-400" />}
              <span>大寫英文 (A-Z)</span>
            </div>
            <div className={`flex items-center gap-1 ${policy.hasLower ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
              {policy.hasLower ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-slate-400" />}
              <span>小寫英文 (a-z)</span>
            </div>
            <div className={`flex items-center gap-1 ${policy.hasDigit ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
              {policy.hasDigit ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-slate-400" />}
              <span>數字 (0-9)</span>
            </div>
            <div className={`flex items-center gap-1 ${policy.hasSpecial ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
              {policy.hasSpecial ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-slate-400" />}
              <span>符號 (!@#$...)</span>
            </div>
            <div className={`col-span-2 flex items-center gap-1 ${policy.hasMinLength ? 'text-emerald-700 font-bold' : 'text-slate-500'}`}>
              {policy.hasMinLength ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-slate-400" />}
              <span>至少 8 碼（目前 {newPassword.length} 碼）</span>
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <label className="block font-bold text-slate-700">再次確認新密碼</label>
          <input
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="請再次輸入新密碼"
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 font-mono"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>{isSubmitting ? '更新中...' : '確認修改'}</span>
          </button>
        </div>
      </form>
    </ClassicDialog>
  );
};
