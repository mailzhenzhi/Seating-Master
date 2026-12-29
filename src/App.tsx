import React, { useState, useEffect } from 'react';
import { TopMenuBar } from './components/TopMenuBar';
import { SeatingGrid } from './components/SeatingGrid';
import { ClassSelectionView } from './components/ClassSelectionView';
import { StudentListModal } from './components/StudentListModal';
import { CadreManagerModal } from './components/CadreManagerModal';
import { ClassSettingsModal } from './components/ClassSettingsModal';
import { TimeMachineDrawer } from './components/TimeMachineDrawer';
import { ExportModal } from './components/ExportModal';
import { AboutModal } from './components/AboutModal';
import { StartupGatewayModal } from './components/StartupGatewayModal';
import { UserManualModal } from './components/UserManualModal';
import { ClassicDialog } from './components/ClassicDialog';
import { SeatingLotteryModal } from './components/lottery/SeatingLotteryModal';
import { downloadBackupZip } from './services/backupZip';
import { fetchTaiwanStandardTime } from './services/taiwanTime';
import { UserAccount } from './types/user';
import {
  getActiveSession,
  clearActiveSession,
  initAndGetUsers,
} from './services/userService';
import { recordAuditLog } from './services/auditLogService';
import { LoginView } from './components/auth/LoginView';
import { EditProfileModal } from './components/auth/EditProfileModal';
import { ForceChangePasswordModal } from './components/auth/ForceChangePasswordModal';
import { ChangePasswordModal } from './components/auth/ChangePasswordModal';
import { UserManagementModal } from './components/auth/UserManagementModal';
import { SystemAuditLogModal } from './components/auth/SystemAuditLogModal';
import { ClassOwnershipTransferModal } from './components/ClassOwnershipTransferModal';
import { ClassCoManagersModal } from './components/ClassCoManagersModal';
import {
  ClassData,
  SeatCell,
  LotteryActivityType,
  AppConfig,
  LicenseRecord,
  SeatingHistorySnapshot,
  SeatingHistoryRecord,
} from './types/seating';
import {
  DEFAULT_CONFIG,
  loadAllClasses,
  saveClass,
  saveAllClasses,
  deleteClass,
  loadAppConfig,
  saveAppConfig,
  loadClassHistory,
  saveHistoryRecord,
  saveClassDraft,
  loadClassDraft,
  clearClassDraft,
  mergeClassesById,
  mergeHistoryFromDisk,
  collectAllHistory,
} from './services/storage';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function App() {

  const [viewMode, setViewMode] = useState<'class_select' | 'workspace'>('class_select');

  const [classes, setClasses] = useState<ClassData[]>([]);
  const [currentClassId, setCurrentClassId] = useState<string>('');
  const [config, setConfig] = useState<AppConfig>(loadAppConfig());
  const [license, setLicense] = useState<LicenseRecord | null>(null);

  const [viewPerspective, setViewPerspective] = useState<'teacher' | 'student'>('teacher');
  const [zoom, setZoom] = useState<number>(1.0);
  const [showGenderColors, setShowGenderColors] = useState<boolean>(true);

  const [historySnapshots, setHistorySnapshots] = useState<SeatingHistorySnapshot[]>([]);
  const [undoStack, setUndoStack] = useState<SeatCell[][][]>([]);
  const [redoStack, setRedoStack] = useState<SeatCell[][][]>([]);
  const [alertNotification, setAlertNotification] = useState<{ type: 'info' | 'warn' | 'success'; text: string } | null>(null);

  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [isCadresModalOpen, setIsCadresModalOpen] = useState(false);
  const [isClassSettingsModalOpen, setIsClassSettingsModalOpen] = useState(false);
  const [isTimeMachineOpen, setIsTimeMachineOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [isUserManualOpen, setIsUserManualOpen] = useState(false);
  const [isStartupGatewayOpen, setIsStartupGatewayOpen] = useState(false);
  const [showClearSeatsConfirm, setShowClearSeatsConfirm] = useState(false);
  const [isLotteryModalOpen, setIsLotteryModalOpen] = useState(false);
  const [lotteryActivityType, setLotteryActivityType] = useState<LotteryActivityType>('draw_seat');
  const [isCoManagersModalOpen, setIsCoManagersModalOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    const session = getActiveSession();
    return session ? session.user : null;
  });
  const [isUserManagementOpen, setIsUserManagementOpen] = useState(false);
  const [isAuditLogOpen, setIsAuditLogOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [transferringClass, setTransferringClass] = useState<ClassData | null>(null);

  useEffect(() => {
    async function initializeSystem() {
      await initAndGetUsers();

      const localClasses = loadAllClasses();
      let mergedClasses = localClasses;
      let loadedConfig = loadAppConfig();

      if (window.electronAPI) {
        try {
          const localDisk = await window.electronAPI.loadLocalData();
          if (localDisk && localDisk.success) {
            if (localDisk.config && typeof localDisk.config === 'object') {
              loadedConfig = { ...DEFAULT_CONFIG, ...loadedConfig, ...localDisk.config };
              saveAppConfig(loadedConfig, true);
            }
            if (localDisk.history) {
              mergeHistoryFromDisk(localDisk.history);
            }
            const diskClasses = Array.isArray(localDisk.classes) ? localDisk.classes : [];
            mergedClasses = mergeClassesById(localClasses, diskClasses);
            if (mergedClasses.length > 0) {
              saveAllClasses(mergedClasses, true);
              window.electronAPI.saveLocalData({
                classes: mergedClasses,
                config: loadedConfig,
                history: collectAllHistory(),
              });
            }
          }
        } catch (err) {
          console.warn('讀取本機資料夾失敗，保留目前快取資料:', err);
        }
      }

      setClasses(mergedClasses);
      setConfig(loadedConfig);
      setViewPerspective(loadedConfig.defaultView || 'teacher');
      setShowGenderColors(loadedConfig.showGenderColors !== false);
    }

    initializeSystem();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (viewMode === 'workspace' && currentClassId) {
          setIsTimeMachineOpen(true);
        }
      } else if (e.key === 'F11') {
        e.preventDefault();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, currentClassId, classes]);

  const handleSelectClass = (classId: string) => {
    const targetClass = classes.find((c) => c.id === classId);
    if (targetClass) {
      const draftSeats = loadClassDraft(classId);
      if (
        draftSeats &&
        Array.isArray(draftSeats) &&
        draftSeats.length === targetClass.rows &&
        draftSeats.every((row) => Array.isArray(row) && row.length === targetClass.cols)
      ) {
        setClasses((prev) =>
          prev.map((c) => (c.id === classId ? { ...c, seats: draftSeats } : c))
        );
      }
    }
    setCurrentClassId(classId);
    setHistorySnapshots(loadClassHistory(classId));
    setUndoStack([]);
    setRedoStack([]);
    setViewMode('workspace');
  };

  const handleCreateNewClass = (name: string, academicYear: string, grade: string) => {
    const newCls: ClassData = {
      id: `class_${Date.now()}`,
      ownerId: currentUser?.id,
      name: name || '新班級',
      academicYear: academicYear || '115學年度第1學期',
      grade: grade || '一年級',
      rows: 5,
      cols: 6,
      seats: [],
      students: [],
      cadres: [
        { id: `cad_${Date.now()}_1`, title: '班長', studentId: null },
        { id: `cad_${Date.now()}_2`, title: '副班長', studentId: null },
        { id: `cad_${Date.now()}_3`, title: '風紀股長', studentId: null },
        { id: `cad_${Date.now()}_4`, title: '學藝股長', studentId: null },
        { id: `cad_${Date.now()}_5`, title: '衛生股長', studentId: null },
        { id: `cad_${Date.now()}_6`, title: '體育股長', studentId: null },
      ],
      avoidanceRules: [],
      rowPreferences: [],
      excludedRowsByStudent: {},
      preAssignmentPresets: [],
      updatedAt: new Date().toISOString(),
    };

    const newSeats: SeatCell[][] = [];
    for (let r = 0; r < 5; r++) {
      const rowCells: SeatCell[] = [];
      for (let c = 0; c < 6; c++) {
        rowCells.push({
          id: `seat_${r}_${c}`,
          row: r,
          col: c,
          isAisle: false,
          isEmpty: false,
          studentId: null,
          locked: false,
        });
      }
      newSeats.push(rowCells);
    }
    newCls.seats = newSeats;

    saveClass(newCls);

    recordAuditLog({
      category: 'class',
      action: '建立班級',
      details: `建立班級「${newCls.name}」（${newCls.academicYear} ${newCls.grade}）`,
      user: currentUser,
    });

    const updated = [...classes, newCls];
    setClasses(updated);
    setCurrentClassId(newCls.id);
    setViewMode('workspace');
  };

  const handleDeleteClass = async (classId: string) => {
    const targetClass = classes.find((c) => c.id === classId);
    let folderName: string | undefined;
    if (targetClass) {
      let year = String(targetClass.academicYear || '114-1').trim().replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_');
      const match = year.match(/(\d+)學年度第(\d+)學期/);
      if (match) year = `${match[1]}-${match[2]}`;
      const grade = String(targetClass.grade || '一年級').trim().replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_');
      const name = String(targetClass.name || '一年一班').trim().replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_');
      folderName = `${year}_${grade}_${name}`;
    }

    await deleteClass(classId, folderName);
    const updated = classes.filter((c) => c.id !== classId);
    setClasses(updated);
    if (currentClassId === classId) {
      setCurrentClassId(updated.length > 0 ? updated[0].id : '');
      setViewMode('class_select');
    }

    recordAuditLog({
      category: 'class',
      action: '刪除班級',
      details: `刪除班級「${targetClass?.name || classId}」及其資料庫檔案`,
      user: currentUser,
    });

    setAlertNotification({ type: 'info', text: '班級及其資料夾已自硬碟徹底刪除。' });
    setTimeout(() => setAlertNotification(null), 3000);
  };

  const handleRestoreSuccess = (
    restoredClasses: ClassData[],
    restoredLicense?: LicenseRecord | null
  ) => {
    const ownedRestoredClasses = restoredClasses.map((c) => ({
      ...c,
      ownerId:
        currentUser?.role === 'admin' && c.ownerId
          ? c.ownerId
          : currentUser?.id || c.ownerId,
    }));

    for (const c of ownedRestoredClasses) {
      clearClassDraft(c.id);
    }

    const merged = mergeClassesById(classes, ownedRestoredClasses);

    setClasses(merged);
    saveAllClasses(merged);

    const latestConfig = loadAppConfig();
    setConfig(latestConfig);
    setViewPerspective(latestConfig.defaultView || 'teacher');
    setShowGenderColors(latestConfig.showGenderColors !== false);

    if (restoredLicense) {
      setLicense(restoredLicense);
    }
    if (ownedRestoredClasses.length > 0) {
      setCurrentClassId(ownedRestoredClasses[0].id);
      setHistorySnapshots(loadClassHistory(ownedRestoredClasses[0].id));
      setViewMode('class_select');
    }

    recordAuditLog({
      category: 'data',
      action: '還原系統備份',
      details: `成功還原備份資料，包含 ${ownedRestoredClasses.length} 間班級`,
      user: currentUser,
    });

    setAlertNotification({
      type: 'success',
      text: `備份資料還原成功！已將 ${ownedRestoredClasses.length} 間班級歸屬於您的帳號名下！`,
    });
    setTimeout(() => setAlertNotification(null), 5000);
  };

  const handleDownloadBackup = async () => {
    try {
      const filename = await downloadBackupZip();
      recordAuditLog({
        category: 'data',
        action: '下載系統備份',
        details: `匯出全系統備份與操作紀錄 ZIP 檔「${filename}」`,
        user: currentUser,
      });
      setAlertNotification({
        type: 'success',
        text: `已成功打包下載最新備份檔「${filename}」（包含所有班級名單與座位排位設定）！`,
      });
      setTimeout(() => setAlertNotification(null), 5000);
    } catch (err: any) {
      setAlertNotification({
        type: 'warn',
        text: `打包下載失敗: ${err.message || '未知錯誤'}`,
      });
      setTimeout(() => setAlertNotification(null), 4000);
    }
  };

  const handleSafeExit = async () => {
    await handleDownloadBackup();
    setAlertNotification({
      type: 'success',
      text: '已為您下載最新備份 ZIP 壓縮檔案！資料已安全保存。',
    });
    setTimeout(() => setAlertNotification(null), 5000);
  };

  const visibleClasses = React.useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return classes;
    return classes.filter(
      (c) =>
        !c.ownerId ||
        c.ownerId === currentUser.id ||
        (Array.isArray(c.coManagerIds) && c.coManagerIds.includes(currentUser.id))
    );
  }, [classes, currentUser]);

  const currentClass =
    visibleClasses.find((c) => c.id === currentClassId) ||
    (visibleClasses.length > 0 ? visibleClasses[0] : null);

  const handleLogout = () => {
    if (currentUser) {
      recordAuditLog({
        category: 'auth',
        action: '登出系統',
        details: `使用者 ${currentUser.name} (${currentUser.username}) 已登出系統`,
        user: currentUser,
      });
    }
    clearActiveSession();
    setCurrentUser(null);
    setCurrentClassId('');
    setViewMode('class_select');
  };

  const handleTransferClassSuccess = (transferredClass: ClassData, newOwnerName: string) => {
    saveClass(transferredClass);
    setClasses((prev) => prev.map((c) => (c.id === transferredClass.id ? transferredClass : c)));
    recordAuditLog({
      category: 'class',
      action: '移轉班級管理權',
      details: `將班級「${transferredClass.name}」管理權移轉給「${newOwnerName}」`,
      user: currentUser,
    });
    setAlertNotification({
      type: 'success',
      text: `已成功將【${transferredClass.name}】之管理權移轉給「${newOwnerName}」！`,
    });
    setTimeout(() => setAlertNotification(null), 5000);
    setTransferringClass(null);

    if (currentClassId === transferredClass.id && currentUser?.role !== 'admin') {
      setViewMode('class_select');
    }
  };

  const handleSaveToDisk = (updatedClass: ClassData) => {
    saveClass(updatedClass);
  };

  const handleBackToClassSelection = () => {
    setViewMode('class_select');
  };

  const handleUpdateSeats = (newSeats: SeatCell[][]) => {
    if (!currentClass) return;
    setUndoStack((prev) => [...prev.slice(-30), currentClass.seats]);
    setRedoStack([]);

    const updated = {
      ...currentClass,
      seats: newSeats,
      updatedAt: new Date().toISOString(),
    };
    setClasses((prev) => prev.map((c) => (c.id === currentClass.id ? updated : c)));
    handleSaveToDisk(updated);
    saveClassDraft(currentClass.id, newSeats);
  };

  const handleResetSeatsToBlank = () => {
    if (!currentClass) return;
    const blankSeats = currentClass.seats.map((row) =>
      row.map((cell) => ({
        ...cell,
        studentId: cell.locked ? cell.studentId : null,
      }))
    );
    const updated = {
      ...currentClass,
      seats: blankSeats,
      updatedAt: new Date().toISOString(),
    };
    setClasses((prev) => prev.map((c) => (c.id === currentClass.id ? updated : c)));
    handleSaveToDisk(updated);
    clearClassDraft(currentClass.id);
  };

  const handleUndo = () => {
    if (!currentClass || undoStack.length === 0) return;
    const previousSeats = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, currentClass.seats]);

    const updated = {
      ...currentClass,
      seats: previousSeats,
    };
    setClasses((prev) => prev.map((c) => (c.id === currentClass.id ? updated : c)));
    handleSaveToDisk(updated);
    saveClassDraft(currentClass.id, previousSeats);
  };

  const handleRedo = () => {
    if (!currentClass || redoStack.length === 0) return;
    const nextSeats = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, currentClass.seats]);

    const updated = {
      ...currentClass,
      seats: nextSeats,
    };
    setClasses((prev) => prev.map((c) => (c.id === currentClass.id ? updated : c)));
    handleSaveToDisk(updated);
    saveClassDraft(currentClass.id, nextSeats);
  };

  const handleClearSeats = () => {
    if (!currentClass) return;
    setShowClearSeatsConfirm(true);
  };

  const confirmClearSeats = () => {
    if (!currentClass) return;
    const newSeats = currentClass.seats.map((row) =>
      row.map((cell) => ({
        ...cell,
        studentId: null,
      }))
    );
    handleUpdateSeats(newSeats);
    recordAuditLog({
      category: 'seating',
      action: '清空座位排位',
      details: `清空班級「${currentClass.name}」的所有已分配學生座位`,
      user: currentUser,
    });
    setShowClearSeatsConfirm(false);
    setAlertNotification({
      type: 'info',
      text: `已清空【${currentClass.name}】目前排位！所有已排學生已放回待分配名單。`,
    });
    setTimeout(() => setAlertNotification(null), 3500);
  };

  const handleUnseatStudent = (studentId: string) => {
    if (!currentClass) return;
    const newSeats = currentClass.seats.map((row) =>
      row.map((cell) =>
        cell.studentId === studentId && !cell.locked ? { ...cell, studentId: null } : cell
      )
    );
    handleUpdateSeats(newSeats);
  };

  const handleApplyLotterySeating = async (newSeats: SeatCell[][], historyTitle: string) => {
    if (!currentClass) return;

    setUndoStack((prev) => [...prev, JSON.parse(JSON.stringify(currentClass.seats))]);
    setRedoStack([]);

    const updatedClass: ClassData = {
      ...currentClass,
      seats: newSeats,
      updatedAt: new Date().toISOString(),
    };

    let tstTime: Date;
    try {
      tstTime = await fetchTaiwanStandardTime();
    } catch {
      tstTime = new Date();
    }

    const newRecord: SeatingHistoryRecord = {
      id: `history_${Date.now()}`,
      classId: updatedClass.id,
      title: historyTitle,
      description: '課堂抽座位互動遊戲自動歸檔產生',
      createdAt: tstTime.toISOString(),
      classSnapshot: JSON.parse(JSON.stringify(updatedClass)),
    };

    saveHistoryRecord(newRecord);
    saveClass(updatedClass);
    saveClassDraft(updatedClass.id, newSeats);

    recordAuditLog({
      category: 'seating',
      action: '抽座位遊戲結算',
      details: `完成課堂抽座位遊戲並套用新排位「${historyTitle}」`,
      user: currentUser,
    });

    setClasses((prev) => prev.map((c) => (c.id === updatedClass.id ? updatedClass : c)));
    setHistorySnapshots(loadClassHistory(updatedClass.id));

    setAlertNotification({
      type: 'success',
      text: `🎉 課堂抽座位互動遊戲完成！新排位已套用至座位表，並已自動建立歷史排位【${historyTitle}】！`,
    });
    setTimeout(() => setAlertNotification(null), 5000);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (currentClass) {
          saveClass(currentClass);
          setAlertNotification({ type: 'success', text: '座位排位已成功儲存！' });
          setTimeout(() => setAlertNotification(null), 3000);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (currentClass) setIsExportModalOpen(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleDownloadBackup();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentClass, undoStack, redoStack, classes, license]);

  return (
    <div className="w-screen h-screen flex flex-col bg-slate-50 text-slate-800 overflow-hidden font-sans select-none">

      <TopMenuBar
        currentClass={currentClass}
        allClasses={visibleClasses}
        license={license}
        currentUser={currentUser}
        viewPerspective={viewPerspective}
        zoom={zoom}
        showGenderColors={showGenderColors}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        isClassSelectView={viewMode === 'class_select' || !currentClass}
        onSelectClass={handleSelectClass}
        onNewClass={handleBackToClassSelection}
        onSaveManual={() => {
          if (currentClass) {
            saveClass(currentClass);
            setAlertNotification({ type: 'success', text: '座位排位已成功儲存！' });
            setTimeout(() => setAlertNotification(null), 3000);
          }
        }}
        onOpenExport={() => setIsExportModalOpen(true)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClearSeats={handleClearSeats}
        onToggleViewPerspective={() =>
          setViewPerspective((v) => (v === 'teacher' ? 'student' : 'teacher'))
        }
        onZoomIn={() => setZoom((z) => Number((z + 0.1).toFixed(1)))}
        onZoomOut={() => setZoom((z) => Math.max(0.3, Number((z - 0.1).toFixed(1))))}
        onZoomReset={() => setZoom(1.0)}
        onToggleGenderColors={() => setShowGenderColors(!showGenderColors)}
        onOpenStudentList={() => setIsStudentModalOpen(true)}
        onOpenCadres={() => setIsCadresModalOpen(true)}
        onOpenClassSettings={() => setIsClassSettingsModalOpen(true)}
        onOpenTimeMachine={() => setIsTimeMachineOpen(true)}
        onOpenUserManual={() => setIsUserManualOpen(true)}
        onOpenAbout={() => setIsAboutModalOpen(true)}
        onBackToClassSelection={handleBackToClassSelection}
        onDownloadBackupZip={handleDownloadBackup}
        onOpenRestoreModal={() => setIsStartupGatewayOpen(true)}
        onSafeExit={handleSafeExit}
        onOpenLottery={(type = 'draw_seat') => {
          setLotteryActivityType(type);
          setIsLotteryModalOpen(true);
        }}
        onLogout={handleLogout}
        onOpenEditProfile={() => setIsEditProfileOpen(true)}
        onOpenChangePassword={() => setIsChangePasswordOpen(true)}
        onOpenUserManagement={() => setIsUserManagementOpen(true)}
        onOpenAuditLogs={() => setIsAuditLogOpen(true)}
        onOpenTransferOwnership={() => {
          if (currentClass) setTransferringClass(currentClass);
        }}
        onOpenCoManagers={() => setIsCoManagersModalOpen(true)}
      />

      {alertNotification && (
        <div
          className={`px-4 py-2 text-xs font-medium flex items-center justify-between border-b ${
            alertNotification.type === 'warn'
              ? 'bg-amber-50 text-amber-900 border-amber-200'
              : 'bg-emerald-50 text-emerald-900 border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {alertNotification.type === 'warn' ? (
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span>{alertNotification.text}</span>
          </div>
          <button
            onClick={() => setAlertNotification(null)}
            className="text-slate-400 hover:text-slate-700 p-1 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!currentUser ? (
        <LoginView
          onLoginSuccess={(loggedUser) => {
            setCurrentUser(loggedUser);
            setViewMode('class_select');
          }}
        />
      ) : viewMode === 'class_select' || !currentClass ? (
        <ClassSelectionView
          classes={visibleClasses}
          currentUser={currentUser}
          onSelectClass={handleSelectClass}
          onCreateNewClass={handleCreateNewClass}
          onDeleteClass={handleDeleteClass}
          onDownloadBackupZip={handleDownloadBackup}
          onOpenRestoreModal={() => setIsStartupGatewayOpen(true)}
          onOpenTransferClass={(cls) => setTransferringClass(cls)}
        />
      ) : (
        <SeatingGrid
          classData={currentClass}
          viewPerspective={viewPerspective}
          zoom={zoom}
          showGenderColors={showGenderColors}
          onUpdateSeats={handleUpdateSeats}
          onUnseatStudent={handleUnseatStudent}
          onOpenStudentListModal={() => setIsStudentModalOpen(true)}
          onTogglePerspective={() => setViewPerspective((p) => (p === 'teacher' ? 'student' : 'teacher'))}
          onOpenClassSettings={() => setIsClassSettingsModalOpen(true)}
          onZoomIn={() => setZoom((z) => Number((z + 0.1).toFixed(1)))}
          onZoomOut={() => setZoom((z) => Math.max(0.3, Number((z - 0.1).toFixed(1))))}
          onZoomReset={() => setZoom(1.0)}
        />
      )}

      {currentClass && (
        <StudentListModal
          isOpen={isStudentModalOpen}
          onClose={() => setIsStudentModalOpen(false)}
          students={currentClass.students}
          onSaveStudents={(updatedStudents) => {
            const updated = { ...currentClass, students: updatedStudents };
            setClasses((prev) => prev.map((c) => (c.id === currentClass.id ? updated : c)));
            handleSaveToDisk(updated);
            recordAuditLog({
              category: 'student',
              action: '更新學生名單',
              details: `更新班級「${currentClass.name}」學生名單，共 ${updatedStudents.length} 人`,
              user: currentUser,
            });
          }}
        />
      )}

      {currentClass && (
        <CadreManagerModal
          isOpen={isCadresModalOpen}
          onClose={() => setIsCadresModalOpen(false)}
          cadres={currentClass.cadres}
          students={currentClass.students}
          onSaveCadres={(updatedCadres) => {
            const updated = { ...currentClass, cadres: updatedCadres };
            setClasses((prev) => prev.map((c) => (c.id === currentClass.id ? updated : c)));
            handleSaveToDisk(updated);
            recordAuditLog({
              category: 'student',
              action: '更新幹部指派',
              details: `更新班級「${currentClass.name}」幹部職務指派`,
              user: currentUser,
            });
          }}
        />
      )}

      {currentClass && (
        <ClassSettingsModal
          isOpen={isClassSettingsModalOpen}
          onClose={() => setIsClassSettingsModalOpen(false)}
          classData={currentClass}
          currentUserRole={currentUser?.role}
          onOpenCoManagers={() => {
            setIsClassSettingsModalOpen(false);
            setIsCoManagersModalOpen(true);
          }}
          onSaveClassSettings={(updatedClass) => {
            setClasses((prev) =>
              prev.map((c) => (c.id === updatedClass.id ? updatedClass : c))
            );
            handleSaveToDisk(updatedClass);
            recordAuditLog({
              category: 'class',
              action: '修改班級設定',
              details: `修改班級「${updatedClass.name}」的網格與資訊（${updatedClass.rows}行${updatedClass.cols}列）`,
              user: currentUser,
            });
          }}
        />
      )}

      {currentClass && currentUser && (
        <ClassCoManagersModal
          isOpen={isCoManagersModalOpen}
          onClose={() => setIsCoManagersModalOpen(false)}
          classData={currentClass}
          currentUser={currentUser}
          onSaveCoManagers={(updatedClass) => {
            setClasses((prev) =>
              prev.map((c) => (c.id === updatedClass.id ? updatedClass : c))
            );
            handleSaveToDisk(updatedClass);
            setAlertNotification({
              type: 'success',
              text: `已更新班級「${updatedClass.name}」共同管理人員設定！`,
            });
            setTimeout(() => setAlertNotification(null), 4000);
          }}
        />
      )}

      {currentClass && (
        <TimeMachineDrawer
          isOpen={isTimeMachineOpen}
          onClose={() => setIsTimeMachineOpen(false)}
          currentClass={currentClass}
          historySnapshots={historySnapshots}
          onRestoreSnapshot={(snapshot) => {
            const restored = { ...snapshot.classSnapshot };
            clearClassDraft(restored.id);
            setClasses((prev) =>
              prev.map((c) => (c.id === restored.id ? restored : c))
            );
            handleSaveToDisk(restored);
            recordAuditLog({
              category: 'seating',
              action: '復原歷史排位',
              details: `復原班級「${restored.name}」座位表至歷史版本「${snapshot.title}」`,
              user: currentUser,
            });
            setAlertNotification({
              type: 'success',
              text: `已成功復原至「${snapshot.title}」之歷史排位狀態！`,
            });
            setTimeout(() => setAlertNotification(null), 4000);
          }}
          onRefreshHistory={() => {
            setHistorySnapshots(loadClassHistory(currentClass.id));
          }}
          onResetSeatsToBlank={handleResetSeatsToBlank}
        />
      )}

      {currentClass && (
        <ExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          classData={currentClass}
          config={config}
          defaultPerspective={viewPerspective}
        />
      )}

      <AboutModal
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
      />

      <UserManualModal
        isOpen={isUserManualOpen}
        onClose={() => setIsUserManualOpen(false)}
      />

      <StartupGatewayModal
        isOpen={isStartupGatewayOpen}
        onClose={() => setIsStartupGatewayOpen(false)}
        existingClassesCount={classes.length}
        onRestoreSuccess={handleRestoreSuccess}
        onStartFresh={() => {
          setIsStartupGatewayOpen(false);
          setViewMode('class_select');
        }}
        onContinueExisting={() => {
          setIsStartupGatewayOpen(false);
          if (classes.length > 0) {
            handleSelectClass(classes[0].id);
          } else {
            setViewMode('class_select');
          }
        }}
      />

      {showClearSeatsConfirm && currentClass && (() => {
        const seatedCount = currentClass.seats.flat().filter((cell) => cell.studentId).length;
        return (
          <ClassicDialog
            isOpen={true}
            onClose={() => setShowClearSeatsConfirm(false)}
            title="清空目前排位確認"
            maxWidth="max-w-md"
            showFooter={true}
            confirmText="確定清空目前排位"
            cancelText="取消"
            onConfirm={confirmClearSeats}
          >
            <div className="space-y-3 text-xs text-slate-800 py-1">
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <div className="font-bold text-rose-950 text-sm">
                    確定要清空【{currentClass.name}】的目前排位嗎？
                  </div>
                  <p className="text-xs text-rose-800 leading-relaxed">
                    此操作將會把目前已經排在座位上的 {seatedCount > 0 ? (
                      <span className="font-bold text-rose-950 underline">{seatedCount} 位學生</span>
                    ) : '所有學生'} 全部清空，學生將全部放回待分配名單重新安排。
                  </p>
                  <div className="text-[11px] text-rose-700 bg-rose-100/70 rounded-lg p-2.5 mt-2 space-y-1 border border-rose-200/60">
                    <div className="font-semibold flex items-center gap-1 text-rose-900">
                      💡 貼心提醒：
                    </div>
                    <div>・教室的走道與座位網格設定將予以保留。</div>
                    <div>・若不小心按到清空，可點選編輯選單「復原排位」或按 <kbd className="px-1.5 py-0.5 bg-white rounded border border-rose-300 font-mono text-[10px] text-slate-800">Ctrl+Z</kbd> 隨時復原。</div>
                  </div>
                </div>
              </div>
            </div>
          </ClassicDialog>
        );
      })()}

      {currentClass && (
        <SeatingLotteryModal
          isOpen={isLotteryModalOpen}
          onClose={() => setIsLotteryModalOpen(false)}
          currentClass={currentClass}
          currentUserRole={currentUser?.role}
          onApplyNewSeating={handleApplyLotterySeating}
          viewPerspective={viewPerspective}
          onToggleViewPerspective={() =>
            setViewPerspective((p) => (p === 'teacher' ? 'student' : 'teacher'))
          }
          activityType={lotteryActivityType}
        />
      )}

      {currentUser && currentUser.mustChangePassword && (
        <ForceChangePasswordModal
          user={currentUser}
          onPasswordChanged={(updatedUser) => {
            setCurrentUser(updatedUser);
            setAlertNotification({
              type: 'success',
              text: '您的專屬高強度密碼已設定完成！歡迎使用班級座位編排系統。',
            });
            setTimeout(() => setAlertNotification(null), 4000);
          }}
        />
      )}

      {currentUser && (
        <EditProfileModal
          isOpen={isEditProfileOpen}
          onClose={() => setIsEditProfileOpen(false)}
          currentUser={currentUser}
          onSuccess={(updatedUser) => {
            setCurrentUser(updatedUser);
            setAlertNotification({
              type: 'success',
              text: `使用者名稱已成功更新為「${updatedUser.name}」！`,
            });
            setTimeout(() => setAlertNotification(null), 4000);
          }}
        />
      )}

      {currentUser && (
        <ChangePasswordModal
          isOpen={isChangePasswordOpen}
          onClose={() => setIsChangePasswordOpen(false)}
          currentUser={currentUser}
          onSuccess={(updatedUser) => {
            setCurrentUser(updatedUser);
            setAlertNotification({
              type: 'success',
              text: '登入密碼已成功更新！',
            });
            setTimeout(() => setAlertNotification(null), 4000);
          }}
        />
      )}

      {currentUser && currentUser.role === 'admin' && (
        <UserManagementModal
          isOpen={isUserManagementOpen}
          onClose={() => setIsUserManagementOpen(false)}
          currentUser={currentUser}
        />
      )}

      {currentUser && currentUser.role === 'admin' && (
        <SystemAuditLogModal
          isOpen={isAuditLogOpen}
          onClose={() => setIsAuditLogOpen(false)}
          currentUser={currentUser}
        />
      )}

      {currentUser && transferringClass && (
        <ClassOwnershipTransferModal
          isOpen={!!transferringClass}
          onClose={() => setTransferringClass(null)}
          classData={transferringClass}
          currentUser={currentUser}
          onTransferSuccess={handleTransferClassSuccess}
        />
      )}
    </div>
  );
}
