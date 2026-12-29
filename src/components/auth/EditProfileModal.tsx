import React, { useState, useEffect } from 'react';
import { UserAccount } from '../../types/user';
import { updateUserProfile } from '../../services/userService';
import { recordAuditLog } from '../../services/auditLogService';
import { Check, AlertCircle } from 'lucide-react';
import { ClassicDialog } from '../ClassicDialog';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount;
  onSuccess: (updatedUser: UserAccount) => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSuccess,
}) => {
  const [name, setName] = useState(currentUser.name || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(currentUser.name || '');
      setErrorMessage(null);
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMessage('請輸入使用者名稱。');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const updated = await updateUserProfile(currentUser.id, trimmed);
      recordAuditLog({
        category: 'user_mgmt',
        action: '修改使用者名稱',
        details: `使用者【${currentUser.name}】修改名稱為【${updated.name}】`,
        user: updated,
      });
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : '更新使用者名稱失敗。');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="修改使用者名稱"
      maxWidth="max-w-sm"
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
          <label className="block font-bold text-slate-700">帳號</label>
          <div className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-600 font-mono">
            {currentUser.username}
          </div>
        </div>

        <div className="space-y-1">
          <label className="block font-bold text-slate-700">使用者名稱</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="請輸入使用者名稱"
            autoFocus
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 outline-none focus:ring-1 focus:ring-blue-500"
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
            disabled={isSubmitting || !name.trim()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isSubmitting ? '儲存中...' : '儲存修改'}</span>
          </button>
        </div>
      </form>
    </ClassicDialog>
  );
};
