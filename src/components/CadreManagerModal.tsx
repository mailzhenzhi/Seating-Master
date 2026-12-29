import React, { useState } from 'react';
import { ClassicDialog } from './ClassicDialog';
import { Plus, Trash2, X, Award } from 'lucide-react';
import { CadreAssignment, Student } from '../types/seating';

interface CadreManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  cadres: CadreAssignment[];
  students: Student[];
  onSaveCadres: (cadres: CadreAssignment[]) => void;
}

export const CadreManagerModal: React.FC<CadreManagerModalProps> = ({
  isOpen,
  onClose,
  cadres: initialCadres,
  students,
  onSaveCadres,
}) => {
  const [cadres, setCadres] = useState<CadreAssignment[]>(initialCadres);
  const [newTitle, setNewTitle] = useState('');

  if (!isOpen) return null;

  const getCadreStudentIds = (cadre: CadreAssignment): string[] => {
    if (cadre.studentIds && cadre.studentIds.length > 0) return cadre.studentIds;
    return cadre.studentId ? [cadre.studentId] : [];
  };

  const handleAddStudentToCadre = (cadreId: string, studentId: string) => {
    setCadres(
      cadres.map((c) => {
        if (c.id !== cadreId) return c;
        const currentIds = getCadreStudentIds(c);
        if (currentIds.includes(studentId)) return c;
        const updatedIds = [...currentIds, studentId];
        return {
          ...c,
          studentId: updatedIds[0] || null,
          studentIds: updatedIds,
        };
      })
    );
  };

  const handleRemoveStudentFromCadre = (cadreId: string, studentId: string) => {
    setCadres(
      cadres.map((c) => {
        if (c.id !== cadreId) return c;
        const currentIds = getCadreStudentIds(c);
        const updatedIds = currentIds.filter((id) => id !== studentId);
        return {
          ...c,
          studentId: updatedIds[0] || null,
          studentIds: updatedIds,
        };
      })
    );
  };

  const handleAddCadre = () => {
    if (!newTitle.trim()) return;
    const newCadre: CadreAssignment = {
      id: `cadre_${Date.now()}_${cadres.length + 1}`,
      title: newTitle.trim(),
      studentId: null,
      studentIds: [],
      isCustom: true,
    };
    setCadres([...cadres, newCadre]);
    setNewTitle('');
  };

  const handleUpdateTitle = (cadreId: string, title: string) => {
    setCadres(cadres.map((c) => (c.id === cadreId ? { ...c, title } : c)));
  };

  const handleDeleteCadre = (cadreId: string) => {
    setCadres(cadres.filter((c) => c.id !== cadreId));
  };

  const handleSave = () => {
    onSaveCadres(cadres);
    onClose();
  };

  return (
    <ClassicDialog
      isOpen={isOpen}
      onClose={onClose}
      title="班級幹部職稱與名單指派"
      maxWidth="max-w-3xl"
      onConfirm={handleSave}
      confirmText="儲存名單"
      cancelText="取消"
    >
      <div className="space-y-4 text-xs text-slate-800">

        <div className="border border-slate-200 bg-slate-50/60 rounded-xl p-3.5 space-y-2">
          <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-blue-600" />
            <span>新增幹部職稱</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddCadre()}
              placeholder="例如：副班長、風紀股長、衛生股長、英文小老師"
              className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
            />
            <button
              type="button"
              onClick={handleAddCadre}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1 cursor-pointer shrink-0 shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>新增職稱</span>
            </button>
          </div>
        </div>

        <div className="border border-slate-200 bg-white rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/80 font-bold text-slate-800 flex items-center justify-between">
            <span>幹部職位配置表（支援同職稱多人指派，產出名單將依序排列）</span>
            <span className="text-[11px] text-slate-500 font-normal">
              共 {cadres.length} 個幹部項目
            </span>
          </div>

          <div className="overflow-x-auto max-h-[50vh]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-700 font-bold bg-slate-50/80">
                  <th className="py-2.5 px-3.5 w-40">幹部職稱</th>
                  <th className="py-2.5 px-3.5">已指派學生名單</th>
                  <th className="py-2.5 px-3.5 w-48">指派成員</th>
                  <th className="py-2.5 px-3.5 w-24 text-center">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cadres.map((c) => {
                  const assignedIds = getCadreStudentIds(c);
                  const assignedStudents = assignedIds
                    .map((id) => students.find((s) => s.id === id))
                    .filter((s): s is Student => s !== undefined);

                  const unassignedStudents = students.filter(
                    (s) => !assignedIds.includes(s.id)
                  );

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-3.5 align-top">
                        <input
                          type="text"
                          value={c.title}
                          onChange={(e) => handleUpdateTitle(c.id, e.target.value)}
                          className="w-full bg-white border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md px-2.5 py-1 font-semibold text-slate-800 outline-none shadow-2xs"
                        />
                      </td>
                      <td className="py-2.5 px-3.5 align-top">
                        {assignedStudents.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {assignedStudents.map((s) => (
                              <span
                                key={s.id}
                                className="inline-flex items-center gap-1 font-medium text-slate-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-[11px]"
                              >
                                <span className="font-mono text-[10px] text-blue-700 font-bold">
                                  #{String(s.seatNumber).padStart(2, '0')}
                                </span>
                                <span>{s.name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveStudentFromCadre(c.id, s.id)}
                                  className="text-slate-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                                  title="移除此成員"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">-- 尚未指派成員 --</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 align-top">
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              handleAddStudentToCadre(c.id, e.target.value);
                            }
                          }}
                          className="w-full bg-white border border-slate-200 rounded-md px-2.5 py-1 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                        >
                          <option value="">＋ 選取加入學生...</option>
                          {unassignedStudents.map((s) => (
                            <option key={s.id} value={s.id}>
                              #{s.seatNumber} {s.name} ({s.gender === 'M' ? '男' : '女'})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3.5 text-center align-top">
                        <div className="flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteCadre(c.id)}
                            className="text-slate-400 hover:text-rose-600 p-1.5 rounded hover:bg-rose-50 cursor-pointer transition-colors"
                            title="刪除幹部列"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ClassicDialog>
  );
};
