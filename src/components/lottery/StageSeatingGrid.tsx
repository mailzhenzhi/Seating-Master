import React, { useEffect, useRef, useState } from 'react';
import { LotteryActivityType, SeatCell, Student } from '../../types/seating';
import { Lock, Ban, X } from 'lucide-react';

export type LotteryStep =
  | 'SETUP'
  | 'NUMBERING'
  | 'DRAWING'
  | 'AUTO_ASSIGNING'
  | 'COMPLETED';

interface StageSeatingGridProps {
  seats: SeatCell[][];
  students: Student[];
  excludedSeatIds: Set<string>;
  onToggleExcludeSeat?: (seatId: string) => void;
  seatNumberMap: Map<string, number>;
  revealedSeatIds?: Set<string>;
  currentDrawnSeatId: string | null;
  step: LotteryStep;
  stageScale?: number;
  viewPerspective?: 'teacher' | 'student';
  onTogglePerspective?: () => void;
  onDropStudentToSeat?: (studentId: string, targetSeatId: string, sourceSeatId?: string) => void;
  onRemoveStudentFromSeat?: (seatId: string) => void;
  activityType?: LotteryActivityType;
  pickingStudent?: Student | null;
  onSelectSeatForStudent?: (seatId: string) => void;
  restrictedSeatIds?: Set<string>;
  onRequestOverrideSeat?: (seatId: string, rowIndex: number) => void;
}

export const StageSeatingGrid: React.FC<StageSeatingGridProps> = ({
  seats,
  students,
  excludedSeatIds,
  onToggleExcludeSeat,
  seatNumberMap,
  revealedSeatIds,
  currentDrawnSeatId,
  step,
  stageScale = 1.0,
  viewPerspective = 'teacher',
  onTogglePerspective,
  onDropStudentToSeat,
  onRemoveStudentFromSeat,
  activityType = 'draw_seat',
  pickingStudent,
  onSelectSeatForStudent,
  restrictedSeatIds,
  onRequestOverrideSeat,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 920, height: 540 });
  const [dragOverSeatId, setDragOverSeatId] = useState<string | null>(null);

  const studentMap = new Map(students.map((s) => [s.id, s]));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setContainerSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h }
        );
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const rows = Array.isArray(seats) ? seats.length : 0;
  const cols =
    Array.isArray(seats) && seats.length > 0 && Array.isArray(seats[0]) ? seats[0].length : 0;

  if (rows === 0 || cols === 0) {
    return (
      <div
        ref={containerRef}
        className="flex flex-col items-center justify-center w-full h-full overflow-hidden select-none p-9"
      />
    );
  }

  const rowIndices =
    viewPerspective === 'student'
      ? [...Array(rows).keys()]
      : [...Array(rows).keys()].reverse();

  const colIndices =
    viewPerspective === 'student'
      ? [...Array(cols).keys()].reverse()
      : [...Array(cols).keys()];

  const gap = containerSize.width > 1200 ? 10 : rows > 6 || cols > 7 ? 6 : 8;
  const rowLabelRailW = 58;
  const safeMarginX = 48 + rowLabelRailW;
  const safeMarginY = 36;
  const podiumAndFrameH = 68;

  const availW = Math.max(containerSize.width - safeMarginX - (cols - 1) * gap, cols * 44);
  const availH = Math.max(
    containerSize.height - safeMarginY - podiumAndFrameH - (rows - 1) * gap,
    rows * 34
  );

  const autoFitW = Math.max(Math.floor(availW / cols), 44);
  const autoFitH = Math.max(Math.floor(availH / rows), 34);

  const cellW = Math.max(Math.round(autoFitW * stageScale), 42);
  const cellH = Math.max(Math.round(autoFitH * stageScale), 34);
  const isCompact = cellH < 52 || cellW < 64;

  const getFluidStudentNameStyle = (name: string): React.CSSProperties => {
    const len = Math.max(name ? name.trim().length : 1, 1);
    const heightLimit = Math.floor(cellH * 0.32);
    const widthFactor = len <= 2 ? 2.2 : len === 3 ? 3.15 : len === 4 ? 4.1 : len * 0.95;
    const widthLimit = Math.floor((cellW - 10) / widthFactor);
    const fontSize = Math.max(11, Math.min(heightLimit, widthLimit, 34));
    const letterSpacing =
      len <= 2 ? '0.14em' : len === 3 ? '0.06em' : len === 4 ? '-0.01em' : '-0.04em';

    return {
      fontSize: `${fontSize}px`,
      letterSpacing,
      fontWeight: len <= 3 ? 800 : 700,
    };
  };

  const badgeFontSize = Math.max(9, Math.min(Math.floor(cellH * 0.15), Math.floor(cellW * 0.11), 13));
  const centerNumFontSize = Math.max(13, Math.min(Math.floor(cellH * 0.32), Math.floor(cellW * 0.26), 30));

  return (
    <div
      ref={containerRef}
      className={`flex flex-col items-center justify-center w-full h-full select-none p-3 ${
        stageScale > 1.02 ? 'overflow-auto' : 'overflow-hidden'
      }`}
    >

      {viewPerspective === 'student' && (
        <div
          onClick={() => onTogglePerspective && onTogglePerspective()}
          title="點擊切換講台方向（目前：講台在上 · 學生視角）"
          className="flex flex-col items-center mb-1.5 shrink-0 cursor-pointer group pl-14"
        >
          <div className="w-56 sm:w-64 py-1 border border-slate-800 bg-white group-hover:bg-slate-50 rounded-md text-center font-bold text-xs sm:text-sm tracking-[0.25em] text-slate-900 transition-colors">
            講 台
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-medium">
            黑板與講台方向（學生視角 · 第 1 排在前）
          </div>
        </div>
      )}

      <div className="flex items-stretch gap-2 shrink-0">

        <div
          className="grid py-2.5 shrink-0"
          style={{
            gap: `${gap}px`,
            gridTemplateRows: `repeat(${rows}, ${cellH}px)`,
            width: `${rowLabelRailW - 8}px`,
          }}
        >
          {rowIndices.map((r) => (
            <div
              key={`row-label-${r}`}
              className="flex flex-col items-center justify-center rounded-md border text-center px-1 bg-white border-slate-200 text-slate-600"
            >
              <span className="text-[11px] font-bold leading-tight tabular-nums whitespace-nowrap">
                第{r + 1}排
              </span>
            </div>
          ))}
        </div>

        <div
          className="grid p-2.5 bg-white rounded-xl border border-slate-200 shadow-2xs shrink-0"
          style={{
            gap: `${gap}px`,
            gridTemplateColumns: `repeat(${cols}, ${cellW}px)`,
            gridTemplateRows: `repeat(${rows}, ${cellH}px)`,
          }}
        >
          {rowIndices.map((r) =>
            colIndices.map((c) => {
              const cell = seats?.[r]?.[c];
              if (!cell) return null;
              const student = cell.studentId ? studentMap.get(cell.studentId) : null;
              const isExcluded = excludedSeatIds.has(cell.id) || cell.isEmpty || cell.isAisle;
              const assignedNumber = seatNumberMap.get(cell.id);
              const isJustDrawn = currentDrawnSeatId === cell.id;
              const isLockedWithStudent = cell.locked && !!student;
              const isDragOver = dragOverSeatId === cell.id;

              const isNumberRevealed =
                step === 'SETUP'
                  ? false
                  : revealedSeatIds
                  ? revealedSeatIds.has(cell.id)
                  : assignedNumber !== undefined;

              const isClickableInSetup = step === 'SETUP' && !student;
              const canAcceptDrop = !isExcluded && !isLockedWithStudent;

              const isPickingActive =
                step === 'DRAWING' &&
                activityType === 'pick_seat' &&
                !!pickingStudent &&
                !isExcluded &&
                !student &&
                !isLockedWithStudent;

              const isRestrictedForPickSeat =
                isPickingActive && !!restrictedSeatIds?.has(cell.id);

              const isSelectableForPickSeat =
                isPickingActive && !isRestrictedForPickSeat;

              const isFaceDownCard =
                step === 'NUMBERING' && !isExcluded && !student && !isNumberRevealed;

              return (
                <div
                  key={cell.id}
                  draggable={!!student && !isLockedWithStudent && step !== 'AUTO_ASSIGNING'}
                  onDragStart={(e) => {
                    if (!student || isLockedWithStudent || step === 'AUTO_ASSIGNING') {
                      e.preventDefault();
                      return;
                    }
                    e.dataTransfer.setData('text/plain', student.id);
                    e.dataTransfer.setData('application/x-student-id', student.id);
                    e.dataTransfer.setData('application/x-source-seat-id', cell.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (!canAcceptDrop || step === 'AUTO_ASSIGNING') return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverSeatId !== cell.id) {
                      setDragOverSeatId(cell.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverSeatId === cell.id) {
                      setDragOverSeatId(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverSeatId(null);
                    if (!canAcceptDrop || step === 'AUTO_ASSIGNING' || !onDropStudentToSeat) return;
                    const studentId =
                      e.dataTransfer.getData('application/x-student-id') ||
                      e.dataTransfer.getData('text/plain');
                    const sourceSeatId =
                      e.dataTransfer.getData('application/x-source-seat-id') || undefined;
                    if (studentId) {
                      onDropStudentToSeat(studentId, cell.id, sourceSeatId);
                    }
                  }}
                  onClick={() => {
                    if (isSelectableForPickSeat && onSelectSeatForStudent) {
                      onSelectSeatForStudent(cell.id);
                    } else if (isRestrictedForPickSeat && onRequestOverrideSeat) {
                      onRequestOverrideSeat(cell.id, r);
                    } else if (isClickableInSetup && onToggleExcludeSeat) {
                      onToggleExcludeSeat(cell.id);
                    }
                  }}
                  title={
                    isSelectableForPickSeat
                      ? `點擊安排【${pickingStudent?.name}】入座此位置`
                      : undefined
                  }
                  style={{
                    width: `${cellW}px`,
                    height: `${cellH}px`,
                    transform: isFaceDownCard ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    transition:
                      'transform 500ms cubic-bezier(0.34, 1.25, 0.64, 1), background-color 180ms, border-color 180ms',
                  }}
                  className={`
                    rounded-lg relative flex flex-col items-center justify-between px-1.5 pt-1.5 pb-1
                    ${isClickableInSetup ? 'cursor-pointer hover:border-blue-400 hover:bg-blue-50/30' : ''}
                    ${student && !isLockedWithStudent ? 'cursor-grab active:cursor-grabbing' : ''}
                    ${
                      isSelectableForPickSeat
                        ? 'ring-2 ring-blue-500 bg-blue-50/70 border border-blue-500 hover:bg-blue-100/70 hover:scale-[1.03] z-20 shadow-sm cursor-pointer'
                        : isRestrictedForPickSeat
                        ? 'bg-slate-200/80 border border-slate-300 text-slate-400 cursor-pointer'
                        : isDragOver
                        ? 'ring-2 ring-blue-500 bg-blue-50 border border-blue-500 scale-[1.03] z-20'
                        : isJustDrawn
                        ? 'ring-3 ring-blue-500 bg-blue-600 text-white shadow-md scale-[1.04] z-20'
                        : isExcluded
                        ? 'bg-slate-50 border border-dashed border-slate-300 text-slate-400'
                        : isLockedWithStudent
                        ? 'bg-amber-50/40 border border-amber-300 text-slate-900'
                        : student
                        ? 'bg-white border border-emerald-400 text-slate-900'
                        : isFaceDownCard
                        ? 'bg-slate-800 border border-slate-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }
                  `}
                >
                  {isFaceDownCard ? (
                    <div
                      style={{ transform: 'rotateY(180deg)' }}
                      className="w-full h-full flex flex-col items-center justify-center"
                    >
                      <div
                        style={{
                          width: `${Math.max(22, Math.min(Math.floor(cellH * 0.36), 36))}px`,
                          height: `${Math.max(22, Math.min(Math.floor(cellH * 0.36), 36))}px`,
                        }}
                        className="rounded-full border border-blue-300/60 bg-white/10 flex items-center justify-center"
                      >
                        <span
                          style={{ fontSize: `${Math.max(12, Math.floor(cellH * 0.2))}px` }}
                          className="text-blue-200 font-bold"
                        >
                          ?
                        </span>
                      </div>
                      {!isCompact && (
                        <span
                          style={{ fontSize: `${badgeFontSize}px` }}
                          className="text-slate-300 font-medium mt-1"
                        >
                          待翻牌
                        </span>
                      )}
                    </div>
                  ) : (
                    <>

                      <div className="w-full flex items-center justify-between leading-none">
                        <div className="flex items-center gap-1">
                          {student ? (
                            <span
                              style={{ fontSize: `${badgeFontSize}px` }}
                              className={`font-mono tabular-nums font-semibold px-1 py-0.5 rounded ${
                                isJustDrawn
                                  ? 'bg-white/20 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              #{String(student.seatNumber).padStart(2, '0')}
                            </span>
                          ) : (
                            <span
                              style={{ fontSize: `${Math.max(9, badgeFontSize - 1)}px` }}
                              className="text-slate-400 font-mono tabular-nums"
                            >
                              R{r + 1}C{c + 1}
                            </span>
                          )}

                          {assignedNumber && isNumberRevealed && !isSelectableForPickSeat && !isRestrictedForPickSeat && (
                            <span
                              style={{ fontSize: `${badgeFontSize}px` }}
                              className={`font-bold px-1 py-0.5 rounded tabular-nums ${
                                isJustDrawn
                                  ? 'bg-blue-800 text-white'
                                  : student
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                            >
                              {assignedNumber}號
                            </span>
                          )}
                        </div>

                        {isLockedWithStudent ? (
                          <span
                            className="flex items-center text-amber-600 p-0.5 rounded"
                            title="原座位表已鎖定此座位"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        ) : student && onRemoveStudentFromSeat ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveStudentFromSeat(cell.id);
                            }}
                            className="p-0.5 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="移回待抽學生名單"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        ) : isExcluded ? (
                          <span className="flex items-center text-slate-400">
                            <Ban className="w-3 h-3" />
                          </span>
                        ) : null}
                      </div>

                      <div className="flex-1 flex flex-col items-center justify-center text-center w-full overflow-hidden">
                        {student ? (
                          <div
                            style={getFluidStudentNameStyle(student.name)}
                            className={`truncate max-w-full px-0.5 leading-snug ${
                              isJustDrawn ? 'text-white' : 'text-slate-900'
                            }`}
                          >
                            {student.name}
                          </div>
                        ) : isExcluded ? (
                          <span
                            style={{ fontSize: `${Math.max(11, badgeFontSize + 1)}px` }}
                            className="text-slate-400 font-medium"
                          >
                            {cell.isAisle ? '走道' : '不坐人'}
                          </span>
                        ) : isRestrictedForPickSeat ? (
                          <span className="text-slate-400 select-none text-xs font-medium">
                            —
                          </span>
                        ) : isSelectableForPickSeat ? (
                          <div className="flex flex-col items-center justify-center animate-bounce">
                            <span
                              style={{ fontSize: `${centerNumFontSize}px` }}
                              className="font-extrabold text-blue-700 leading-none font-mono tabular-nums"
                            >
                              {assignedNumber ? `${assignedNumber} 號` : `R${r + 1}C${c + 1}`}
                            </span>
                          </div>
                        ) : assignedNumber && isNumberRevealed ? (
                          <div className="flex flex-col items-center">
                            <span
                              style={{ fontSize: `${centerNumFontSize}px` }}
                              className="font-extrabold text-blue-700 leading-none font-mono tabular-nums"
                            >
                              {assignedNumber} 號
                            </span>
                          </div>
                        ) : (
                          <span
                            style={{ fontSize: `${Math.max(11, badgeFontSize + 1)}px` }}
                            className="text-slate-400 font-medium"
                          >
                            空位
                          </span>
                        )}
                      </div>

                      <div
                        className={`w-full h-1 rounded-full shrink-0 ${
                          isJustDrawn
                            ? 'bg-white'
                            : isLockedWithStudent
                            ? 'bg-amber-400'
                            : student
                            ? 'bg-emerald-500'
                            : isRestrictedForPickSeat
                            ? 'bg-slate-300'
                            : isSelectableForPickSeat
                            ? 'bg-blue-500'
                            : isExcluded
                            ? 'bg-transparent'
                            : assignedNumber && isNumberRevealed
                            ? 'bg-blue-400'
                            : 'bg-slate-100'
                        }`}
                      />
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {viewPerspective === 'teacher' && (
        <div
          onClick={() => onTogglePerspective && onTogglePerspective()}
          title="點擊切換講台方向（目前：講台在下 · 導師視角）"
          className="flex flex-col items-center mt-1.5 shrink-0 cursor-pointer group pl-14"
        >
          <div className="text-[11px] text-slate-400 mb-0.5 font-medium">
            講台與黑板方向（導師視角 · 第 1 排在下）
          </div>
          <div className="w-56 sm:w-64 py-1 border border-slate-800 bg-white group-hover:bg-slate-50 rounded-md text-center font-bold text-xs sm:text-sm tracking-[0.25em] text-slate-900 transition-colors">
            講 台
          </div>
        </div>
      )}
    </div>
  );
};
