import React, { useState, useEffect } from 'react';
import { ClassData } from '../types/seating';
import { UserAccount } from '../types/user';
import { initAndGetUsers } from '../services/userService';
import { recordAuditLog } from '../services/auditLogService';
import {
  UserPlus,
  Search,
  Check,
  X,
} from 'lucide-react';

interface ClassCoManagersModalProps {
  isOpen: boolean;
  onClose: () => void;
  classData: ClassData;
  currentUser: UserAccount;
  onSaveCoManagers: (updatedClass: ClassData) => void;
}

export const ClassCoManagersModal: React.FC<ClassCoManagersModalProps> = ({
  isOpen,
  onClose,
  classData,
  currentUser,
  onSaveCoManagers,
}) => {
  const [allUsers, setAllUsers] = useState<UserAccount[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      initAndGetUsers().then((list) => {
        setAllUsers(list);
      });
      setSelectedIds(classData.coManagerIds || []);
      setSearchQuery('');
    }
  }, [isOpen, classData]);

  if (!isOpen) return null;

  const primaryOwner = allUsers.find((u) => u.id === classData.ownerId) || {
    id: classData.ownerId || 'admin',
    username: 'admin',
    name: '系統管理員',
    role: 'admin' as const,
  };

  const candidateUsers = allUsers.filter((u) => u.id !== classData.ownerId);

  const filteredCandidates = candidateUsers.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      u.name.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q)
    );
  });

  const handleToggleUser = (userId: string) => {
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSelectAll = () => {
    const toAdd = filteredCandidates.map((u) => u.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...toAdd])));
  };

  const handleDeselectAll = () => {
    if (searchQuery.trim()) {
      const removing = new Set(filteredCandidates.map((u) => u.id));
      setSelectedIds((prev) => prev.filter((id) => !removing.has(id)));
    } else {
      setSelectedIds([]);
    }
  };

  const handleConfirmSave = async () => {
    setIsSubmitting(true);
    try {
      const updatedClass: ClassData = {
        ...classData,
        coManagerIds: selectedIds,
        updatedAt: new Date().toISOString(),
      };

      onSaveCoManagers(updatedClass);

      recordAuditLog({
        category: 'class',
        action: '指定班級共同管理人員',
        details: `更新班級「${classData.name}」共同管理人員，共指定 ${selectedIds.length} 位成員`,
        user: currentUser,
      });

      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs select-none">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">

        <div className="p-5 pb-4 flex items-center justify-between border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 shadow-2xs">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                指定班級共同管理人員
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                主要所有人可指定多位使用者共同管理此班級（不限制人數）
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title="關閉視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-800">

          <div className="bg-[#f8fbff] border border-blue-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 tracking-tight">
                {classData.academicYear} · {classData.grade} · {classData.name}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span>班級主要所有人：</span>
                <span className="font-bold text-slate-800">{primaryOwner.username}</span>
                <span className="ml-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-100 text-purple-700">
                  主要所有人 (永久管理)
                </span>
              </div>
            </div>

            <div className="shrink-0">
              <div className="px-3.5 py-1.5 rounded-xl font-bold text-xs bg-indigo-50 border border-indigo-200 text-indigo-700 shadow-2xs">
                目前已指定 <span className="font-black text-indigo-800">{selectedIds.length}</span> 位共同管理者
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">

            <div className="relative w-full sm:flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋使用者姓名、帳號..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors shadow-2xs"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleSelectAll}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer shadow-2xs"
              >
                全選所有成員
              </button>
              <button
                type="button"
                onClick={handleDeselectAll}
                className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer shadow-2xs"
              >
                全部取消勾選
              </button>
            </div>
          </div>

          <div className="border border-slate-200/90 rounded-2xl bg-white shadow-2xs divide-y divide-slate-100 overflow-hidden">

            <div className="p-3.5 flex items-center justify-between bg-slate-50/60">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-900 text-xs">{primaryOwner.name}</span>
                  <span className="font-mono text-xs text-slate-400">@{primaryOwner.username}</span>
                  {primaryOwner.role === 'admin' && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 text-amber-800">
                      系統管理員
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-purple-100 text-purple-700">
                    主要所有人
                  </span>
                </div>
              </div>
              <span className="text-purple-600 font-bold text-xs shrink-0">擁有全部權限</span>
            </div>

            {filteredCandidates.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                {searchQuery ? '找不到符合搜尋條件的使用者' : '系統中尚無其他可指派的使用者帳號'}
              </div>
            ) : (
              filteredCandidates.map((u) => {
                const isSelected = selectedIds.includes(u.id);

                return (
                  <div
                    key={u.id}
                    onClick={() => handleToggleUser(u.id)}
                    className={`p-3.5 flex items-center justify-between transition-colors cursor-pointer hover:bg-slate-50/80 ${
                      isSelected ? 'bg-indigo-50/30' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'border-2 border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-800 text-xs">{u.name}</span>
                        <span className="font-mono text-xs text-slate-400">@{u.username}</span>
                        {u.role === 'admin' && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 text-amber-800">
                            系統管理員
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-xs">
                      {isSelected ? (
                        <span className="text-indigo-600 font-bold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          已指定共同管理
                        </span>
                      ) : (
                        <span className="text-slate-400">點擊指派</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="p-4 px-5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            已指定 <span className="font-bold text-indigo-700">{selectedIds.length}</span> 位共同管理人員（不限制人數）
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={isSubmitting}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#4f46e5] hover:bg-[#4338ca] active:bg-[#3730a3] rounded-xl shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              確認並儲存設定
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
