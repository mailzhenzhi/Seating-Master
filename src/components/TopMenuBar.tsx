import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  Save,
  Download,
  Trash2,
  ArrowLeftRight,
  User,
  Users,
  Award,
  History,
  KeyRound,
  Info,
  Check,
  Sliders,
  FileArchive,
  UploadCloud,
  LogOut,
  BookOpen,
  UserPlus,
  Plus,
} from 'lucide-react';
import { ClassData, LicenseRecord, LotteryActivityType } from '../types/seating';
import { UserAccount } from '../types/user';
import { AppIcon } from './AppIcon';
import { SYSTEM_VERSION } from '../config/version';

interface TopMenuBarProps {
  currentClass: ClassData | null;
  allClasses: ClassData[];
  license?: LicenseRecord | null;
  currentUser?: UserAccount | null;
  viewPerspective: 'teacher' | 'student';
  zoom: number;
  showGenderColors: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isClassSelectView?: boolean;
  onSelectClass: (classId: string) => void;
  onNewClass: () => void;
  onSaveManual: () => void;
  onOpenExport: () => void;
  onReplaySplash?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearSeats: () => void;
  onToggleViewPerspective: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onToggleGenderColors: () => void;
  onOpenStudentList: () => void;
  onOpenCadres: () => void;
  onOpenClassSettings: () => void;
  onOpenTimeMachine: () => void;
  onOpenUserManual?: () => void;
  onOpenAbout: () => void;
  onBackToClassSelection?: () => void;
  onDownloadBackupZip?: () => void;
  onOpenRestoreModal?: () => void;
  onSafeExit?: () => void;
  onOpenLottery?: (activityType?: LotteryActivityType) => void;
  onLogout?: () => void;
  onOpenEditProfile?: () => void;
  onOpenChangePassword?: () => void;
  onOpenUserManagement?: () => void;
  onOpenAuditLogs?: () => void;
  onOpenTransferOwnership?: () => void;
  onOpenCoManagers?: () => void;
}

export const TopMenuBar: React.FC<TopMenuBarProps> = ({
  currentClass,
  allClasses,
  license,
  currentUser,
  viewPerspective,
  zoom,
  showGenderColors,
  canUndo,
  canRedo,
  isClassSelectView,
  onSelectClass,
  onNewClass,
  onSaveManual,
  onOpenExport,
  onUndo,
  onRedo,
  onClearSeats,
  onToggleViewPerspective,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onToggleGenderColors,
  onOpenStudentList,
  onOpenCadres,
  onOpenClassSettings,
  onOpenTimeMachine,
  onOpenUserManual,
  onOpenAbout,
  onBackToClassSelection,
  onDownloadBackupZip,
  onOpenRestoreModal,
  onSafeExit,
  onOpenLottery,
  onLogout,
  onOpenEditProfile,
  onOpenChangePassword,
  onOpenUserManagement,
  onOpenAuditLogs,
  onOpenTransferOwnership,
  onOpenCoManagers,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleMenu = (menuName: string) => {
    setOpenMenu(openMenu === menuName ? null : menuName);
  };

  const closeMenu = () => setOpenMenu(null);

  const hasClass = !!currentClass && !isClassSelectView;
  const isOwnerOrAdmin =
    currentUser?.role === 'admin' ||
    (currentClass && (!currentClass.ownerId || currentClass.ownerId === currentUser?.id));

  const formatLocalComputerTime = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const [taiwanTime, setTaiwanTime] = useState<string>(() => formatLocalComputerTime(new Date()));

  useEffect(() => {
    const updateTick = () => {
      setTaiwanTime(formatLocalComputerTime(new Date()));
    };

    updateTick();
    const tickInterval = setInterval(updateTick, 1000);
    return () => clearInterval(tickInterval);
  }, []);

  const renderTimeBadge = () => (
    <div
      className="flex items-center gap-2 px-3.5 py-1 bg-emerald-50/70 border border-emerald-400 rounded-full text-xs select-none transition-colors"
      title="臺灣標準時間 (UTC+8)"
    >
      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
      <span className="font-bold text-emerald-900 font-sans">臺灣標準時間</span>
      <span className="font-bold text-emerald-950 font-mono tracking-tight">{taiwanTime || '--:--:--'}</span>
      <span className="text-[10px] text-emerald-800 bg-emerald-100/80 border border-emerald-400 px-1.5 py-0.5 rounded-md font-sans font-bold">
        UTC+8
      </span>
    </div>
  );

  return (
    <div
      ref={menuBarRef}
      className="w-full bg-white border-b border-slate-200 select-none text-slate-800 text-xs shrink-0 z-40 sticky top-0 shadow-2xs"
    >

      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100 bg-[#FAFAFA]">

        <div className="flex items-center gap-3">
          <div
            onClick={currentUser ? onBackToClassSelection : undefined}
            className={`flex items-center gap-2 ${currentUser ? 'cursor-pointer group' : ''}`}
            title={currentUser ? "點擊返回班級選擇頁面" : undefined}
          >
            <AppIcon className="w-6 h-6" roundedClass="rounded-md" />
            <span className={`font-bold text-slate-900 tracking-tight text-sm ${currentUser ? 'group-hover:text-blue-600 transition-colors' : ''}`}>
              {SYSTEM_VERSION.appName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {renderTimeBadge()}

          {currentUser && (
            <div className="flex items-center gap-2 text-xs">
              <div className="flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 rounded-lg shadow-2xs text-slate-700">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                <span className="font-medium text-slate-500">登入者：</span>
                <span className="font-bold text-slate-900">{currentUser.name}</span>
              </div>

              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-2.5 py-1 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  title="登出系統"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-500" />
                  <span>登出</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between px-2 py-0.5 bg-white border-b border-slate-100">
        <div className="flex items-center">

        <div className="relative">
          <button
            onClick={() => toggleMenu('file')}
            className={`px-3 py-1 rounded hover:bg-slate-100 font-medium transition-colors ${
              openMenu === 'file' ? 'bg-slate-100 text-blue-600' : 'text-slate-700'
            }`}
          >
            檔案
          </button>

          {openMenu === 'file' && (
            <div className="absolute top-full left-0 mt-0.5 w-56 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50 text-xs">
              <button
                onClick={() => {
                  closeMenu();
                  onNewClass();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between"
              >
                <span>新建班級</span>
                <span className="text-[10px] text-slate-400">Ctrl+N</span>
              </button>
              {onBackToClassSelection && (
                <button
                  onClick={() => {
                    closeMenu();
                    onBackToClassSelection();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between text-blue-600"
                >
                  <span>返回班級選擇頁面</span>
                </button>
              )}
              {hasClass && (
                <>
                  <button
                    onClick={() => {
                      closeMenu();
                      onSaveManual();
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between"
                  >
                    <span>儲存目前排位</span>
                    <span className="text-[10px] text-slate-400">Ctrl+S</span>
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    onClick={() => {
                      closeMenu();
                      onOpenExport();
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between text-blue-700 font-semibold"
                  >
                    <span>下載座位表</span>
                    <span className="text-[10px] text-blue-500">Ctrl+P</span>
                  </button>
                </>
              )}

              <div className="my-1 border-t border-slate-100" />
              {onDownloadBackupZip && (
                <button
                  onClick={() => {
                    closeMenu();
                    onDownloadBackupZip();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between text-indigo-700 font-semibold"
                >
                  <span className="flex items-center gap-1.5">
                    <FileArchive className="w-3.5 h-3.5 text-indigo-600" />
                    <span>備份全部資料 (.zip)</span>
                  </span>
                  <span className="text-[10px] text-indigo-500">Ctrl+B</span>
                </button>
              )}
              {onOpenRestoreModal && (
                <button
                  onClick={() => {
                    closeMenu();
                    onOpenRestoreModal();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between text-slate-700"
                >
                  <span className="flex items-center gap-1.5">
                    <UploadCloud className="w-3.5 h-3.5 text-slate-500" />
                    <span>還原備份資料 (.zip / .json)</span>
                  </span>
                </button>
              )}
              {onSafeExit && (
                <button
                  onClick={() => {
                    closeMenu();
                    onSafeExit();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-rose-50 flex items-center justify-between text-rose-700 font-medium"
                >
                  <span className="flex items-center gap-1.5">
                    <LogOut className="w-3.5 h-3.5 text-rose-500" />
                    <span>下載備份並安全離開</span>
                  </span>
                </button>
              )}

              <div className="my-1 border-t border-slate-100" />
              <button
                onClick={() => {
                  closeMenu();
                  if (!document.fullscreenElement) {
                    document.documentElement.requestFullscreen().catch(() => {});
                  } else if (document.exitFullscreen) {
                    document.exitFullscreen().catch(() => {});
                  }
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between text-xs"
              >
                <span>切換全螢幕模式</span>
                <span className="text-[10px] text-slate-400 font-mono">F11</span>
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => toggleMenu('edit')}
            className={`px-3 py-1 rounded hover:bg-slate-100 font-medium transition-colors ${
              openMenu === 'edit' ? 'bg-slate-100 text-blue-600' : 'text-slate-700'
            }`}
          >
            編輯
          </button>

          {openMenu === 'edit' && (
            <div className="absolute top-full left-0 mt-0.5 w-56 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50 text-xs">
              <button
                disabled={!canUndo || !hasClass}
                onClick={() => {
                  closeMenu();
                  onUndo();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>復原排位</span>
                <span className="text-[10px] text-slate-400">Ctrl+Z</span>
              </button>
              <button
                disabled={!canRedo || !hasClass}
                onClick={() => {
                  closeMenu();
                  onRedo();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>重做排位</span>
                <span className="text-[10px] text-slate-400">Ctrl+Y</span>
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onClearSeats();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-rose-50 text-rose-600 disabled:opacity-40 flex items-center justify-between font-medium"
              >
                <span className="flex items-center gap-1.5">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>清空目前排位</span>
                </span>
                <span className="text-[10px] text-rose-400">清空已排學生</span>
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => toggleMenu('view')}
            className={`px-3 py-1 rounded hover:bg-slate-100 font-medium transition-colors ${
              openMenu === 'view' ? 'bg-slate-100 text-blue-600' : 'text-slate-700'
            }`}
          >
            檢視
          </button>

          {openMenu === 'view' && (
            <div className="absolute top-full left-0 mt-0.5 w-60 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50 text-xs">
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onToggleViewPerspective();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>切換講台方向</span>
                <span className="text-blue-600 font-semibold">
                  {viewPerspective === 'student' ? '講台在上 (學生視角)' : '講台在下 (導師視角)'}
                </span>
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onZoomIn();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>放大畫布</span>
                <span className="text-[10px] text-slate-400">+</span>
              </button>
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onZoomOut();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>縮小畫布</span>
                <span className="text-[10px] text-slate-400">-</span>
              </button>
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onZoomReset();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>重設比例 (100%)</span>
                <span className="font-mono text-[10px] text-slate-400">
                  {Math.round(zoom * 100)}%
                </span>
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                onClick={() => {
                  closeMenu();
                  onToggleGenderColors();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between"
              >
                <span>顯示性別顏色</span>
                {showGenderColors && <Check className="w-3.5 h-3.5 text-blue-600" />}
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => toggleMenu('class')}
            className={`px-3 py-1 rounded hover:bg-slate-100 font-medium transition-colors ${
              openMenu === 'class' ? 'bg-slate-100 text-blue-600' : 'text-slate-700'
            }`}
          >
            班級管理
          </button>

          {openMenu === 'class' && (
            <div className="absolute top-full left-0 mt-0.5 w-64 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50 text-xs">
              <button
                onClick={() => {
                  closeMenu();
                  onNewClass();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center justify-between text-blue-600 font-semibold"
              >
                <span className="flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  <span>建立新班級設定檔</span>
                </span>
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onOpenStudentList();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>班級學生名單維護</span>
                <Users className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onOpenClassSettings();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>班級基本設定</span>
                <Sliders className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onOpenCadres();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between"
              >
                <span>幹部職稱與名單指派</span>
                <Award className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  onOpenTimeMachine();
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-between text-indigo-700 font-semibold"
              >
                <span>歷史排位版本紀錄</span>
                <History className="w-3.5 h-3.5 text-indigo-600" />
              </button>
              <div className="my-1 border-t border-slate-100" />

              <button
                disabled={!hasClass || !isOwnerOrAdmin}
                onClick={() => {
                  closeMenu();
                  onOpenCoManagers?.();
                }}
                className={`w-full text-left px-3 py-1.5 flex items-center justify-between font-semibold transition-colors ${
                  !hasClass || !isOwnerOrAdmin
                    ? 'opacity-40 cursor-not-allowed text-slate-400'
                    : 'hover:bg-indigo-50 text-indigo-700'
                }`}
                title={
                  !isOwnerOrAdmin
                    ? '僅班級主要所有人與系統管理員可指定共同管理人員'
                    : undefined
                }
              >
                <span className="flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-indigo-600" />
                  <span>指定班級共同管理人員</span>
                </span>
                <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded font-mono font-bold">
                  {currentClass?.coManagerIds?.length || 0} 位
                </span>
              </button>
              {onOpenTransferOwnership && (
                <>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    disabled={!hasClass || !isOwnerOrAdmin}
                    onClick={() => {
                      closeMenu();
                      onOpenTransferOwnership();
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-amber-50 disabled:opacity-40 flex items-center justify-between text-amber-800 font-semibold"
                    title={
                      !isOwnerOrAdmin
                        ? '僅班級主要所有人與系統管理員可移轉班級管理權'
                        : undefined
                    }
                  >
                    <span className="flex items-center gap-1.5">
                      <ArrowLeftRight className="w-3.5 h-3.5 text-amber-600" />
                      <span>移轉班級管理權限給他人</span>
                    </span>
                    <span className="text-[10px] text-amber-600 font-mono">驗證</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => toggleMenu('activity')}
            className={`px-3 py-1 rounded hover:bg-slate-100 font-medium transition-colors ${
              openMenu === 'activity' ? 'bg-slate-100 text-blue-600 font-semibold' : 'text-slate-700'
            }`}
          >
            活動
          </button>

          {openMenu === 'activity' && (
            <div className="absolute top-full left-0 mt-0.5 w-64 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-50 text-xs">
              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  if (onOpenLottery) onOpenLottery('draw_seat');
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 disabled:opacity-40 flex items-center justify-between text-slate-800 font-semibold transition-colors border-b border-slate-100 cursor-pointer"
              >
                <span>抽座位互動系統</span>
                <span className="text-[11px] text-blue-600 font-medium">隨機抽號</span>
              </button>

              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  if (onOpenLottery) onOpenLottery('pick_seat');
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 disabled:opacity-40 flex items-center justify-between text-slate-800 font-semibold transition-colors border-b border-slate-100 cursor-pointer"
              >
                <span>抽學生自由選位</span>
                <span className="text-[11px] text-emerald-600 font-medium">抽人選位</span>
              </button>

              <button
                disabled={!hasClass}
                onClick={() => {
                  closeMenu();
                  if (onOpenLottery) onOpenLottery('auto_random');
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 disabled:opacity-40 flex items-center justify-between text-slate-800 font-semibold transition-colors cursor-pointer"
              >
                <span>系統隨機分配</span>
                <span className="text-[11px] text-indigo-600 font-medium">自動亂數</span>
              </button>
            </div>
          )}
        </div>

        {currentUser && (
          <div className="relative">
            <button
              onClick={() => toggleMenu('account')}
              className={`px-3 py-1 rounded hover:bg-slate-100 font-medium transition-colors ${
                openMenu === 'account' ? 'bg-slate-100 text-blue-600 font-semibold' : 'text-slate-700'
              }`}
            >
              帳戶管理
            </button>

            {openMenu === 'account' && (
              <div className="absolute top-full left-0 mt-0.5 w-56 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-50 text-xs">
                <div className="px-3.5 py-2 border-b border-slate-100 bg-slate-50/70">
                  <div className="text-[10px] text-slate-400 font-medium">當前登入帳號</div>
                  <div className="font-mono font-bold text-slate-800 text-xs truncate">
                    {currentUser.username}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {currentUser.role === 'admin'
                      ? '系統管理員'
                      : currentUser.role === 'teacher'
                      ? '教師'
                      : '一般使用者'}
                  </div>
                </div>

                {onOpenEditProfile && (
                  <button
                    onClick={() => {
                      closeMenu();
                      onOpenEditProfile();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center justify-between text-slate-700 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-500" />
                      <span>修改使用者名稱</span>
                    </span>
                  </button>
                )}

                {onOpenChangePassword && (
                  <button
                    onClick={() => {
                      closeMenu();
                      onOpenChangePassword();
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center justify-between text-slate-700 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                      <span>修改密碼</span>
                    </span>
                  </button>
                )}

                {currentUser.role === 'admin' && (
                  <>
                    <div className="my-1 border-t border-slate-100" />
                    {onOpenUserManagement && (
                      <button
                        onClick={() => {
                          closeMenu();
                          onOpenUserManagement();
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-indigo-50/80 flex items-center justify-between text-indigo-700 font-bold transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-indigo-600" />
                          <span>使用者管理</span>
                        </span>
                      </button>
                    )}
                    {onOpenAuditLogs && (
                      <button
                        onClick={() => {
                          closeMenu();
                          onOpenAuditLogs();
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-indigo-50/80 flex items-center justify-between text-indigo-700 font-bold transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-indigo-600" />
                          <span>系統操作紀錄</span>
                        </span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <div className="relative">
          <button
            onClick={() => toggleMenu('help')}
            className={`px-3 py-1 rounded hover:bg-slate-100 font-medium transition-colors ${
              openMenu === 'help' ? 'bg-slate-100 text-blue-600 font-semibold' : 'text-slate-700'
            }`}
          >
            說明
          </button>

          {openMenu === 'help' && (
            <div className="absolute top-full left-0 mt-0.5 w-52 bg-white border border-slate-200 rounded-xl shadow-xl py-1 z-50 text-xs">
              {onOpenUserManual && (
                <button
                  onClick={() => {
                    closeMenu();
                    onOpenUserManual();
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-blue-50/70 flex items-center justify-between text-slate-800 font-semibold transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                    <span>系統使用手冊</span>
                  </span>
                  <span className="text-[10px] text-blue-600 font-mono font-medium">Wiki</span>
                </button>
              )}
              <button
                onClick={() => {
                  closeMenu();
                  onOpenAbout();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 flex items-center justify-between text-slate-700 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Info className="w-3.5 h-3.5 text-slate-400" />
                  <span>關於本系統</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {hasClass && (
        <div className="flex items-center gap-1.5 mr-2">
          <button
            onClick={onOpenTimeMachine}
            className="px-3 py-1 bg-white hover:bg-blue-50/50 text-slate-800 hover:text-blue-700 font-semibold border border-slate-200 hover:border-blue-300 rounded-md flex items-center gap-1.5 text-xs transition-all shadow-2xs hover:shadow-xs cursor-pointer"
            title="儲存並歸檔目前排位歷史"
          >
            <Save className="w-3.5 h-3.5 text-blue-600" />
            <span>儲存排位</span>
          </button>

          <button
            onClick={onOpenExport}
            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md flex items-center gap-1.5 text-xs shadow-2xs transition-colors cursor-pointer"
            title="匯出並列印 A4 直式座位表"
          >
            <Download className="w-3.5 h-3.5" />
            <span>下載座位表</span>
          </button>
        </div>
      )}
    </div>
  </div>
);
};
