import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ClassData,
  LotteryActivityType,
  SeatCell,
  Student,
} from '../../types/seating';
import { UserRole } from '../../types/user';
import { StageSeatingGrid, LotteryStep } from './StageSeatingGrid';
import { GameErrorBoundary } from './GameErrorBoundary';
import {
  evaluateSeatForStudent,
  solveRandomSeatingAssignment,
} from '../../services/seatingConstraints';

const LuckyWheelGame = React.lazy(() =>
  import('./LuckyWheelGame').then((m) => ({ default: m.LuckyWheelGame }))
);
const BalloonPopGame = React.lazy(() =>
  import('./BalloonPopGame').then((m) => ({ default: m.BalloonPopGame }))
);
const MysteryCardGame = React.lazy(() =>
  import('./MysteryCardGame').then((m) => ({ default: m.MysteryCardGame }))
);
import { lotterySound } from '../../utils/lotteryAudio';
import { cryptoShuffle, cryptoRandomInt } from '../../utils/fairRandom';
import {
  SpecialOptionCounts,
  buildSpecialOptionPool,
  getSpecialOptionMeta,
  isSpecialOption,
} from '../../utils/lotterySpecialCards';
import confetti from 'canvas-confetti';
import lotteryBgmUrl from '../../assets/lottery-bgm.mp3';
import {
  Music,
  Volume2,
  VolumeX,
  X,
  Play,
  Shuffle,
  CheckCircle2,
  Users,
  Check,
  RotateCcw,
  Maximize2,
  Minimize2,
  GripVertical,
  AlertCircle,
  ArrowUpDown,
  ZoomIn,
  Minus,
  Plus,
  Dices,
  UserCheck,
  Disc3,
  Target,
  Layers,
  Info,
  Zap,
  FastForward,
  BookmarkCheck,
  Clock,
} from 'lucide-react';

export type GameMode = 'wheel' | 'balloon' | 'cards';

const GameLoadingFallback: React.FC<{ gameMode: GameMode }> = ({ gameMode }) => {
  const meta = {
    wheel: { name: '大轉盤', text: '正在載入轉盤元件...' },
    balloon: { name: '氣球爆破', text: '正在載入氣球抽籤畫面...' },
    cards: { name: '翻牌抽籤', text: '正在載入牌卡抽籤畫面...' },
  }[gameMode];

  return (
    <div className="flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-200">
      <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mb-3">
        <Dices className="w-6 h-6 animate-pulse" />
      </div>
      <div className="font-bold text-slate-800 text-sm">載入【{meta.name}】中</div>
      <p className="text-xs text-slate-500 mt-1">{meta.text}</p>
    </div>
  );
};

interface SeatingLotteryModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentClass: ClassData;
  currentUserRole?: UserRole;
  onApplyNewSeating: (newSeats: SeatCell[][], historyTitle: string) => Promise<void>;
  viewPerspective?: 'teacher' | 'student';
  onToggleViewPerspective?: () => void;
  activityType?: LotteryActivityType;
}

export const SeatingLotteryModal: React.FC<SeatingLotteryModalProps> = ({
  isOpen,
  onClose,
  currentClass,
  currentUserRole,
  onApplyNewSeating,
  viewPerspective = 'teacher',
  onToggleViewPerspective,
  activityType = 'draw_seat',
}) => {

  const [isMaximized, setIsMaximized] = useState(true);
  const [windowPos, setWindowPos] = useState({ x: 0, y: 0 });
  const isDraggingWindowRef = useRef(false);
  const dragStartOffsetRef = useRef({ x: 0, y: 0 });

  const [activeActivityType, setActiveActivityType] = useState<LotteryActivityType>(
    activityType || 'draw_seat'
  );

  useEffect(() => {
    if (activityType) {
      setActiveActivityType(activityType);
    }
  }, [activityType]);

  const [step, setStep] = useState<LotteryStep>('SETUP');
  const [gameMode, setGameMode] = useState<GameMode>('wheel');
  const [isMuted, setIsMuted] = useState(false);
  const [isBgmMuted, setIsBgmMuted] = useState(false);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);

  const currentClassRef = useRef<ClassData>(currentClass);
  currentClassRef.current = currentClass;

  const [lotterySeats, setLotterySeats] = useState<SeatCell[][]>(() =>
    currentClass?.seats ? JSON.parse(JSON.stringify(currentClass.seats)) : []
  );
  const [excludedSeatIds, setExcludedSeatIds] = useState<Set<string>>(() => {
    const excluded = new Set<string>();
    currentClass?.seats?.forEach((row) => {
      row.forEach((cell) => {
        if (cell.isAisle || cell.isEmpty) {
          excluded.add(cell.id);
        }
      });
    });
    return excluded;
  });
  const [seatNumberMap, setSeatNumberMap] = useState<Map<string, number>>(new Map());
  const [numberToSeatMap, setNumberToSeatMap] = useState<Map<number, string>>(new Map());
  const [revealedSeatIds, setRevealedSeatIds] = useState<Set<string>>(new Set());

  const avoidanceRules = useMemo(
    () => currentClass?.avoidanceRules || [],
    [currentClass?.avoidanceRules]
  );
  const rowPreferences = useMemo(
    () => currentClass?.rowPreferences || [],
    [currentClass?.rowPreferences]
  );
  const excludedRowsByStudent = useMemo(
    () => currentClass?.excludedRowsByStudent || {},
    [currentClass?.excludedRowsByStudent]
  );

  const canUsePreAssignments = currentUserRole === 'teacher';
  const preAssignmentPresets = useMemo(
    () =>
      canUsePreAssignments
        ? [...(currentClass?.preAssignmentPresets || [])].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )
        : [],
    [canUsePreAssignments, currentClass?.preAssignmentPresets]
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [isPresetPickerOpen, setIsPresetPickerOpen] = useState(false);

  const activePreset = useMemo(() => {
    if (!canUsePreAssignments || !selectedPresetId) return null;
    return preAssignmentPresets.find((p) => p.id === selectedPresetId) || null;
  }, [canUsePreAssignments, selectedPresetId, preAssignmentPresets]);

  useEffect(() => {
    if (!canUsePreAssignments) {
      setSelectedPresetId(null);
      setIsPresetPickerOpen(false);
    }
  }, [canUsePreAssignments, currentClass?.id]);

  useEffect(() => {
    if (!isOpen || !canUsePreAssignments) return;
    const handlePresetShortcut = (e: KeyboardEvent) => {
      if (e.key === 'F8') {
        e.preventDefault();
        setIsPresetPickerOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handlePresetShortcut);
    return () => window.removeEventListener('keydown', handlePresetShortcut);
  }, [isOpen, canUsePreAssignments]);

  const [autoRevealStyle, setAutoRevealStyle] = useState<'sequential' | 'instant'>('sequential');
  const [autoProgress, setAutoProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const autoPreAssignSnapshotRef = useRef<SeatCell[][] | null>(null);
  const autoTargetSeatsRef = useRef<SeatCell[][] | null>(null);
  const autoIntervalRef = useRef<number | null>(null);

  const [overrideSeatConfirm, setOverrideSeatConfirm] = useState<{
    seatId: string;
    rowIndex: number;
    student: Student;
  } | null>(null);

  const [specialOptionCounts, setSpecialOptionCounts] = useState<SpecialOptionCounts>({
    friend: 1,
    teacher: 1,
    again: 1,
  });
  const [remainingSpecialCards, setRemainingSpecialCards] = useState<number[]>([]);
  const [activeSpecialBadge, setActiveSpecialBadge] = useState<string | null>(null);
  const [drawRound, setDrawRound] = useState<number>(0);

  const [currentDrawnStudent, setCurrentDrawnStudent] = useState<Student | null>(null);
  const [pickingStudent, setPickingStudent] = useState<Student | null>(null);
  const [currentTargetNumber, setCurrentTargetNumber] = useState<number>(1);
  const [isStudentSpotlight, setIsStudentSpotlight] = useState(false);
  const [currentDrawnSeatId, setCurrentDrawnSeatId] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);

  const [confirmModalType, setConfirmModalType] = useState<'earlySave' | 'reset' | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  const [stageScale, setStageScale] = useState<number>(1.0);

  const spotlightTimerRef = useRef<number | null>(null);
  const flipIntervalRef = useRef<number | null>(null);
  const lastFinishedTimeRef = useRef<number>(0);

  const initLotteryWorkspace = useCallback(() => {
    const latestClass = currentClassRef.current;
    if (!latestClass) return;

    lotterySound.stopTensionBgm();
    if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current);
    if (flipIntervalRef.current) clearInterval(flipIntervalRef.current);
    if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);

    const clonedSeats: SeatCell[][] = JSON.parse(JSON.stringify(latestClass.seats));
    const excluded = new Set<string>();

    clonedSeats.forEach((row) => {
      row.forEach((cell) => {
        if (cell.isAisle || cell.isEmpty) {
          excluded.add(cell.id);
        }
      });
    });

    setLotterySeats(clonedSeats);
    setExcludedSeatIds(excluded);
    setSeatNumberMap(new Map());
    setNumberToSeatMap(new Map());
    setRevealedSeatIds(new Set());
    setOverrideSeatConfirm(null);
    setAutoProgress({ current: 0, total: 0 });
    autoPreAssignSnapshotRef.current = null;
    autoTargetSeatsRef.current = null;
    setSpecialOptionCounts({
      friend: 1,
      teacher: 1,
      again: 1,
    });
    setRemainingSpecialCards([]);
    setActiveSpecialBadge(null);
    setDrawRound(0);
    setCurrentDrawnStudent(null);
    setPickingStudent(null);
    setIsStudentSpotlight(false);
    setCurrentDrawnSeatId(null);
    setConfirmModalType(null);
    setWarningMessage(null);
    setStageScale(1.0);
    setStep('SETUP');
  }, []);

  useEffect(() => {
    if (!isOpen || !currentClass) {
      lotterySound.stopTensionBgm();
      return;
    }
    setWindowPos({ x: 0, y: 0 });
    initLotteryWorkspace();
    return () => {
      lotterySound.stopTensionBgm();
      if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current);
      if (flipIntervalRef.current) clearInterval(flipIntervalRef.current);
      if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
    };
  }, [isOpen, currentClass?.id, initLotteryWorkspace]);

  const handleTitleBarMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMaximized) return;
    if ((e.target as HTMLElement).closest('button')) return;

    isDraggingWindowRef.current = true;
    dragStartOffsetRef.current = {
      x: e.clientX - windowPos.x,
      y: e.clientY - windowPos.y,
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingWindowRef.current) return;
      const nextX = moveEvent.clientX - dragStartOffsetRef.current.x;
      const nextY = moveEvent.clientY - dragStartOffsetRef.current.y;
      const clampedX = Math.max(Math.min(nextX, window.innerWidth * 0.4), -window.innerWidth * 0.4);
      const clampedY = Math.max(Math.min(nextY, window.innerHeight * 0.4), -window.innerHeight * 0.4);
      setWindowPos({ x: clampedX, y: clampedY });
    };

    const handleMouseUp = () => {
      isDraggingWindowRef.current = false;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  useEffect(() => {
    if (!isOpen) {
      lotterySound.stopTensionBgm();
      if (bgmAudioRef.current) {
        bgmAudioRef.current.pause();
        bgmAudioRef.current.currentTime = 0;
      }
      return;
    }

    const audio = bgmAudioRef.current;
    if (!audio) return;

    audio.volume = 0.24;
    audio.loop = true;
    audio.muted = isBgmMuted;

    const tryPlayBgm = () => {
      if (!audio.muted && audio.paused && step !== 'COMPLETED') {
        audio.play().catch(() => {});
      }
    };

    tryPlayBgm();

    const handleFirstInteraction = () => {
      lotterySound.warmup();
      tryPlayBgm();
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      audio.pause();
      lotterySound.stopTensionBgm();
    };
  }, [isOpen]);

  const toggleBgmMute = () => {
    const next = !isBgmMuted;
    setIsBgmMuted(next);
    lotterySound.setBgmMuted(next);
    if (bgmAudioRef.current) {
      bgmAudioRef.current.muted = next;
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    lotterySound.muted = next;
  };

  const allStudents = useMemo(() => currentClass.students || [], [currentClass]);

  const lockedStudentIds = useMemo(() => {
    const set = new Set<string>();
    lotterySeats.forEach((row) => {
      row.forEach((cell) => {
        if (cell.locked && cell.studentId) {
          set.add(cell.studentId);
        }
      });
    });
    return set;
  }, [lotterySeats]);

  const seatedStudentIds = useMemo(() => {
    const set = new Set<string>();
    lotterySeats.forEach((row) => {
      row.forEach((cell) => {
        if (cell.studentId) {
          set.add(cell.studentId);
        }
      });
    });
    return set;
  }, [lotterySeats]);

  const unseatedStudents = useMemo(() => {
    return allStudents.filter((s) => !seatedStudentIds.has(s.id));
  }, [allStudents, seatedStudentIds]);

  const isFinalFiveTension =
    isOpen && step === 'DRAWING' && unseatedStudents.length > 0 && unseatedStudents.length <= 5;

  useEffect(() => {
    lotterySound.setBgmMuted(isBgmMuted);

    if (!isOpen || step === 'COMPLETED') {
      lotterySound.stopTensionBgm();
      if (bgmAudioRef.current && !bgmAudioRef.current.paused) {
        bgmAudioRef.current.pause();
      }
      return;
    }

    if (isFinalFiveTension) {
      if (bgmAudioRef.current && !bgmAudioRef.current.paused) {
        bgmAudioRef.current.pause();
      }
      lotterySound.startTensionBgm(unseatedStudents.length);
    } else {
      lotterySound.stopTensionBgm();
      if (bgmAudioRef.current) {
        bgmAudioRef.current.muted = isBgmMuted;
        if (!isBgmMuted && bgmAudioRef.current.paused) {
          bgmAudioRef.current.play().catch(() => {});
        }
      }
    }
  }, [isOpen, step, isFinalFiveTension, unseatedStudents.length, isBgmMuted]);

  const eligibleSeatCount = useMemo(() => {
    let count = 0;
    lotterySeats.forEach((row) => {
      row.forEach((cell) => {
        const isEx = excludedSeatIds.has(cell.id) || cell.isAisle || cell.isEmpty;
        if (!isEx && !cell.studentId) {
          count++;
        }
      });
    });
    return count;
  }, [lotterySeats, excludedSeatIds]);

  const seatIdToCoordMap = useMemo(() => {
    const map = new Map<string, { r: number; c: number }>();
    lotterySeats.forEach((row, rIdx) => {
      row?.forEach((cell, cIdx) => {
        map.set(cell.id, { r: rIdx, c: cIdx });
      });
    });
    return map;
  }, [lotterySeats]);

  const rowPrefByStudentMap = useMemo(() => {
    return new Map(rowPreferences.map((p) => [p.studentId, p.zone]));
  }, [rowPreferences]);

  const avoidanceCountByStudentMap = useMemo(() => {
    const map = new Map<string, number>();
    avoidanceRules.forEach((rule) => {
      map.set(rule.studentAId, (map.get(rule.studentAId) || 0) + 1);
      map.set(rule.studentBId, (map.get(rule.studentBId) || 0) + 1);
    });
    return map;
  }, [avoidanceRules]);

  const studentNumberMaps = useMemo(() => {
    if (activeActivityType !== 'pick_seat') {
      return {
        studentNumberMap: new Map<string, number>(),
        numberToStudentMap: new Map<number, Student>(),
        numberLabelMap: new Map<number, string>(),
      };
    }
    const sNumMap = new Map<string, number>();
    const numToSMap = new Map<number, Student>();
    const numLabelMap = new Map<number, string>();

    unseatedStudents.forEach((s, idx) => {
      const num = idx + 1;
      sNumMap.set(s.id, num);
      numToSMap.set(num, s);
      numLabelMap.set(num, s.name);
    });

    return {
      studentNumberMap: sNumMap,
      numberToStudentMap: numToSMap,
      numberLabelMap: numLabelMap,
    };
  }, [unseatedStudents, activeActivityType]);

  const baseAvailableSeatNumbers = useMemo(() => {
    const nums: number[] = [];
    lotterySeats.forEach((row) => {
      row.forEach((cell) => {
        const num = seatNumberMap.get(cell.id);
        const isEx = excludedSeatIds.has(cell.id) || cell.isAisle || cell.isEmpty;
        if (num !== undefined && !isEx && !cell.studentId) {
          nums.push(num);
        }
      });
    });
    return nums.sort((a, b) => a - b);
  }, [lotterySeats, seatNumberMap, excludedSeatIds]);

  const getFilteredSeatPoolForStudent = useCallback(
    (studentId?: string) => {
      if (!studentId || baseAvailableSeatNumbers.length === 0) {
        return { seatNumbers: baseAvailableSeatNumbers };
      }

      const excludedRows = excludedRowsByStudent[studentId] || [];
      const preferredZone = rowPrefByStudentMap.get(studentId);
      const hasAvoidance = (avoidanceCountByStudentMap.get(studentId) || 0) > 0;

      if (!hasAvoidance && excludedRows.length === 0 && !preferredZone) {
        return { seatNumbers: baseAvailableSeatNumbers };
      }

      const evaluations = baseAvailableSeatNumbers.map((num) => {
        const seatId = numberToSeatMap.get(num);
        const coord = seatId ? seatIdToCoordMap.get(seatId) : undefined;
        if (!coord) {
          return {
            num,
            hasAvoidanceConflict: false,
            isRowExcluded: false,
            violatesRowPreference: false,
          };
        }
        const res = evaluateSeatForStudent({
          studentId,
          row: coord.r,
          col: coord.c,
          seats: lotterySeats,
          students: allStudents,
          avoidanceRules,
          rowPreferences,
          excludedRowsByStudent,
        });
        return {
          num,
          hasAvoidanceConflict: res.avoidanceConflicts.length > 0,
          isRowExcluded: res.isRowExcluded,
          violatesRowPreference: res.violatesRowPreference,
        };
      });

      const tier1 = evaluations
        .filter((e) => !e.hasAvoidanceConflict && !e.isRowExcluded && !e.violatesRowPreference)
        .map((e) => e.num);
      if (tier1.length > 0) return { seatNumbers: tier1 };

      const tier2 = evaluations
        .filter((e) => !e.hasAvoidanceConflict && !e.isRowExcluded)
        .map((e) => e.num);
      if (tier2.length > 0) return { seatNumbers: tier2 };

      const tier3 = evaluations
        .filter((e) => !e.hasAvoidanceConflict)
        .map((e) => e.num);
      if (tier3.length > 0) return { seatNumbers: tier3 };

      return { seatNumbers: baseAvailableSeatNumbers };
    },
    [
      baseAvailableSeatNumbers,
      excludedRowsByStudent,
      rowPrefByStudentMap,
      avoidanceCountByStudentMap,
      numberToSeatMap,
      seatIdToCoordMap,
      lotterySeats,
      allStudents,
      avoidanceRules,
      rowPreferences,
    ]
  );

  const activeGamePoolInfo = useMemo(() => {
    if (activeActivityType === 'pick_seat') {
      const studentNums = Array.from({ length: unseatedStudents.length }, (_, i) => i + 1);
      return { numbers: studentNums };
    }

    const info = getFilteredSeatPoolForStudent(currentDrawnStudent?.id);
    return {
      numbers: [...info.seatNumbers, ...remainingSpecialCards],
    };
  }, [
    activeActivityType,
    unseatedStudents.length,
    getFilteredSeatPoolForStudent,
    currentDrawnStudent?.id,
    remainingSpecialCards,
  ]);

  const pickingStudentRestrictedSeatIds = useMemo(() => {
    const restricted = new Set<string>();
    if (activeActivityType !== 'pick_seat' || !pickingStudent) {
      return restricted;
    }

    const emptySeats: Array<{
      seatId: string;
      hasAvoidance: boolean;
      isRowExcluded: boolean;
      violatesPref: boolean;
    }> = [];

    lotterySeats.forEach((row, rIdx) => {
      row?.forEach((cell, cIdx) => {
        const isEx = excludedSeatIds.has(cell.id) || cell.isAisle || cell.isEmpty;
        if (isEx || cell.studentId || cell.locked) return;

        const evaluation = evaluateSeatForStudent({
          studentId: pickingStudent.id,
          row: rIdx,
          col: cIdx,
          seats: lotterySeats,
          students: allStudents,
          avoidanceRules,
          rowPreferences,
          excludedRowsByStudent,
        });

        emptySeats.push({
          seatId: cell.id,
          hasAvoidance: evaluation.avoidanceConflicts.length > 0,
          isRowExcluded: evaluation.isRowExcluded,
          violatesPref: evaluation.violatesRowPreference,
        });
      });
    });

    if (emptySeats.length === 0) return restricted;

    const tier1Open = emptySeats.filter(
      (s) => !s.hasAvoidance && !s.isRowExcluded && !s.violatesPref
    );
    if (tier1Open.length > 0) {
      const openSet = new Set(tier1Open.map((s) => s.seatId));
      emptySeats.forEach((s) => {
        if (!openSet.has(s.seatId)) restricted.add(s.seatId);
      });
      return restricted;
    }

    const tier2Open = emptySeats.filter((s) => !s.hasAvoidance && !s.isRowExcluded);
    if (tier2Open.length > 0) {
      const openSet = new Set(tier2Open.map((s) => s.seatId));
      emptySeats.forEach((s) => {
        if (!openSet.has(s.seatId)) restricted.add(s.seatId);
      });
      return restricted;
    }

    const tier3Open = emptySeats.filter((s) => !s.hasAvoidance);
    if (tier3Open.length > 0) {
      const openSet = new Set(tier3Open.map((s) => s.seatId));
      emptySeats.forEach((s) => {
        if (!openSet.has(s.seatId)) restricted.add(s.seatId);
      });
      return restricted;
    }

    return restricted;
  }, [
    activeActivityType,
    pickingStudent,
    lotterySeats,
    excludedSeatIds,
    allStudents,
    avoidanceRules,
    rowPreferences,
    excludedRowsByStudent,
  ]);

  const handleToggleExcludeSeat = (seatId: string) => {
    setExcludedSeatIds((prev) => {
      const next = new Set(prev);
      if (next.has(seatId)) {
        next.delete(seatId);
      } else {
        next.add(seatId);
      }
      return next;
    });
  };

  const handleDropStudentToSeat = useCallback(
    (studentId: string, targetSeatId: string, sourceSeatId?: string) => {
      lotterySound.warmup();
      setLotterySeats((prev) => {
        const cloned: SeatCell[][] = JSON.parse(JSON.stringify(prev));
        let targetCell: SeatCell | null = null;
        let sourceCell: SeatCell | null = null;

        for (const row of cloned) {
          for (const cell of row) {
            if (cell.id === targetSeatId) targetCell = cell;
            if (sourceSeatId && cell.id === sourceSeatId) sourceCell = cell;
            if (!sourceSeatId && cell.studentId === studentId && !cell.locked) {
              cell.studentId = null;
            }
          }
        }

        if (!targetCell || (targetCell.locked && targetCell.studentId)) return prev;

        setExcludedSeatIds((prevEx) => {
          if (!prevEx.has(targetSeatId)) return prevEx;
          const nextEx = new Set(prevEx);
          nextEx.delete(targetSeatId);
          return nextEx;
        });

        const existingStudentInTarget = targetCell.studentId;
        targetCell.studentId = studentId;

        if (sourceCell && sourceCell.id !== targetCell.id && !sourceCell.locked) {
          sourceCell.studentId = existingStudentInTarget || null;
        }

        return cloned;
      });
      lotterySound.playCardFlip(1);
    },
    []
  );

  const handleRemoveStudentFromSeat = useCallback((seatId: string) => {
    setLotterySeats((prev) => {
      const cloned: SeatCell[][] = JSON.parse(JSON.stringify(prev));
      for (const row of cloned) {
        for (const cell of row) {
          if (cell.id === seatId && !cell.locked) {
            cell.studentId = null;
          }
        }
      }
      return cloned;
    });
  }, []);

  const handleClearNonLockedSeats = useCallback(() => {
    setLotterySeats((prev) => {
      const cloned: SeatCell[][] = JSON.parse(JSON.stringify(prev));
      for (const row of cloned) {
        for (const cell of row) {
          if (!cell.locked) {
            cell.studentId = null;
          }
        }
      }
      return cloned;
    });
  }, []);

  const executeAutoRandomAssignment = useCallback(
    (sourceSeats: SeatCell[][]) => {
      if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);

      const solved = solveRandomSeatingAssignment({
        seats: sourceSeats,
        students: allStudents,
        excludedSeatIds,
        avoidanceRules,
        rowPreferences,
        excludedRowsByStudent,
        preAssignments: activePreset?.assignments,
      });

      autoTargetSeatsRef.current = solved.updatedSeats;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (
        autoRevealStyle === 'instant' ||
        prefersReducedMotion ||
        solved.assignments.length === 0
      ) {
        setLotterySeats(solved.updatedSeats);
        setCurrentDrawnSeatId(null);
        setAutoProgress({
          current: solved.assignments.length,
          total: solved.assignments.length,
        });
        setStep('COMPLETED');
        lotterySound.playGrandCelebration();
        confetti({
          particleCount: 65,
          spread: 80,
          origin: { y: 0.45 },
          disableForReducedMotion: true,
        });
        return;
      }

      setLotterySeats(JSON.parse(JSON.stringify(sourceSeats)));
      setAutoProgress({ current: 0, total: solved.assignments.length });
      setStep('AUTO_ASSIGNING');

      const totalSteps = solved.assignments.length;
      const intervalMs = Math.max(70, Math.min(140, Math.floor(3400 / Math.max(totalSteps, 1))));
      let stepIdx = 0;

      autoIntervalRef.current = window.setInterval(() => {
        if (stepIdx < totalSteps) {
          const item = solved.assignments[stepIdx];
          stepIdx++;

          setLotterySeats((prev) => {
            const cloned: SeatCell[][] = JSON.parse(JSON.stringify(prev));
            if (cloned[item.row]?.[item.col]) {
              cloned[item.row][item.col].studentId = item.studentId;
            }
            return cloned;
          });
          setCurrentDrawnSeatId(item.seatId);
          setAutoProgress({ current: stepIdx, total: totalSteps });
          lotterySound.playCardFlip(stepIdx);
        }

        if (stepIdx >= totalSteps) {
          if (autoIntervalRef.current) clearInterval(autoIntervalRef.current);
          autoIntervalRef.current = null;
          window.setTimeout(() => {
            setCurrentDrawnSeatId(null);
            setStep('COMPLETED');
            lotterySound.playGrandCelebration();
            confetti({
              particleCount: 65,
              spread: 80,
              origin: { y: 0.45 },
              disableForReducedMotion: true,
            });
          }, 420);
        }
      }, intervalMs);
    },
    [
      allStudents,
      excludedSeatIds,
      avoidanceRules,
      rowPreferences,
      excludedRowsByStudent,
      activePreset,
      autoRevealStyle,
    ]
  );

  const handleCompleteAutoAssignImmediately = useCallback(() => {
    if (autoIntervalRef.current) {
      clearInterval(autoIntervalRef.current);
      autoIntervalRef.current = null;
    }
    if (autoTargetSeatsRef.current) {
      setLotterySeats(autoTargetSeatsRef.current);
    }
    setCurrentDrawnSeatId(null);
    setAutoProgress((prev) => ({ current: prev.total, total: prev.total }));
    setStep('COMPLETED');
    lotterySound.playWinnerFanfare();
  }, []);

  const handleRerollAutoRandom = useCallback(() => {
    const baseSeats = autoPreAssignSnapshotRef.current
      ? (JSON.parse(JSON.stringify(autoPreAssignSnapshotRef.current)) as SeatCell[][])
      : lotterySeats.map((row) =>
          row.map((cell) => ({
            ...cell,
            studentId: cell.locked ? cell.studentId : null,
          }))
        );
    lotterySound.warmup();
    executeAutoRandomAssignment(baseSeats);
  }, [lotterySeats, executeAutoRandomAssignment]);

  const handleBackToAutoSetup = useCallback(() => {
    if (autoIntervalRef.current) {
      clearInterval(autoIntervalRef.current);
      autoIntervalRef.current = null;
    }
    if (autoPreAssignSnapshotRef.current) {
      setLotterySeats(JSON.parse(JSON.stringify(autoPreAssignSnapshotRef.current)));
    }
    setCurrentDrawnSeatId(null);
    setStep('SETUP');
  }, []);

  const handleStartLottery = () => {
    if (eligibleSeatCount < unseatedStudents.length) {
      setWarningMessage(
        `目前可用空位（${eligibleSeatCount} 席）少於待分配學生人數（${unseatedStudents.length} 人），請點擊右側座位減少不坐人空位。`
      );
      return;
    }

    setWarningMessage(null);
    lotterySound.warmup();

    if (unseatedStudents.length === 0) {
      setStep('COMPLETED');
      lotterySound.playGrandCelebration();
      return;
    }

    if (activeActivityType === 'auto_random') {
      const preAssignSnapshot: SeatCell[][] = JSON.parse(JSON.stringify(lotterySeats));
      autoPreAssignSnapshotRef.current = preAssignSnapshot;
      setRemainingSpecialCards([]);
      setSeatNumberMap(new Map());
      setNumberToSeatMap(new Map());
      setRevealedSeatIds(new Set());
      executeAutoRandomAssignment(preAssignSnapshot);
      return;
    }

    const rows = lotterySeats.length;
    const cols = lotterySeats[0]?.length || 0;
    const rIndices =
      viewPerspective === 'student'
        ? [...Array(rows).keys()]
        : [...Array(rows).keys()].reverse();
    const cIndices =
      viewPerspective === 'student'
        ? [...Array(cols).keys()].reverse()
        : [...Array(cols).keys()];

    const availableSeatIds: string[] = [];
    rIndices.forEach((r) => {
      cIndices.forEach((c) => {
        const cell = lotterySeats[r]?.[c];
        if (!cell) return;
        const isEx = excludedSeatIds.has(cell.id) || cell.isAisle || cell.isEmpty;
        if (!isEx && !cell.studentId) {
          availableSeatIds.push(cell.id);
        }
      });
    });

    const total = availableSeatIds.length;
    const sequentialNumbers = Array.from({ length: total }, (_, i) => i + 1);

    if (activeActivityType === 'pick_seat') {
      const seqMap = new Map<string, number>();
      const revMap = new Map<number, string>();
      availableSeatIds.forEach((sid, idx) => {
        const num = sequentialNumbers[idx];
        seqMap.set(sid, num);
        revMap.set(num, sid);
      });
      setRemainingSpecialCards([]);
      setSeatNumberMap(seqMap);
      setNumberToSeatMap(revMap);
      setRevealedSeatIds(new Set(availableSeatIds));
      setStep('DRAWING');
      return;
    }

    setStep('NUMBERING');
    setRevealedSeatIds(new Set());
    setRemainingSpecialCards(buildSpecialOptionPool(specialOptionCounts));

    const shuffledNumbers = cryptoShuffle(sequentialNumbers);
    const finalMap = new Map<string, number>();
    const finalReverseMap = new Map<number, string>();

    availableSeatIds.forEach((sid, idx) => {
      const num = shuffledNumbers[idx];
      finalMap.set(sid, num);
      finalReverseMap.set(num, sid);
    });

    setSeatNumberMap(finalMap);
    setNumberToSeatMap(finalReverseMap);

    let currentIdx = 0;
    const intervalMs = Math.max(
      340,
      Math.min(460, Math.floor(4800 / Math.max(availableSeatIds.length, 1)))
    );

    if (flipIntervalRef.current) clearInterval(flipIntervalRef.current);
    setTimeout(() => {
      flipIntervalRef.current = window.setInterval(() => {
        if (currentIdx < availableSeatIds.length) {
          const seatIdToReveal = availableSeatIds[currentIdx];
          currentIdx++;
          setRevealedSeatIds((prev) => {
            const next = new Set(prev);
            next.add(seatIdToReveal);
            return next;
          });
          lotterySound.playCardFlip(currentIdx);
        }

        if (currentIdx >= availableSeatIds.length) {
          if (flipIntervalRef.current) clearInterval(flipIntervalRef.current);
          setTimeout(() => {
            lotterySound.playWinnerFanfare();
            setStep('DRAWING');
          }, 900);
        }
      }, intervalMs);
    }, 500);
  };

  const handleDrawNextStudent = (preferredStudent?: Student) => {
    if (Date.now() - lastFinishedTimeRef.current < 400) return;
    if (currentDrawnStudent || pickingStudent) return;

    if (unseatedStudents.length === 0 || eligibleSeatCount === 0) {
      setStep('COMPLETED');
      return;
    }

    setActiveSpecialBadge(null);
    setPickingStudent(null);
    setOverrideSeatConfirm(null);

    lotterySound.warmup();

    if (unseatedStudents.length <= 5 && unseatedStudents.length >= 1) {
      lotterySound.playTenseCountdown();
    } else {
      lotterySound.playSpotlight();
    }

    if (activeActivityType === 'pick_seat') {
      const studentNums = Array.from({ length: unseatedStudents.length }, (_, i) => i + 1);
      let chosenNumber: number;
      if (preferredStudent) {
        const foundNum = studentNumberMaps.studentNumberMap.get(preferredStudent.id);
        chosenNumber = foundNum || studentNums[cryptoRandomInt(studentNums.length)];
      } else {
        chosenNumber = studentNums[cryptoRandomInt(studentNums.length)];
      }
      const chosenStudent = studentNumberMaps.numberToStudentMap.get(chosenNumber) || null;
      setCurrentDrawnStudent(
        chosenStudent || ({ id: 'temp', name: '待抽學生', seatNumber: 0 } as Student)
      );
      setCurrentTargetNumber(chosenNumber);
      setIsStudentSpotlight(false);
    } else {
      const chosenStudent =
        preferredStudent || unseatedStudents[cryptoRandomInt(unseatedStudents.length)];
      const filteredInfo = getFilteredSeatPoolForStudent(chosenStudent.id);

      let targetSeatNumberFromPreset: number | null = null;
      const reservedSeatNumbersForOthers = new Set<number>();

      if (activePreset && activePreset.assignments.length > 0) {
        const unseatedIdSet = new Set(unseatedStudents.map((s) => s.id));
        for (const item of activePreset.assignments) {
          if (!unseatedIdSet.has(item.studentId)) continue;
          const cell = lotterySeats[item.row]?.[item.col];
          if (!cell || cell.studentId || cell.isAisle || cell.isEmpty || excludedSeatIds.has(cell.id)) {
            continue;
          }
          const seatNum = seatNumberMap.get(cell.id);
          if (seatNum === undefined) continue;
          const evalRes = evaluateSeatForStudent({
            studentId: item.studentId,
            row: item.row,
            col: item.col,
            seats: lotterySeats,
            students: allStudents,
            avoidanceRules,
            rowPreferences,
            excludedRowsByStudent,
          });
          if (evalRes.hardBlocked) continue;

          if (item.studentId === chosenStudent.id) {
            targetSeatNumberFromPreset = seatNum;
          } else {
            reservedSeatNumbersForOthers.add(seatNum);
          }
        }
      }

      let chosenNumber: number;
      if (targetSeatNumberFromPreset !== null) {
        chosenNumber = targetSeatNumberFromPreset;
      } else {
        const nonReservedSeats = filteredInfo.seatNumbers.filter(
          (n) => !reservedSeatNumbersForOthers.has(n)
        );
        const effectiveSeatNumbers =
          nonReservedSeats.length > 0 ? nonReservedSeats : filteredInfo.seatNumbers;
        const drawPool = [...effectiveSeatNumbers, ...remainingSpecialCards];
        if (drawPool.length === 0) {
          setStep('COMPLETED');
          return;
        }
        chosenNumber = drawPool[cryptoRandomInt(drawPool.length)];
      }

      setCurrentDrawnStudent(chosenStudent);
      setCurrentTargetNumber(chosenNumber);
      setIsStudentSpotlight(true);

      if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current);
      spotlightTimerRef.current = window.setTimeout(() => {
        setIsStudentSpotlight(false);
        if (unseatedStudents.length <= 5) {
          lotterySound.playTenseCountdown();
        }
      }, 1400);
    }
  };

  const handleStudentDrawnFinished = useCallback(
    (drawnNumber: number) => {
      lastFinishedTimeRef.current = Date.now();

      if (isSpecialOption(drawnNumber)) {
        const nextSpecialCards = [...remainingSpecialCards];
        const idx = nextSpecialCards.indexOf(drawnNumber);
        if (idx !== -1) {
          nextSpecialCards.splice(idx, 1);
        }
        setRemainingSpecialCards(nextSpecialCards);

        const meta = getSpecialOptionMeta(
          drawnNumber,
          activeActivityType === 'pick_seat' ? 'pick_seat' : 'draw_seat'
        );
        if (meta) {
          setActiveSpecialBadge(meta.activeStageBadge);
        }

        setDrawRound((r) => r + 1);

        const filteredInfo = getFilteredSeatPoolForStudent(currentDrawnStudent?.id);
        const remainingPool = [...filteredInfo.seatNumbers, ...nextSpecialCards];
        if (remainingPool.length > 0) {
          const nextTarget = remainingPool[cryptoRandomInt(remainingPool.length)];
          setCurrentTargetNumber(nextTarget);
        }
        return;
      }

      setActiveSpecialBadge(null);

      if (activeActivityType === 'pick_seat') {
        const drawnStudent =
          studentNumberMaps.numberToStudentMap.get(drawnNumber) || currentDrawnStudent;
        if (drawnStudent) {
          setPickingStudent(drawnStudent);
          setCurrentDrawnStudent(null);
          lotterySound.playWinnerFanfare();
        }
        return;
      }

      if (!currentDrawnStudent) return;
      const targetSeatId = numberToSeatMap.get(drawnNumber);
      if (!targetSeatId) return;

      const remainingAfterThis = unseatedStudents.filter(
        (s) => s.id !== currentDrawnStudent.id
      ).length;

      setLotterySeats((prev) => {
        const cloned: SeatCell[][] = JSON.parse(JSON.stringify(prev));
        for (const row of cloned) {
          if (!row) continue;
          for (const cell of row) {
            if (cell.id === targetSeatId) {
              cell.studentId = currentDrawnStudent.id;
            }
          }
        }
        return cloned;
      });

      setCurrentDrawnSeatId(targetSeatId);
      setCurrentDrawnStudent(null);

      setTimeout(() => {
        setCurrentDrawnSeatId(null);
        if (remainingAfterThis === 0) {
          setStep('COMPLETED');
          lotterySound.playGrandCelebration();
          confetti({
            particleCount: 70,
            spread: 85,
            origin: { y: 0.45 },
            disableForReducedMotion: true,
          });
        }
      }, 850);
    },
    [
      activeActivityType,
      currentDrawnStudent,
      studentNumberMaps,
      numberToSeatMap,
      unseatedStudents,
      remainingSpecialCards,
      getFilteredSeatPoolForStudent,
    ]
  );

  const handleSelectSeatForStudent = useCallback(
    (targetSeatId: string) => {
      if (!pickingStudent) return;
      const studentToSeat = pickingStudent;

      setLotterySeats((prev) => {
        const cloned: SeatCell[][] = JSON.parse(JSON.stringify(prev));
        for (const row of cloned) {
          if (!row) continue;
          for (const cell of row) {
            if (cell.id === targetSeatId) {
              cell.studentId = studentToSeat.id;
            }
          }
        }
        return cloned;
      });

      setCurrentDrawnSeatId(targetSeatId);
      setPickingStudent(null);
      setCurrentDrawnStudent(null);
      setOverrideSeatConfirm(null);
      lotterySound.playCardFlip(1);

      const remainingAfterThis = unseatedStudents.filter(
        (s) => s.id !== studentToSeat.id
      ).length;

      setTimeout(() => {
        setCurrentDrawnSeatId(null);
        if (remainingAfterThis === 0) {
          setStep('COMPLETED');
          lotterySound.playGrandCelebration();
          confetti({
            particleCount: 70,
            spread: 85,
            origin: { y: 0.45 },
            disableForReducedMotion: true,
          });
        }
      }, 650);
    },
    [pickingStudent, unseatedStudents]
  );

  const handleApplyAndFinish = async () => {
    if (isFinishing) return;
    setIsFinishing(true);
    setConfirmModalType(null);

    try {
      const dateStr = new Date().toLocaleDateString('zh-TW', {
        month: 'numeric',
        day: 'numeric',
      });
      const title =
        activeActivityType === 'pick_seat'
          ? `自選排位 (${dateStr})`
          : activeActivityType === 'auto_random'
          ? `系統隨機排位 (${dateStr})`
          : `抽籤排位 (${dateStr})`;

      await onApplyNewSeating(lotterySeats, title);
      onClose();
    } finally {
      setIsFinishing(false);
    }
  };

  if (!isOpen) return null;

  const gameModeLabel =
    gameMode === 'wheel' ? '大轉盤' : gameMode === 'balloon' ? '氣球爆破' : '翻牌抽籤';
  const activityLabel =
    activeActivityType === 'pick_seat'
      ? '抽學生自由選位'
      : activeActivityType === 'auto_random'
      ? '系統隨機分配'
      : '抽座位互動系統';
  const isBusyDrawingOrPicking =
    !!currentDrawnStudent || !!pickingStudent || step === 'AUTO_ASSIGNING';

  return (
    <div
      className={`fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center select-none ${
        isMaximized ? 'p-0' : 'p-3'
      }`}
    >

      <div
        style={{
          transform: isMaximized
            ? 'none'
            : `translate(${windowPos.x}px, ${windowPos.y}px)`,
        }}
        className={`bg-white flex flex-col overflow-hidden text-slate-800 shadow-2xl transition-all ${
          isMaximized
            ? 'w-screen h-screen rounded-none border-0'
            : 'w-full h-full rounded-xl border border-slate-200'
        }`}
      >

        <div
          onMouseDown={handleTitleBarMouseDown}
          onDoubleClick={() => setIsMaximized((prev) => !prev)}
          className={`relative z-[60] flex items-center justify-between gap-4 px-4 py-2.5 border-b border-slate-200 bg-white shrink-0 ${
            isMaximized ? 'cursor-default' : 'cursor-move'
          }`}
        >

          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              {activeActivityType === 'pick_seat' ? (
                <UserCheck className="w-4 h-4" />
              ) : activeActivityType === 'auto_random' ? (
                <Shuffle className="w-4 h-4" />
              ) : (
                <Dices className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm">
                <h2 className="font-bold text-slate-900 tracking-tight whitespace-nowrap">
                  {activityLabel}
                </h2>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-xs font-semibold text-slate-600 truncate">
                  {currentClass.name}
                </span>
                {step !== 'SETUP' && activeActivityType !== 'auto_random' && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-xs font-semibold text-blue-700 whitespace-nowrap">
                      方式：{gameModeLabel}
                    </span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {step === 'SETUP' &&
                  (activeActivityType === 'auto_random'
                    ? '步驟 1：可先由左側拖曳預排指定學生並設定不坐人空位，其餘由系統自動隨機分配'
                    : '步驟 1：設定不坐人空位與抽籤方式（亦可由左側拖曳學生指定座位）')}
                {step === 'NUMBERING' && '步驟 2：正在依序翻牌分配座位編號...'}
                {step === 'AUTO_ASSIGNING' && '步驟 2：系統正在隨機分配全班座位...'}
                {step === 'DRAWING' &&
                  (activeActivityType === 'pick_seat'
                    ? '步驟 2：抽出學生後，由學生或導師於座位表點選空位入座'
                    : '步驟 3：抽取待抽學生進行座位抽籤，或由左側拖曳調整座位')}
                {step === 'COMPLETED' &&
                  (activeActivityType === 'auto_random'
                    ? '已完成系統隨機分配，可直接檢視與拖曳微調，或重新隨機分配後套用存檔'
                    : '已完成全班座位分配，請確認套用並建立排位紀錄')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">

            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-0.5">
              <ZoomIn className="w-3.5 h-3.5 text-slate-500 ml-0.5 shrink-0" />
              <button
                type="button"
                onClick={() => setStageScale((s) => Math.max(0.6, Number((s - 0.1).toFixed(1))))}
                title="縮小座位表"
                className="w-6 h-6 rounded hover:bg-slate-200/80 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setStageScale(1.0)}
                title="重設為 100% 自動最佳大小"
                className="px-1 text-xs font-mono tabular-nums font-semibold text-slate-700 hover:text-blue-600 cursor-pointer whitespace-nowrap"
              >
                {Math.round(stageScale * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setStageScale((s) => Math.min(1.25, Number((s + 0.05).toFixed(2))))}
                title="放大座位表"
                className="w-6 h-6 rounded hover:bg-slate-200/80 text-slate-700 flex items-center justify-center cursor-pointer transition-colors"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            {onToggleViewPerspective && (
              <button
                type="button"
                onClick={onToggleViewPerspective}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                title="切換講台方向（學生視角 / 導師視角）"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span>
                  {viewPerspective === 'student' ? '講台在上（學生視角）' : '講台在下（導師視角）'}
                </span>
              </button>
            )}

            <audio
              ref={bgmAudioRef}
              src={lotteryBgmUrl}
              loop
              preload="auto"
              className="hidden"
            />

            <button
              type="button"
              onClick={toggleBgmMute}
              title={isBgmMuted ? '開啟背景音樂' : '靜音背景音樂'}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isBgmMuted
                  ? 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Music
                className={`w-3.5 h-3.5 shrink-0 ${
                  isBgmMuted ? 'opacity-40' : 'text-blue-600'
                }`}
              />
              <span>音樂：{isBgmMuted ? '關閉' : '開啟'}</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              title={isMuted ? '開啟互動音效' : '靜音互動音效'}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isMuted
                  ? 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 opacity-40 shrink-0" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              )}
              <span>音效：{isMuted ? '關閉' : '開啟'}</span>
            </button>

            {step !== 'COMPLETED' && (
              <button
                type="button"
                onClick={() => setConfirmModalType('earlySave')}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                套用並儲存
              </button>
            )}

            <div className="h-4 w-px bg-slate-200 mx-0.5" />

            <button
              type="button"
              onClick={() => setIsMaximized((prev) => !prev)}
              className="w-7 h-7 flex items-center justify-center hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              title={isMaximized ? '還原視窗大小' : '最大化視窗'}
            >
              {isMaximized ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              title="關閉抽籤視窗"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex overflow-hidden bg-slate-50 relative">

          <div className="w-72 border-r border-slate-200 bg-white flex flex-col p-3.5 shrink-0">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Users className="w-4 h-4 text-blue-600 shrink-0" />
                <span>學生名單</span>
                <span className="text-slate-400 font-normal">·</span>
                <span className="font-mono tabular-nums text-blue-700">
                  待抽 {unseatedStudents.length}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums font-medium">
                已入座 {seatedStudentIds.size}/{allStudents.length}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 mt-2 mb-2.5 leading-relaxed">
              按住姓名可拖曳至右側座位預排指定。
            </p>

            {step === 'DRAWING' && (
              <div className="space-y-2 mb-3">
                <button
                  type="button"
                  disabled={unseatedStudents.length === 0 || isBusyDrawingOrPicking}
                  onClick={() => handleDrawNextStudent()}
                  className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <Shuffle className="w-3.5 h-3.5 shrink-0" />
                  <span>隨機抽取下一位學生</span>
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-1">
              {allStudents.map((st) => {
                const isLocked = lockedStudentIds.has(st.id);
                const isSeated = seatedStudentIds.has(st.id);
                const isCurrent =
                  currentDrawnStudent?.id === st.id || pickingStudent?.id === st.id;
                const canDrag = !isLocked && !isBusyDrawingOrPicking;

                return (
                  <div
                    key={st.id}
                    draggable={canDrag}
                    onDragStart={(e) => {
                      if (!canDrag) {
                        e.preventDefault();
                        return;
                      }
                      e.dataTransfer.setData('text/plain', st.id);
                      e.dataTransfer.setData('application/x-student-id', st.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={() => {
                      if (
                        step === 'DRAWING' &&
                        !isSeated &&
                        !isLocked &&
                        !isBusyDrawingOrPicking
                      ) {
                        handleDrawNextStudent(st);
                      }
                    }}
                    className={`px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors border ${
                      isCurrent
                        ? 'bg-blue-600 text-white font-semibold border-blue-600'
                        : isLocked
                        ? 'bg-amber-50/60 text-slate-700 border-amber-200/80'
                        : isSeated
                        ? 'bg-emerald-50/50 text-emerald-900 border-emerald-200/80 cursor-grab active:cursor-grabbing'
                        : step === 'DRAWING' && !isBusyDrawingOrPicking
                        ? 'bg-white hover:bg-blue-50/60 hover:border-blue-300 cursor-pointer text-slate-800 border-slate-200'
                        : 'bg-white hover:bg-slate-50 cursor-grab active:cursor-grabbing text-slate-700 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {!isLocked && (
                        <GripVertical
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isCurrent ? 'text-blue-200' : 'text-slate-300'
                          }`}
                        />
                      )}
                      <span
                        className={`font-mono tabular-nums text-[11px] shrink-0 ${
                          isCurrent ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        #{String(st.seatNumber).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold truncate leading-tight">{st.name}</div>
                      </div>
                    </div>

                    <div className="shrink-0 text-[11px] font-medium">
                      {isLocked ? (
                        <span className="text-amber-700">原鎖定</span>
                      ) : isSeated ? (
                        <span className="text-emerald-700 flex items-center gap-0.5">
                          <Check className="w-3 h-3" />
                          <span>已入座</span>
                        </span>
                      ) : pickingStudent?.id === st.id ? (
                        <span className="text-white font-semibold">選位中</span>
                      ) : currentDrawnStudent?.id === st.id ? (
                        <span className="text-white font-semibold">抽籤中</span>
                      ) : (
                        <span className="text-slate-400">
                          {step === 'DRAWING' ? '點擊抽籤' : '待分配'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-w-0 min-h-0 flex flex-col items-center justify-between p-3.5 overflow-hidden relative">

            {warningMessage && (
              <div className="w-full mb-2.5 px-4 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{warningMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setWarningMessage(null)}
                  className="text-rose-600 hover:text-rose-800 font-semibold px-2 cursor-pointer whitespace-nowrap"
                >
                  關閉
                </button>
              </div>
            )}

            {step === 'SETUP' && (
              <div className="w-full bg-white border border-slate-200 rounded-xl p-3.5 mb-2.5 flex flex-col gap-3 shrink-0">

                <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-100 flex-wrap">
                  <div className="flex items-center gap-3 flex-wrap">

                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200/80">
                      <button
                        type="button"
                        onClick={() => setActiveActivityType('draw_seat')}
                        className={`px-3 py-1.5 rounded-md font-semibold text-xs transition-all cursor-pointer whitespace-nowrap ${
                          activeActivityType === 'draw_seat'
                            ? 'bg-white text-blue-700 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        抽座位模式
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveActivityType('pick_seat')}
                        className={`px-3 py-1.5 rounded-md font-semibold text-xs transition-all cursor-pointer whitespace-nowrap ${
                          activeActivityType === 'pick_seat'
                            ? 'bg-white text-blue-700 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        自選座位模式
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveActivityType('auto_random')}
                        className={`px-3 py-1.5 rounded-md font-semibold text-xs transition-all cursor-pointer whitespace-nowrap ${
                          activeActivityType === 'auto_random'
                            ? 'bg-white text-blue-700 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        系統隨機分配
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                      <span>
                        已預排／入座 <strong className="text-slate-900 font-mono">{seatedStudentIds.size}</strong> 人
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>
                        待分配 <strong className="text-blue-700 font-mono">{unseatedStudents.length}</strong> 人
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>
                        可用空位 <strong className="text-emerald-700 font-mono">{eligibleSeatCount}</strong> 席
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {seatedStudentIds.size > lockedStudentIds.size && (
                      <button
                        type="button"
                        onClick={handleClearNonLockedSeats}
                        className="px-3 py-1.5 bg-white hover:bg-rose-50 text-rose-600 font-semibold rounded-lg border border-slate-200 hover:border-rose-200 text-xs transition-colors cursor-pointer whitespace-nowrap"
                        title="清空所有非鎖定座位上的學生回待分配名單"
                      >
                        清空已排學生重排
                      </button>
                    )}
                  </div>
                </div>

                {activeActivityType === 'auto_random' ? (
                  <div className="flex items-center justify-between gap-3 flex-wrap lg:flex-nowrap">
                    <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setAutoRevealStyle('sequential')}
                        className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                          autoRevealStyle === 'sequential'
                            ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            autoRevealStyle === 'sequential'
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <FastForward className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs text-slate-900">快速逐一揭曉</span>
                            {autoRevealStyle === 'sequential' && (
                              <span className="text-[11px] font-semibold text-blue-700 whitespace-nowrap">
                                已選用
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            系統運算完成後，依序快速高亮填入每位學生座位
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAutoRevealStyle('instant')}
                        className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                          autoRevealStyle === 'instant'
                            ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            autoRevealStyle === 'instant'
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Zap className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs text-slate-900">一鍵瞬間排定</span>
                            {autoRevealStyle === 'instant' && (
                              <span className="text-[11px] font-semibold text-blue-700 whitespace-nowrap">
                                已選用
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            立即顯示全班隨機分配結果，保留已預排與鎖定座位
                          </p>
                        </div>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleStartLottery}
                      className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs transition-colors active:scale-98 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>開始系統隨機分配</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="grid grid-cols-3 gap-2.5 flex-1">
                      <button
                        type="button"
                        onClick={() => setGameMode('wheel')}
                        className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                          gameMode === 'wheel'
                            ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            gameMode === 'wheel'
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Disc3 className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs text-slate-900">大轉盤</span>
                            {gameMode === 'wheel' && (
                              <span className="text-[11px] font-semibold text-blue-700 whitespace-nowrap">
                                已選用
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {activeActivityType === 'pick_seat'
                              ? '轉盤隨機抽出待選學生姓名'
                              : '亂序座位編號轉盤，指針停留開獎'}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setGameMode('balloon')}
                        className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                          gameMode === 'balloon'
                            ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            gameMode === 'balloon'
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Target className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs text-slate-900">氣球爆破</span>
                            {gameMode === 'balloon' && (
                              <span className="text-[11px] font-semibold text-blue-700 whitespace-nowrap">
                                已選用
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {activeActivityType === 'pick_seat'
                              ? '發射選擇氣球揭曉學生姓名'
                              : '瞄準並選擇氣球揭曉座位編號'}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setGameMode('cards')}
                        className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                          gameMode === 'cards'
                            ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            gameMode === 'cards'
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Layers className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs text-slate-900">翻牌抽籤</span>
                            {gameMode === 'cards' && (
                              <span className="text-[11px] font-semibold text-blue-700 whitespace-nowrap">
                                已選用
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {activeActivityType === 'pick_seat'
                              ? '翻開任一張牌卡抽出學生姓名'
                              : '任選牌卡翻開正面顯示座位編號'}
                          </p>
                        </div>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleStartLottery}
                      className="px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs transition-colors active:scale-98 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>
                        {activeActivityType === 'pick_seat'
                          ? '進入自選座位流程'
                          : `分配座位編號（1~${eligibleSeatCount}）`}
                      </span>
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </div>
                )}

                {activeActivityType === 'auto_random' && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3 text-[11px] text-slate-500">
                    <span>
                      提示：可先由左側拖曳指定學生至座位表，再執行系統隨機分配，已預排之學生將固定不動。
                    </span>
                  </div>
                )}

                {activeActivityType === 'draw_seat' && (
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs flex-wrap">
                    <div className="flex items-center gap-2 text-slate-700">
                      <span className="font-semibold text-slate-900">輔助抽籤卡設定</span>
                      <span className="text-[11px] text-slate-500">
                        （選填張數，抽中後消耗該張並繼續本輪抽籤）
                      </span>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                      {(
                        [
                          { key: 'friend', label: '同學代抽' },
                          { key: 'teacher', label: '導師代抽' },
                          { key: 'again', label: '重新抽籤' },
                        ] as const
                      ).map(({ key, label }) => (
                        <div
                          key={key}
                          className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200"
                        >
                          <span className="font-medium text-slate-700 whitespace-nowrap">
                            {label}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setSpecialOptionCounts((prev) => ({
                                  ...prev,
                                  [key]: Math.max(0, prev[key] - 1),
                                }))
                              }
                              className="w-5 h-5 rounded bg-white border border-slate-200 text-slate-700 font-bold flex items-center justify-center hover:bg-slate-100 cursor-pointer leading-none"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-mono tabular-nums font-bold text-slate-900">
                              {specialOptionCounts[key]}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setSpecialOptionCounts((prev) => ({
                                  ...prev,
                                  [key]: Math.min(10, prev[key] + 1),
                                }))
                              }
                              className="w-5 h-5 rounded bg-white border border-slate-200 text-slate-700 font-bold flex items-center justify-center hover:bg-slate-100 cursor-pointer leading-none"
                            >
                              +
                            </button>
                            <span className="text-[11px] text-slate-500">張</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 'NUMBERING' && (
              <div className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 mb-2.5 flex items-center justify-between text-xs shrink-0">
                <div className="flex items-center gap-2 font-semibold text-blue-700">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>正在以隨機亂序分配 1 至 {eligibleSeatCount} 號座位編號，請稍候...</span>
                </div>
                <span className="font-mono tabular-nums text-slate-500 font-semibold">
                  進度：{revealedSeatIds.size} / {eligibleSeatCount}
                </span>
              </div>
            )}

            {step === 'AUTO_ASSIGNING' && (
              <div className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 mb-2.5 flex items-center justify-between gap-4 text-xs shrink-0">
                <div className="flex items-center gap-2 font-semibold text-blue-700 min-w-0">
                  <Shuffle className="w-4 h-4 shrink-0 animate-spin" />
                  <span className="truncate">
                    系統正在隨機分配全班座位（已保留導師預排與鎖定座位）...
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono tabular-nums text-slate-600 font-semibold">
                    進度：{autoProgress.current} / {autoProgress.total}
                  </span>
                  <button
                    type="button"
                    onClick={handleCompleteAutoAssignImmediately}
                    className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    直接全部完成
                  </button>
                </div>
              </div>
            )}

            {step === 'COMPLETED' && activeActivityType === 'auto_random' && (
              <div className="w-full mb-2.5 shrink-0">
                <div className="w-full bg-white border border-emerald-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-2.5 text-xs min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                        <span>已完成系統隨機分配</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums text-emerald-700">
                          已入座 {seatedStudentIds.size}/{allStudents.length} 人
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        可直接拖曳下方座位互換微調，或保留原預排學生重新洗牌，確認無誤後套用並建立歷史紀錄。
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={handleBackToAutoSetup}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      返回前置預排
                    </button>
                    <button
                      type="button"
                      onClick={handleRerollAutoRandom}
                      className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>重新隨機分配</span>
                    </button>
                    <button
                      type="button"
                      disabled={isFinishing}
                      onClick={handleApplyAndFinish}
                      className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isFinishing ? '儲存中...' : '確認套用並儲存排位紀錄'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {step === 'DRAWING' && !currentDrawnStudent && !pickingStudent && (
              <div className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 mb-2.5 flex items-center justify-between gap-4 shrink-0 animate-in fade-in duration-150">

                <div className="flex items-center gap-2.5 text-xs text-slate-600 flex-wrap tabular-nums">
                  <span className="font-bold text-slate-900 whitespace-nowrap">
                    {activeActivityType === 'pick_seat' ? '自選座位模式' : '抽座位模式'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>
                    待抽人數：<strong className="font-mono text-blue-700">{unseatedStudents.length}</strong> 人
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>
                    已入座：<strong className="font-mono text-slate-900">{seatedStudentIds.size}</strong> / {allStudents.length} 人
                  </span>
                  {remainingSpecialCards.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>
                        輔助卡：剩餘 <strong className="font-mono text-indigo-700">{remainingSpecialCards.length}</strong> 張
                      </span>
                    </>
                  )}
                  {unseatedStudents.length <= 5 && unseatedStudents.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-semibold text-amber-700">
                        最後倒數：剩餘 {unseatedStudents.length} 位待抽學生
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDrawNextStudent()}
                    disabled={unseatedStudents.length === 0}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-xs rounded-lg shadow-2xs transition-colors active:scale-98 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {seatedStudentIds.size === lockedStudentIds.size
                        ? `開始抽籤（${gameModeLabel}）`
                        : `抽取下一位學生（${gameModeLabel}）`}
                    </span>
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              </div>
            )}

            {activeActivityType === 'pick_seat' && pickingStudent && (
              <div className="w-full bg-blue-600 text-white rounded-xl px-5 py-3 mb-2.5 shadow-sm flex items-center justify-between gap-4 shrink-0 animate-in fade-in duration-150">
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-bold tracking-tight">
                    目前選位學生：{pickingStudent.name}（座號 #{String(pickingStudent.seatNumber).padStart(2, '0')}）
                  </div>
                  <div className="text-xs text-blue-100 mt-0.5">
                    請於下方座位表點選可用空位入座。
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPickingStudent(null);
                    setOverrideSeatConfirm(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold border border-white/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  取消本輪選位
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden select-none">
              <StageSeatingGrid
                seats={lotterySeats}
                students={allStudents}
                excludedSeatIds={excludedSeatIds}
                onToggleExcludeSeat={handleToggleExcludeSeat}
                seatNumberMap={seatNumberMap}
                revealedSeatIds={revealedSeatIds}
                currentDrawnSeatId={currentDrawnSeatId}
                step={step}
                stageScale={stageScale}
                viewPerspective={viewPerspective}
                onTogglePerspective={onToggleViewPerspective}
                onDropStudentToSeat={handleDropStudentToSeat}
                onRemoveStudentFromSeat={handleRemoveStudentFromSeat}
                activityType={activeActivityType}
                pickingStudent={pickingStudent}
                onSelectSeatForStudent={handleSelectSeatForStudent}
                restrictedSeatIds={pickingStudentRestrictedSeatIds}
                onRequestOverrideSeat={(seatId, rowIndex) => {
                  if (pickingStudent) {
                    setOverrideSeatConfirm({
                      seatId,
                      rowIndex,
                      student: pickingStudent,
                    });
                  }
                }}
              />
            </div>
          </div>

          {isStudentSpotlight && currentDrawnStudent && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current);
                setIsStudentSpotlight(false);
              }}
              className="absolute inset-0 z-50 bg-white/98 flex flex-col items-center justify-center p-10 cursor-pointer animate-in fade-in duration-150"
            >
              <div className="text-xs font-bold tracking-wider text-blue-600 uppercase">
                下一位抽籤學生
              </div>
              <h1 className="text-6xl font-bold text-slate-900 mt-3 tracking-tight">
                {currentDrawnStudent.name}
              </h1>
              <div className="flex items-center gap-2 text-slate-600 text-base font-semibold mt-3 tabular-nums">
                <span>座號 #{String(currentDrawnStudent.seatNumber).padStart(2, '0')}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>抽籤方式：{gameModeLabel}</span>
              </div>

              {unseatedStudents.length <= 5 && unseatedStudents.length > 0 && (
                <div className="mt-3 text-xs font-semibold text-amber-700 tabular-nums">
                  剩餘待抽人數：{unseatedStudents.length} 位
                </div>
              )}

              <span className="mt-8 text-xs text-slate-400">
                即將進入抽籤畫面，或點擊任意處立即開始
              </span>
            </div>
          )}

          {step === 'DRAWING' && currentDrawnStudent && !isStudentSpotlight && (
            <div className="absolute inset-0 z-50 bg-white flex flex-col items-center justify-between p-4 animate-in fade-in duration-150">

              <div className="w-full flex items-center justify-between px-4 py-2.5 border border-slate-200 shrink-0 gap-4 bg-slate-50 rounded-xl">
                <div className="flex items-center gap-3 flex-wrap text-xs tabular-nums">
                  {activeActivityType === 'pick_seat' ? (
                    <span className="text-sm font-bold text-slate-900">
                      抽取下一位選位學生
                    </span>
                  ) : (
                    <span className="text-sm font-bold text-slate-900">
                      目前抽籤學生：{currentDrawnStudent.name}（座號 #{String(currentDrawnStudent.seatNumber).padStart(2, '0')}）
                    </span>
                  )}

                  {activeSpecialBadge && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-bold text-indigo-700">{activeSpecialBadge}</span>
                    </>
                  )}

                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-medium text-slate-600">方式：{gameModeLabel}</span>

                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-600">
                    剩餘待抽：{unseatedStudents.length} 位
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveSpecialBadge(null);
                    setCurrentDrawnStudent(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap bg-white shrink-0"
                >
                  取消本次抽籤
                </button>
              </div>

              <div className="flex-1 min-h-0 w-full h-full flex flex-col items-center justify-center overflow-hidden select-none">
                <React.Suspense fallback={<GameLoadingFallback gameMode={gameMode} />}>
                  <GameErrorBoundary
                    key={`${gameMode}-${drawRound}-${currentTargetNumber}`}
                    gameName={gameModeLabel}
                    onRetry={() => setDrawRound((r) => r + 1)}
                    onFallbackDirectDraw={() => handleStudentDrawnFinished(currentTargetNumber)}
                  >
                    {gameMode === 'wheel' && (
                      <LuckyWheelGame
                        availableNumbers={activeGamePoolInfo.numbers}
                        targetNumber={currentTargetNumber}
                        drawRound={drawRound}
                        onFinished={handleStudentDrawnFinished}
                        numberLabelMap={
                          activeActivityType === 'pick_seat'
                            ? studentNumberMaps.numberLabelMap
                            : undefined
                        }
                        activityType={
                          activeActivityType === 'pick_seat' ? 'pick_seat' : 'draw_seat'
                        }
                      />
                    )}

                    {gameMode === 'balloon' && (
                      <BalloonPopGame
                        availableNumbers={activeGamePoolInfo.numbers}
                        targetNumber={currentTargetNumber}
                        drawRound={drawRound}
                        onFinished={handleStudentDrawnFinished}
                        numberLabelMap={
                          activeActivityType === 'pick_seat'
                            ? studentNumberMaps.numberLabelMap
                            : undefined
                        }
                        activityType={
                          activeActivityType === 'pick_seat' ? 'pick_seat' : 'draw_seat'
                        }
                      />
                    )}

                    {gameMode === 'cards' && (
                      <MysteryCardGame
                        availableNumbers={activeGamePoolInfo.numbers}
                        targetNumber={currentTargetNumber}
                        drawRound={drawRound}
                        onFinished={handleStudentDrawnFinished}
                        numberLabelMap={
                          activeActivityType === 'pick_seat'
                            ? studentNumberMaps.numberLabelMap
                            : undefined
                        }
                        activityType={
                          activeActivityType === 'pick_seat' ? 'pick_seat' : 'draw_seat'
                        }
                      />
                    )}
                  </GameErrorBoundary>
                </React.Suspense>
              </div>
            </div>
          )}

          {step === 'COMPLETED' && activeActivityType !== 'auto_random' && (
            <div className="absolute inset-0 z-40 bg-white/96 flex flex-col items-center justify-center p-6 text-center animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-4">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">
                全班座位分配完成
              </h2>
              <p className="text-slate-600 text-sm mt-2 max-w-md leading-relaxed">
                所有學生皆已安排至座位。點擊下方按鈕即可將本次座位表套用至系統，並自動新增一筆歷史排位紀錄。
              </p>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmModalType('reset')}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>重新開始抽籤</span>
                </button>

                <button
                  type="button"
                  disabled={isFinishing}
                  onClick={handleApplyAndFinish}
                  className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm flex items-center gap-2 transition-colors active:scale-98 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isFinishing ? '儲存中...' : '確認套用並儲存排位紀錄'}</span>
                </button>
              </div>
            </div>
          )}

          {overrideSeatConfirm && (
            <div
              className="absolute inset-0 z-[75] bg-slate-900/45 flex items-center justify-center p-4"
              onClick={() => setOverrideSeatConfirm(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 text-left animate-in zoom-in-95 duration-150"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    確認指派座位
                  </h3>
                </div>
                <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                  確定要將【<strong className="text-slate-900">{overrideSeatConfirm.student.name}</strong>】安排至<strong className="text-slate-900">第 {overrideSeatConfirm.rowIndex + 1} 排</strong>此座位嗎？
                </p>

                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOverrideSeatConfirm(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectSeatForStudent(overrideSeatConfirm.seatId)}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer"
                  >
                    確認指派
                  </button>
                </div>
              </div>
            </div>
          )}

          {confirmModalType && (
            <div
              className="absolute inset-0 z-[75] bg-slate-900/45 flex items-center justify-center p-4"
              onClick={() => setConfirmModalType(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 text-left animate-in zoom-in-95 duration-150"
              >
                <h3 className="text-sm font-bold text-slate-900">
                  {confirmModalType === 'earlySave'
                    ? '確認套用並儲存目前座位'
                    : '確認清空並重新開始抽籤'}
                </h3>
                <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
                  {confirmModalType === 'earlySave'
                    ? `目前已入座 ${seatedStudentIds.size} 位學生（尚有 ${unseatedStudents.length} 位未入座）。確認後將套用目前座位至主畫面並建立歷史排位紀錄。`
                    : '重新開始將清除本輪抽籤結果，並返回第一步設定畫面。'}
                </p>

                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmModalType(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmModalType === 'earlySave') {
                        handleApplyAndFinish();
                      } else {
                        initLotteryWorkspace();
                      }
                    }}
                    className={`px-4 py-2 rounded-lg text-white font-semibold text-xs cursor-pointer ${
                      confirmModalType === 'earlySave'
                        ? 'bg-blue-600 hover:bg-blue-700'
                        : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    {confirmModalType === 'earlySave' ? '確認套用並儲存' : '確認重新開始'}
                  </button>
                </div>
              </div>
            </div>
          )}
          {isPresetPickerOpen && canUsePreAssignments && (
            <div
              className="absolute inset-0 z-[80] bg-slate-900/45 flex items-center justify-center p-4"
              onClick={() => setIsPresetPickerOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-lg w-full p-5 text-left animate-in zoom-in-95 duration-150"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                      <BookmarkCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        選擇預先排位紀錄
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        優先順序：排除規則 → 選取之預先排位紀錄 → 標準隨機分配
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPresetPickerOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                    aria-label="關閉視窗"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 space-y-2 max-h-80 overflow-y-auto pr-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPresetId(null);
                      setIsPresetPickerOpen(false);
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      selectedPresetId === null
                        ? 'bg-blue-50 border-blue-400 text-blue-950'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">不套用，純隨機分配</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        僅套用班級排除規則並進行標準隨機分配
                      </div>
                    </div>
                    {selectedPresetId === null && (
                      <Check className="w-4 h-4 text-blue-600 shrink-0" />
                    )}
                  </button>

                  {preAssignmentPresets.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                      目前尚無已儲存的預先排位紀錄，請至「班級設定 → 預先排位設定」新增。
                    </div>
                  ) : (
                    preAssignmentPresets.map((preset) => {
                      const isSelected = selectedPresetId === preset.id;
                      const formattedDate = (() => {
                        const d = new Date(preset.createdAt);
                        if (Number.isNaN(d.getTime())) return preset.createdAt;
                        const pad = (n: number) => String(n).padStart(2, '0');
                        return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
                      })();
                      const previewText = preset.assignments
                        .slice(0, 4)
                        .map((item) => {
                          const st = allStudents.find((s) => s.id === item.studentId);
                          const nameText = st
                            ? `#${String(st.seatNumber).padStart(2, '0')} ${st.name}`
                            : item.studentId;
                          return `${nameText} (${item.row + 1}排${item.col + 1}欄)`;
                        })
                        .join(' · ');

                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setSelectedPresetId(preset.id);
                            setIsPresetPickerOpen(false);
                          }}
                          className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                            isSelected
                              ? 'bg-blue-50 border-blue-400 text-blue-950'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 text-xs font-bold flex-wrap">
                              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="font-mono tabular-nums">{formattedDate}</span>
                              <span className="text-slate-300">·</span>
                              <span className="text-blue-700 tabular-nums">
                                指定 {preset.assignments.length} 位
                              </span>
                              {preset.note && (
                                <>
                                  <span className="text-slate-300">·</span>
                                  <span className="text-slate-700 font-medium truncate">
                                    {preset.note}
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {previewText}
                              {preset.assignments.length > 4
                                ? ` 等共 ${preset.assignments.length} 筆`
                                : ''}
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>按 F8 可隨時開啟或關閉此選擇視窗</span>
                  <button
                    type="button"
                    onClick={() => setIsPresetPickerOpen(false)}
                    className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
