import React, { useState, useEffect } from 'react';
import { UserAccount, UserRole } from '../../types/user';
import {
  initAndGetUsers,
  createUserByAdmin,
  resetUserPasswordByAdmin,
  deleteUserByAdmin,
  updateUserRoleByAdmin,
  getUserRoleLabel,
} from '../../services/userService';
import { recordAuditLog } from '../../services/auditLogService';
import { ClassicDialog } from '../ClassicDialog';
import {
  Users,
  UserPlus,
  Shield,
  GraduationCap,
  KeyRound,
  Trash2,
  Copy,
  Check,
  AlertCircle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

interface UserManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount;
}

export const UserManagementModal: React.FC<UserManagementModalProps> = ({
  isOpen,
  onClose,
  currentUser,
}) => {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [newUsername, setNewUsername] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('user');
  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<{
    username: string;
    name: string;
    numericPassword: string;
    isReset?: boolean;
  } | null>(null);
  const [hasCopied, setHasCopied] = useState(false);
  const [deletingUser, setDeletingUser] = useState<UserAccount | null>(null);
  const [resettingUser, setResettingUser] = useState<UserAccount | null>(null);

  const loadUsers = async () => {
    const list = await initAndGetUsers();
    setUsers(list);
  };

  useEffect(() => {
    if (isOpen) {
      loadUsers();
      setErrorMessage(null);
      setSuccessNotice(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newName.trim()) {
      setErrorMessage('請填寫完整帳號與姓名。');
      return;
    }

    setIsCreating(true);
    setErrorMessage(null);

    try {
      const { user: created, initialNumericPassword } = await createUserByAdmin(
        newUsername,
        newName,
        newRole
      );
      recordAuditLog({
        category: 'user_mgmt',
        action: '新增使用者帳號',
        details: `管理員建立新帳號【${created.name}】(帳號: ${created.username}, 身份組: ${getUserRoleLabel(created.role)})`,
      });
      await loadUsers();
      setNewUsername('');
      setNewName('');
      setNewRole('user');
      setSuccessNotice({
        username: created.username,
        name: created.name,
        numericPassword: initialNumericPassword,
        isReset: false,
      });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('建立使用者失敗。');
      }
    } finally {
      setIsCreating(false);
    }
  };

  const handleChangeRole = async (targetUser: UserAccount, nextRole: UserRole) => {
    if (targetUser.role === nextRole) return;
    setErrorMessage(null);
    try {
      await updateUserRoleByAdmin(targetUser.id, nextRole, currentUser.id);
      recordAuditLog({
        category: 'user_mgmt',
        action: '變更使用者身份組',
        details: `管理員將【${targetUser.name}】(帳號: ${targetUser.username}) 身份組變更為「${getUserRoleLabel(nextRole)}」`,
      });
      await loadUsers();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : '變更身份組失敗');
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resettingUser) return;
    const targetUser = resettingUser;
    setResettingUser(null);

    try {
      const { newNumericPassword } = await resetUserPasswordByAdmin(targetUser.id);
      recordAuditLog({
        category: 'user_mgmt',
        action: '重設使用者密碼',
        details: `管理員重設【${targetUser.name}】(帳號: ${targetUser.username}) 之密碼為預設 6 位純數字`,
      });
      await loadUsers();
      setSuccessNotice({
        username: targetUser.username,
        name: targetUser.name,
        numericPassword: newNumericPassword,
        isReset: true,
      });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : '重設密碼失敗');
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser) return;
    const targetUser = deletingUser;
    setDeletingUser(null);

    try {
      await deleteUserByAdmin(targetUser.id, currentUser.id);
      recordAuditLog({
        category: 'user_mgmt',
        action: '刪除使用者帳號',
        details: `管理員刪除了使用者【${targetUser.name}】(帳號: ${targetUser.username})`,
      });
      await loadUsers();
      if (successNotice?.username === targetUser.username) {
        setSuccessNotice(null);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : '刪除使用者失敗');
    }
  };

  const handleCopyPassword = () => {
    if (!successNotice) return;
    navigator.clipboard.writeText(successNotice.numericPassword);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2500);
  };

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="系統使用者與權限管理中心"
      maxWidth="max-w-3xl"
      showFooter={false}
    >
      <div className="space-y-5 text-xs text-slate-800 py-1">
        {successNotice && (
          <div className="p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl shadow-sm animate-in fade-in duration-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="p-1.5 bg-emerald-100 rounded-lg text-emerald-700">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="font-bold text-sm text-emerald-950">
                    {successNotice.isReset ? '密碼重設成功！' : '使用者帳號已成功建立！'}
                  </div>
                  <div className="text-xs text-emerald-900 leading-relaxed">
                    已為【{successNotice.name}】（帳號：<span className="font-mono font-bold">{successNotice.username}</span>）核發 6 位純數字預設密碼：
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <span className="font-mono text-2xl font-black tracking-widest text-emerald-800 bg-white px-4 py-1 rounded-xl border border-emerald-300 shadow-2xs tabular-nums">
                      {successNotice.numericPassword}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPassword}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                    >
                      {hasCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{hasCopied ? '已複製！' : '複製密碼'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-emerald-700 font-medium pt-1">
                    請將此純數字密碼交付該使用者，使用者首次登入後系統將強制要求設定高強度密碼。
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSuccessNotice(null)}
                className="text-emerald-700 hover:text-emerald-900 p-1 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
          <div className="font-bold text-sm text-slate-900 flex items-center gap-2 mb-3">
            <UserPlus className="w-4 h-4 text-blue-600" />
            <span>新增使用者帳號</span>
          </div>

          {errorMessage && (
            <div className="p-2.5 mb-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                帳號
              </label>
              <input
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="請輸入帳號"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                姓名
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="請輸入姓名"
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                身份組
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value="user">一般使用者</option>
                <option value="teacher">教師</option>
                <option value="admin">系統管理員</option>
              </select>
            </div>

            <div>
              <button
                type="submit"
                disabled={isCreating}
                className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-lg shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isCreating ? '建立中...' : '建立並產生密碼'}</span>
              </button>
            </div>
          </form>
          <div className="text-[11px] text-slate-500 mt-2">
            系統將自動核發一組 6 位純數字預設密碼，使用者登入後必須立即修改為包含大小寫英數與符號之強密碼。「教師」身份組於班級設定中具備預先排位設定與管理權限。
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-600" />
              <span>現有使用者列表 ({users.length})</span>
            </div>
            <button
              type="button"
              onClick={loadUsers}
              className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer font-medium"
            >
              <RefreshCw className="w-3 h-3" />
              <span>重新整理</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold">
                  <th className="py-2.5 px-3">帳號</th>
                  <th className="py-2.5 px-3">姓名</th>
                  <th className="py-2.5 px-3">身份組</th>
                  <th className="py-2.5 px-3">密碼狀態</th>
                  <th className="py-2.5 px-3">建立日期</th>
                  <th className="py-2.5 px-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {users.map((u) => {
                  const isSelf = u.id === currentUser.id;

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                        <span>{u.username}</span>
                        {isSelf && (
                          <span className="ml-2 text-[11px] text-blue-600 font-sans font-medium">
                            目前登入
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-medium">{u.name}</td>
                      <td className="py-2.5 px-3">
                        {isSelf ? (
                          <span className="inline-flex items-center gap-1 font-bold text-indigo-700">
                            {u.role === 'admin' ? (
                              <Shield className="w-3 h-3 text-indigo-600" />
                            ) : u.role === 'teacher' ? (
                              <GraduationCap className="w-3 h-3 text-blue-600" />
                            ) : null}
                            <span>{getUserRoleLabel(u.role)}</span>
                          </span>
                        ) : (
                          <select
                            value={u.role}
                            onChange={(e) => handleChangeRole(u, e.target.value as UserRole)}
                            aria-label={`變更 ${u.username} 的身份組`}
                            className="bg-white border border-slate-200 rounded-md px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
                          >
                            <option value="user">一般使用者</option>
                            <option value="teacher">教師</option>
                            <option value="admin">系統管理員</option>
                          </select>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {u.mustChangePassword ? (
                          <span className="text-amber-700 font-semibold text-[11px]">
                            待首次登入改密
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold text-[11px] flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>正常使用中</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 text-[11px] tabular-nums">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('zh-TW') : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setResettingUser(u)}
                          className="px-2.5 py-1 text-[11px] font-bold text-amber-700 hover:text-amber-800 hover:bg-amber-50 rounded-lg border border-amber-200 transition-colors cursor-pointer"
                          title="產生一組全新 6 位純數字密碼並強制該使用者登入後修改"
                        >
                          重設密碼
                        </button>

                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => setDeletingUser(u)}
                            className="px-2 py-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-rose-200 transition-colors cursor-pointer"
                            title="刪除此使用者"
                          >
                            刪除
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl shadow-2xs cursor-pointer transition-colors"
          >
            關閉管理面板
          </button>
        </div>
      </div>

      {deletingUser && (
        <ClassicDialog
          isOpen={true}
          onClose={() => setDeletingUser(null)}
          title="刪除使用者確認"
          maxWidth="max-w-md"
          showFooter={true}
          confirmText="確定刪除"
          cancelText="取消"
          onConfirm={handleConfirmDeleteUser}
        >
          <div className="space-y-3 text-xs text-slate-800 py-1">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
              <Trash2 className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-rose-900 text-xs">
                  確定要刪除使用者「{deletingUser.name} - {deletingUser.username}」嗎？
                </div>
                <p className="text-[11px] text-rose-700 leading-relaxed">
                  刪除後，該帳號將無法再登入系統，此動作無法復原。
                </p>
              </div>
            </div>
          </div>
        </ClassicDialog>
      )}

      {resettingUser && (
        <ClassicDialog
          isOpen={true}
          onClose={() => setResettingUser(null)}
          title="重設密碼確認"
          maxWidth="max-w-md"
          showFooter={true}
          confirmText="確定重設"
          cancelText="取消"
          onConfirm={handleConfirmResetPassword}
        >
          <div className="space-y-3 text-xs text-slate-800 py-1">
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
              <KeyRound className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-amber-900 text-xs">
                  確定要重設「{resettingUser.name} - {resettingUser.username}」的密碼嗎？
                </div>
                <p className="text-[11px] text-amber-700 leading-relaxed">
                  系統將產生一組隨機 6 位純數字預設密碼，該使用者登入後必須立即修改為符合安全規範之高強度密碼。
                </p>
              </div>
            </div>
          </div>
        </ClassicDialog>
      )}
    </ClassicDialog>
  );
};
