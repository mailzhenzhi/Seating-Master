import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Plus,
  Users,
  Trash2,
  LayoutGrid,
  FileArchive,
  UploadCloud,
  ArrowLeftRight,
} from 'lucide-react';
import { ClassData } from '../types/seating';
import { UserAccount } from '../types/user';
import { AppIcon } from './AppIcon';
import { ClassicDialog } from './ClassicDialog';

interface ClassSelectionViewProps {
  classes: ClassData[];
  currentUser?: UserAccount | null;
  onSelectClass: (classId: string) => void;
  onCreateNewClass: (name: string, year: string, grade: string) => void;
  onDeleteClass: (classId: string) => void;
  onDownloadBackupZip?: () => void;
  onOpenRestoreModal?: () => void;
  onOpenTransferClass?: (cls: ClassData) => void;
}

export function getCurrentAcademicYearAndSemester() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const currentSemester = (month >= 8 || month === 1) ? '第1學期' : '第2學期';

  const recentYears = [
    '115學年度',
    '116學年度',
    '117學年度',
  ];

  return {
    year: '115學年度',
    semester: currentSemester,
    recentYears,
  };
}

export const initialAcademicInfo = getCurrentAcademicYearAndSemester();
export const RECENT_ACADEMIC_YEARS = initialAcademicInfo.recentYears;
export const SEMESTERS = ['第1學期', '第2學期'];

export const GRADE_STAGES = [
  {
    group: '國民小學',
    grades: [
      '國小一年級',
      '國小二年級',
      '國小三年級',
      '國小四年級',
      '國小五年級',
      '國小六年級',
    ],
  },
  {
    group: '國民中學',
    grades: ['國中一年級', '國中二年級', '國中三年級'],
  },
  {
    group: '高級中等學校',
    grades: ['高中一年級', '高中二年級', '高中三年級'],
  },
];

export const ClassSelectionView: React.FC<ClassSelectionViewProps> = ({
  classes,
  currentUser,
  onSelectClass,
  onCreateNewClass,
  onDeleteClass,
  onDownloadBackupZip,
  onOpenRestoreModal,
  onOpenTransferClass,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deletingClass, setDeletingClass] = useState<ClassData | null>(null);
  const [newName, setNewName] = useState('');
  const [selectedAcademicYear, setSelectedAcademicYear] = useState(initialAcademicInfo.year);
  const [selectedSemester, setSelectedSemester] = useState(initialAcademicInfo.semester);
  const [selectedGrade, setSelectedGrade] = useState('國中一年級');

  const handleConfirmCreate = () => {
    if (!newName.trim()) return;
    const fullYear = `${selectedAcademicYear}${selectedSemester}`;
    onCreateNewClass(newName.trim(), fullYear, selectedGrade);
    setNewName('');
    setShowCreateModal(false);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F8F9FA] overflow-y-auto p-4 sm:p-6 lg:p-10 xl:p-14 select-none">
      <div className="max-w-5xl lg:max-w-7xl 2xl:max-w-[1700px] 3xl:max-w-[2000px] mx-auto w-full space-y-6 lg:space-y-10 my-auto">

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex items-center gap-4">
            <AppIcon className="w-12 h-12 lg:w-16 lg:h-16 xl:w-20 xl:h-20 shrink-0" roundedClass="rounded-2xl" />
            <div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl xl:text-4xl font-black text-slate-900 tracking-tight">
                班級選擇與管理
              </h1>
              <p className="text-xs lg:text-sm xl:text-base text-slate-500 font-medium mt-1">
                請選擇要進行編排的班級，或建立新班級開始編排座位
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenRestoreModal && (
              <button
                onClick={onOpenRestoreModal}
                className="px-3.5 py-2 text-xs lg:text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                title="還原備份的 ZIP 或 JSON 檔案"
              >
                <UploadCloud className="w-4 h-4 text-slate-500" />
                還原備份
              </button>
            )}

            {onDownloadBackupZip && (
              <button
                onClick={onDownloadBackupZip}
                className="px-3.5 py-2 text-xs lg:text-sm font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
                title="一鍵打包下載目前所有班級學生名單與座位排位設定"
              >
                <FileArchive className="w-4 h-4 text-indigo-600" />
                備份全部 (ZIP)
              </button>
            )}

            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 text-xs lg:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              建立新班級
            </button>
          </div>
        </div>

        {classes.length === 0 ? (

          <div className="py-16 px-6 bg-white rounded-2xl border-2 border-dashed border-slate-200 text-center max-w-lg lg:max-w-2xl mx-auto space-y-4 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
              <LayoutGrid className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-base lg:text-xl font-bold text-slate-900">
                目前尚未建立任何班級
              </h2>
              <p className="text-xs lg:text-sm text-slate-500 mt-1 max-w-sm lg:max-w-lg mx-auto">
                系統為全新純淨狀態，無任何預設名單。若您手邊有先前匯出的備份 ZIP 壓縮檔，可直接點擊「還原備份」；亦可直接建立新班級！
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {onOpenRestoreModal && (
                <button
                  onClick={onOpenRestoreModal}
                  className="px-4 py-2.5 text-xs lg:text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all flex items-center gap-1.5"
                >
                  <UploadCloud className="w-4 h-4 text-slate-600" />
                  還原備份檔案 (.zip)
                </button>
              )}
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-5 py-2.5 text-xs lg:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                立即建立第一個班級
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs lg:text-sm text-slate-500">
              <span className="font-semibold text-slate-700">
                已有班級列表 ({classes.length} 間)
              </span>
              <span>點擊卡片即可進入座位編排工作區</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 lg:gap-6 2xl:gap-8">
              {classes.map((c) => {
                const isOwner = currentUser?.id === c.ownerId || (!c.ownerId && currentUser?.role !== 'admin');
                const isCoManager = Array.isArray(c.coManagerIds) && c.coManagerIds.includes(currentUser?.id || '');
                const canManageOrDelete = currentUser?.role === 'admin' || isOwner;

                const yearDisplay = c.academicYear?.match(/\d+學年度/)?.[0] || c.academicYear || '115學年度';
                const gradeDisplay = c.grade || '國中一年級';

                return (
                  <motion.div
                    key={c.id}
                    whileHover={{ y: -3 }}
                    onClick={() => onSelectClass(c.id)}
                    className="p-4 bg-white rounded-2xl border-2 border-indigo-400 hover:border-indigo-600 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group shadow-2xs"
                  >
                    <div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">

                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            {yearDisplay}
                          </span>

                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            {gradeDisplay}
                          </span>

                          {isOwner || (!isCoManager && currentUser?.role === 'admin') ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-700">
                              主要所有人
                            </span>
                          ) : isCoManager ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-700">
                              共同管理者
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                              班級成員
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {onOpenTransferClass && canManageOrDelete && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenTransferClass(c);
                              }}
                              className="text-slate-400 hover:text-amber-600 p-1 rounded-lg hover:bg-amber-50 transition-colors"
                              title="移轉班級管理權限給他人"
                            >
                              <ArrowLeftRight className="w-4 h-4" />
                            </button>
                          )}

                          {canManageOrDelete && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeletingClass(c);
                              }}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 transition-colors"
                              title="刪除此班級"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="text-xl font-bold text-slate-900 mt-3 mb-2 tracking-tight group-hover:text-indigo-600 transition-colors">
                        {c.name}
                      </div>
                    </div>

                    <div>
                      <div className="border-t border-slate-100 my-2.5" />
                      <div className="flex items-center justify-between text-xs text-slate-600 font-medium pt-0.5">
                        <div className="flex items-center gap-1.5 text-blue-600">
                          <Users className="w-4 h-4 text-blue-500 shrink-0" />
                          <span className="text-slate-700">學生 {c.students?.length || 0} 人</span>
                        </div>
                        <span className="text-slate-400 font-normal">網格 {c.rows} 排 × {c.cols} 欄</span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              <div
                onClick={() => setShowCreateModal(true)}
                className="p-5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/50 hover:bg-white hover:border-blue-400 transition-all cursor-pointer flex flex-col items-center justify-center min-h-[190px] group text-center"
              >
                <div className="w-10 h-10 rounded-full bg-slate-200/60 group-hover:bg-blue-50 text-slate-500 group-hover:text-blue-600 flex items-center justify-center transition-colors mb-2">
                  <Plus className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-700 group-hover:text-blue-600">
                  新增班級
                </span>
                <span className="text-[11px] text-slate-400 mt-0.5">
                  自訂名稱、年級與座位行列
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-slate-200 p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">
              建立新班級設定檔
            </h2>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  班級名稱 *
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="請輸入班級名稱（如 101班、一年忠班）"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500"
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  學年度與學期別
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="block text-[11px] text-slate-500 mb-0.5">學年度</span>
                    <select
                      value={selectedAcademicYear}
                      onChange={(e) => setSelectedAcademicYear(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      {RECENT_ACADEMIC_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 mb-0.5">學期</span>
                    <select
                      value={selectedSemester}
                      onChange={(e) => setSelectedSemester(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  學籍階段
                </label>
                <select
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                >
                  {GRADE_STAGES.map((g) => (
                    <optgroup key={g.group} label={g.group}>
                      {g.grades.map((gr) => (
                        <option key={gr} value={gr}>
                          {gr}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-1.5 text-xs text-slate-600 hover:text-slate-900"
              >
                取消
              </button>
              <button
                disabled={!newName.trim()}
                onClick={handleConfirmCreate}
                className="px-5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg shadow-sm"
              >
                建立並進入排位
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {deletingClass && (
        <ClassicDialog
          isOpen={true}
          onClose={() => setDeletingClass(null)}
          title="刪除班級確認"
          maxWidth="max-w-md"
          showFooter={true}
          confirmText="確定刪除"
          cancelText="取消"
          onConfirm={() => {
            onDeleteClass(deletingClass.id);
            setDeletingClass(null);
          }}
        >
          <div className="space-y-3 text-xs text-slate-800 py-1">
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
              <Trash2 className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-rose-900 text-xs">
                  確定要刪除「{deletingClass.name}」嗎？
                </div>
                <p className="text-[11px] text-rose-700 leading-relaxed">
                  刪除後，該班級之所有學生名單、座位歷史紀錄與本機實體資料夾將會被徹底清理，此操作無法復原。
                </p>
              </div>
            </div>
          </div>
        </ClassicDialog>
      )}
    </div>
  );
};
