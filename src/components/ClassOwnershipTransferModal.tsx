import React, { useState, useEffect } from 'react';
import { ClassData } from '../types/seating';
import { UserAccount } from '../types/user';
import { initAndGetUsers } from '../services/userService';
import { verifyPassword } from '../utils/cryptoAuth';
import { ClassicDialog } from './ClassicDialog';
import { ArrowRightLeft, ShieldAlert, AlertCircle } from 'lucide-react';

interface ClassOwnershipTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  classData: ClassData;
  currentUser: UserAccount;
  onTransferSuccess: (transferredClass: ClassData, newOwnerName: string) => void;
}

export const ClassOwnershipTransferModal: React.FC<ClassOwnershipTransferModalProps> = ({
  isOpen,
  onClose,
  classData,
  currentUser,
  onTransferSuccess,
}) => {
  const [availableUsers, setAvailableUsers] = useState<UserAccount[]>([]);
  const [targetUserId, setTargetUserId] = useState<string>('');
  const [operatorPassword, setOperatorPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setOperatorPassword('');
      setErrorMessage(null);
      initAndGetUsers().then((list) => {

        const candidates = list.filter((u) => u.id !== classData.ownerId);
        setAvailableUsers(candidates);
        if (candidates.length > 0) {
          setTargetUserId(candidates[0].id);
        }
      });
    }
  }, [isOpen, classData.ownerId]);

  if (!isOpen) return null;

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUserId) {
      setErrorMessage('請選取接收班級管理權之目標使用者。');
      return;
    }
    if (!operatorPassword) {
      setErrorMessage('為維護班級資料安全，請輸入您當前的登入密碼進行身分確認。');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {

      const isPasswordCorrect = await verifyPassword(
        operatorPassword,
        currentUser.passwordSalt,
        currentUser.passwordHash
      );

      if (!isPasswordCorrect) {
        setErrorMessage('登入密碼驗證錯誤，無法執行管理權移轉。');
        setIsSubmitting(false);
        return;
      }

      const targetUser = availableUsers.find((u) => u.id === targetUserId);
      const targetName = targetUser?.name || '新教師';

      const updatedClass: ClassData = {
        ...classData,
        ownerId: targetUserId,
        updatedAt: new Date().toISOString(),
      };

      onTransferSuccess(updatedClass, targetName);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : '移轉班級失敗。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedTargetUser = availableUsers.find((u) => u.id === targetUserId);

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title={`移轉【${classData.name}】之班級管理權`}
      maxWidth="max-w-md"
      showFooter={false}
    >
      <form onSubmit={handleTransfer} className="space-y-4 py-1 text-xs">

        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-amber-950 text-sm">
              即將移轉班級管理權限
            </div>
            <p className="text-xs text-amber-900 leading-relaxed">
              完成移轉後，【{classData.name}】將完全移交給新指派之教師。
              {currentUser.role !== 'admin' && (
                <span className="font-bold underline text-amber-950">
                  您將立即喪失此班級之檢視與編輯權限，班級清單中將不再顯示此班級。
                </span>
              )}
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="font-medium">{errorMessage}</div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block font-bold text-slate-800">
            請選擇移轉接收人（新管理者）
          </label>
          {availableUsers.length > 0 ? (
            <select
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 outline-none focus:ring-1 focus:ring-amber-500 font-semibold cursor-pointer"
            >
              {availableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} - {u.username}
                </option>
              ))}
            </select>
          ) : (
            <div className="text-slate-500 italic p-2 border border-slate-200 rounded-lg bg-slate-50">
              系統目前無其他可指派之使用者帳號，請由管理員先於使用者管理中建立新帳號。
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block font-bold text-slate-800">
              輸入您的登入密碼確認授權
            </label>
            <span className="text-[11px] text-slate-500 font-mono">
              帳號: {currentUser.username}
            </span>
          </div>
          <div className="relative">
            <input
              type="password"
              value={operatorPassword}
              onChange={(e) => setOperatorPassword(e.target.value)}
              placeholder="請輸入您個人的登入密碼"
              className="w-full pl-3 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 outline-none focus:ring-1 focus:ring-amber-500 font-mono"
            />
          </div>
          <p className="text-[11px] text-slate-500">
            * 必須輸入密碼方可完成轉移，防止他人誤觸或未授權奪權。
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={!targetUserId || !operatorPassword || isSubmitting}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>{isSubmitting ? '驗證移轉中...' : `確認移轉給 ${selectedTargetUser?.name || '新老師'}`}</span>
          </button>
        </div>
      </form>
    </ClassicDialog>
  );
};
