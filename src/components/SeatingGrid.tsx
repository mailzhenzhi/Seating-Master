import React, { useState, useEffect } from 'react';
import {
  Lock,
  Unlock,
  ArrowLeftRight,
  Plus,
  Search,
  Users,
  UserX,
  UserMinus,
  X,
  Grid,
  ArrowUpDown,
  Maximize2,
  Minus,
  ZoomIn,
} from 'lucide-react';
import { ClassData, SeatCell, Student } from '../types/seating';

interface SeatingGridProps {
  classData: ClassData;
  viewPerspective: 'teacher' | 'student';
  zoom: number;
  showGenderColors: boolean;
  onUpdateSeats: (newSeats: SeatCell[][]) => void;
  onUnseatStudent: (studentId: string) => void;
  onOpenStudentListModal?: () => void;
  onTogglePerspective?: () => void;
  onOpenClassSettings?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomReset?: () => void;
}

export const SeatingGrid: React.FC<SeatingGridProps> = ({
  classData,
  viewPerspective,
  zoom,
  showGenderColors,
  onUpdateSeats,
  onUnseatStudent,
  onOpenStudentListModal,
  onTogglePerspective,
  onOpenClassSettings,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}) => {
  const { rows, cols, seats, students, cadres } = classData;

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'unseated' | 'seated'>('all');
  const [selectedStudentForPlacement, setSelectedStudentForPlacement] = useState<string | null>(null);

  const [draggedStudentId, setDraggedStudentId] = useState<string | null>(null);
  const [dragOverCell, setDragOverCell] = useState<{ r: number; c: number } | null>(null);

  const [swapMode, setSwapMode] = useState(false);
  const [swapSelectedCell, setSwapSelectedCell] = useState<{ r: number; c: number } | null>(null);

  const [isCanvasMaximized, setIsCanvasMaximized] = useState(false);
  const [maximizedZoom, setMaximizedZoom] = useState<number>(1.0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCanvasMaximized) {
        setIsCanvasMaximized(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCanvasMaximized]);

  const studentMap = new Map<string, Student>();
  students.forEach((s) => studentMap.set(s.id, s));

  const cadreMap = new Map<string, string>();
  cadres.forEach((c) => {
    const studentIds = c.studentIds && c.studentIds.length > 0 ? c.studentIds : (c.studentId ? [c.studentId] : []);
    studentIds.forEach((sid) => {
      const existing = cadreMap.get(sid);
      if (existing) {
        cadreMap.set(sid, `${existing}、${c.title}`);
      } else {
        cadreMap.set(sid, c.title);
      }
    });
  });

  const seatedStudentMap = new Map<string, { r: number; c: number }>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (seats[r][c].studentId) {
        seatedStudentMap.set(seats[r][c].studentId!, { r, c });
      }
    }
  }

  const unseatedCount = students.filter((s) => !seatedStudentMap.has(s.id)).length;
  const seatedCount = seatedStudentMap.size;

  const filteredStudents = students.filter((s) => {
    const isSeated = seatedStudentMap.has(s.id);
    if (filterMode === 'unseated' && isSeated) return false;
    if (filterMode === 'seated' && !isSeated) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchName = s.name.toLowerCase().includes(q);
      const matchNo = String(s.seatNumber).includes(q);
      return matchName || matchNo;
    }
    return true;
  });

  const handleCellClick = (r: number, c: number) => {
    const cell = seats[r][c];

    if (swapMode) {
      if (!swapSelectedCell) {
        if (!cell.isAisle && !cell.isEmpty) {
          if (cell.locked) {
            alert('此座位已被鎖定，無法進行對調！');
            return;
          }
          setSwapSelectedCell({ r, c });
        }
      } else {
        const { r: r1, c: c1 } = swapSelectedCell;
        if (seats[r1][c1].locked || cell.locked) {
          alert('選取的座位包含已鎖定項目，無法進行對調！');
          setSwapSelectedCell(null);
          setSwapMode(false);
          return;
        }
        const newSeats = seats.map((row) => row.map((item) => ({ ...item })));
        const temp = newSeats[r1][c1].studentId;
        newSeats[r1][c1].studentId = newSeats[r][c].studentId;
        newSeats[r][c].studentId = temp;
        onUpdateSeats(newSeats);
        setSwapSelectedCell(null);
        setSwapMode(false);
      }
      return;
    }

    if (selectedStudentForPlacement) {
      if (!cell.isAisle && !cell.isEmpty) {
        if (cell.locked) {
          alert('目標座位已鎖定，無法更動！');
          return;
        }
        const prevPos = seatedStudentMap.get(selectedStudentForPlacement);
        if (prevPos && seats[prevPos.r][prevPos.c].locked) {
          alert('來源座位已被鎖定，無法移動該學生！');
          setSelectedStudentForPlacement(null);
          return;
        }
        const newSeats = seats.map((row) => row.map((item) => ({ ...item })));
        if (prevPos) {
          newSeats[prevPos.r][prevPos.c].studentId = cell.studentId;
        }
        newSeats[r][c].studentId = selectedStudentForPlacement;
        onUpdateSeats(newSeats);
        setSelectedStudentForPlacement(null);
      }
    }
  };

  const handleToggleLock = (r: number, c: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSeats = seats.map((row) => row.map((cell) => ({ ...cell })));
    newSeats[r][c].locked = !newSeats[r][c].locked;
    onUpdateSeats(newSeats);
  };

  const handleToggleAisle = (r: number, c: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSeats = seats.map((row) => row.map((cell) => ({ ...cell })));
    if (newSeats[r][c].locked) {
      alert('該座位已鎖定，無法更動！');
      return;
    }
    newSeats[r][c].isAisle = !newSeats[r][c].isAisle;
    newSeats[r][c].isEmpty = false;
    newSeats[r][c].studentId = null;
    onUpdateSeats(newSeats);
  };

  const handleToggleEmpty = (r: number, c: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSeats = seats.map((row) => row.map((cell) => ({ ...cell })));
    if (newSeats[r][c].locked) {
      alert('該座位已鎖定，無法更動！');
      return;
    }
    newSeats[r][c].isEmpty = !newSeats[r][c].isEmpty;
    newSeats[r][c].isAisle = false;
    newSeats[r][c].studentId = null;
    onUpdateSeats(newSeats);
  };

  const handleDragStart = (studentId: string, e: React.DragEvent) => {
    const pos = seatedStudentMap.get(studentId);
    if (pos && seats[pos.r][pos.c].locked) {
      e.preventDefault();
      alert('該學生座位已鎖定，無法拖曳移動！');
      return;
    }
    setDraggedStudentId(studentId);
    e.dataTransfer.setData('text/plain', studentId);
  };

  const handleDropOnCell = (targetR: number, targetC: number, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverCell(null);
    const incomingStudentId = e.dataTransfer.getData('text/plain') || draggedStudentId;
    if (!incomingStudentId) return;

    const newSeats = seats.map((row) => row.map((cell) => ({ ...cell })));
    const targetCell = newSeats[targetR][targetC];

    if (targetCell.isAisle || targetCell.isEmpty) return;

    if (targetCell.locked) {
      alert('目標座位已鎖定，無法放入或更動學生！');
      setDraggedStudentId(null);
      return;
    }

    const prevPos = seatedStudentMap.get(incomingStudentId);
    if (prevPos && seats[prevPos.r][prevPos.c].locked) {
      alert('來源座位已被鎖定，無法移動該學生！');
      setDraggedStudentId(null);
      return;
    }

    const currentStudentAtTarget = targetCell.studentId;

    if (prevPos) {
      newSeats[prevPos.r][prevPos.c].studentId = currentStudentAtTarget;
      newSeats[targetR][targetC].studentId = incomingStudentId;
    } else {
      newSeats[targetR][targetC].studentId = incomingStudentId;
    }

    onUpdateSeats(newSeats);
    setDraggedStudentId(null);
  };

  const rowIndices = viewPerspective === 'student'
    ? [...Array(rows).keys()]
    : [...Array(rows).keys()].reverse();

  const colIndices = viewPerspective === 'student'
    ? [...Array(cols).keys()].reverse()
    : [...Array(cols).keys()];

  const getCellSizeClass = () => {
    if (cols <= 5) {
      return {
        widthClass: 'w-[105px]',
        heightClass: 'h-[76px]',
      };
    }
    if (cols === 6) {
      return {
        widthClass: 'w-[96px]',
        heightClass: 'h-[70px]',
      };
    }
    if (cols === 7) {
      return {
        widthClass: 'w-[86px]',
        heightClass: 'h-[64px]',
      };
    }
    return {
      widthClass: 'w-[78px]',
      heightClass: 'h-[58px]',
    };
  };

  const renderMatrixGrid = (isMaximizedView = false) => {
    const { widthClass, heightClass } = getCellSizeClass();

    const getGridStudentNameClass = (name: string): string => {
      const len = name ? name.trim().length : 0;
      if (len <= 2) {
        return isMaximizedView
          ? 'text-base sm:text-lg md:text-xl lg:text-2xl xl:text-3xl 2xl:text-4xl font-black tracking-widest'
          : 'text-base font-black tracking-widest';
      }
      if (len === 3) {
        return isMaximizedView
          ? 'text-sm sm:text-base md:text-lg lg:text-xl xl:text-2xl 2xl:text-3xl font-black tracking-wide'
          : 'text-sm font-bold tracking-wide';
      }
      if (len === 4) {
        return isMaximizedView
          ? 'text-xs sm:text-sm md:text-base lg:text-lg xl:text-xl 2xl:text-2xl font-bold tracking-tight'
          : 'text-xs font-bold tracking-tight';
      }
      return isMaximizedView
        ? 'text-[11px] sm:text-xs md:text-sm lg:text-base xl:text-lg 2xl:text-xl font-semibold tracking-tighter'
        : 'text-[11px] font-semibold tracking-tighter';
    };

    return (
      <div
        className={`flex flex-col items-center shrink-0 my-auto ${
          isMaximizedView
            ? 'w-full h-full justify-between gap-1.5 overflow-hidden'
            : 'gap-2.5 max-w-full'
        }`}
      >

        {viewPerspective === 'student' && (
          <div
            onClick={() => onTogglePerspective && onTogglePerspective()}
            title="點擊可快速對調講台方向 (目前：講台在上·學生視角)"
            className="flex flex-col items-center cursor-pointer group shrink-0 select-none"
          >
            <div
              className={`${
                isMaximizedView
                  ? 'px-8 sm:px-14 lg:px-20 py-1 sm:py-1.5 text-xs sm:text-sm lg:text-base border-2'
                  : 'w-48 py-1 text-xs border-2'
              } border-slate-800 bg-white group-hover:bg-blue-50 rounded-lg shadow-xs text-center font-extrabold tracking-widest text-slate-800 flex items-center justify-center gap-2 transition-colors`}
            >
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              講 台 (點擊對調方向)
              <span className="w-2 h-2 rounded-full bg-blue-600" />
            </div>
            <div className={`${isMaximizedView ? 'text-[11px]' : 'text-[10px]'} text-slate-400 mt-0.5 font-medium`}>
              ▲ 黑板與講台方向 (學生視角·前方講台·點擊可對調方向)
            </div>
          </div>
        )}

        <div
          className={`grid ${
            isMaximizedView
              ? 'gap-1.5 sm:gap-2 lg:gap-3 p-2 sm:p-3 lg:p-4 bg-white/95 backdrop-blur-xs rounded-2xl border border-slate-200/90 shadow-lg w-full flex-1 max-h-[calc(100vh-85px)] overflow-hidden items-stretch'
              : 'gap-2 lg:gap-3 xl:gap-4 p-3 lg:p-5 xl:p-7 bg-white/95 backdrop-blur-xs rounded-2xl border border-slate-200 shadow-md max-w-full overflow-hidden'
          }`}
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            ...(isMaximizedView ? { gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` } : {}),
          }}
        >
          {rowIndices.map((r) =>
            colIndices.map((c) => {
              const cell = seats[r][c];
              const student = cell.studentId ? studentMap.get(cell.studentId) : null;
              const isDragOver = dragOverCell?.r === r && dragOverCell?.c === c;
              const isSwapTarget = swapSelectedCell?.r === r && swapSelectedCell?.c === c;

              if (cell.isAisle) {
                return (
                  <div
                    key={cell.id}
                    onClick={(e) => handleToggleAisle(r, c, e)}
                    title="點擊恢復為一般座位"
                    className={`${
                      isMaximizedView ? 'w-full h-full min-h-0 min-w-0' : `${widthClass} ${heightClass}`
                    } rounded-xl border border-dashed border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 flex flex-col items-center justify-center transition-colors cursor-pointer group`}
                  >
                    <span className={`${isMaximizedView ? 'text-xs sm:text-sm lg:text-base' : 'text-xs lg:text-sm'} font-medium text-slate-300 group-hover:text-slate-500 font-mono`}>
                      走道
                    </span>
                    <span className={`${isMaximizedView ? 'text-[10px]' : 'text-[10px]'} text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity`}>
                      點擊恢復
                    </span>
                  </div>
                );
              }

              if (cell.isEmpty) {
                return (
                  <div
                    key={cell.id}
                    onClick={(e) => handleToggleEmpty(r, c, e)}
                    title="點擊恢復為一般座位"
                    className={`${
                      isMaximizedView ? 'w-full h-full min-h-0 min-w-0' : `${widthClass} ${heightClass}`
                    } rounded-xl border border-dashed border-slate-300 bg-slate-100/60 hover:bg-slate-200/60 flex flex-col items-center justify-center transition-colors cursor-pointer group`}
                  >
                    <span className={`${isMaximizedView ? 'text-xs sm:text-sm lg:text-base' : 'text-xs lg:text-sm'} font-semibold text-slate-400 group-hover:text-slate-600`}>
                      預留空位
                    </span>
                    <span className={`${isMaximizedView ? 'text-[10px]' : 'text-[10px]'} text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity`}>
                      點擊恢復
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={cell.id}
                  onClick={() => handleCellClick(r, c)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCell({ r, c });
                  }}
                  onDragLeave={() => setDragOverCell(null)}
                  onDrop={(e) => handleDropOnCell(r, c, e)}
                  className={`${
                    isMaximizedView
                      ? 'w-full h-full min-h-0 min-w-0 p-1 sm:p-1.5 lg:p-2'
                      : `${widthClass} ${heightClass} px-2 pt-1.5 pb-1`
                  } rounded-xl border flex flex-col justify-between transition-all relative group cursor-pointer overflow-hidden ${
                    isSwapTarget
                      ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-500 ring-offset-2'
                      : isDragOver
                      ? 'border-blue-500 bg-blue-50/70 shadow-md'
                      : selectedStudentForPlacement
                      ? 'border-blue-300 bg-white hover:bg-blue-50/40 hover:border-blue-500'
                      : student
                      ? 'border-slate-200 bg-white hover:border-slate-400 hover:shadow-xs'
                      : 'border-slate-200/80 bg-white/70 hover:border-blue-300'
                  }`}
                >

                  <div className="flex items-center justify-between text-[11px] leading-tight shrink-0">
                    <div className="flex items-center gap-1">
                      {student ? (
                        <span className={`font-mono font-bold text-slate-800 bg-slate-100 px-1 py-0.5 rounded ${isMaximizedView ? 'text-[10px] sm:text-xs lg:text-sm' : 'text-[11px]'}`}>
                          #{String(student.seatNumber).padStart(2, '0')}
                        </span>
                      ) : (
                        <span className={`${isMaximizedView ? 'text-[10px] sm:text-xs' : 'text-[10px]'} font-mono text-slate-300`}>
                          R{r + 1}C{c + 1}
                        </span>
                      )}

                      {showGenderColors && student && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            student.gender === 'M' ? 'bg-blue-500' : 'bg-rose-400'
                          }`}
                        />
                      )}
                    </div>

                    <button
                      onClick={(e) => handleToggleLock(r, c, e)}
                      title={cell.locked ? '已鎖定此座位' : '點擊鎖定此位置'}
                      className={`p-0.5 rounded transition-colors ${
                        cell.locked
                          ? 'text-amber-600 bg-amber-50'
                          : 'text-slate-300 hover:text-slate-600 opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {cell.locked ? (
                        <Lock className={isMaximizedView ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
                      ) : (
                        <Unlock className={isMaximizedView ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
                      )}
                    </button>
                  </div>

                  <div
                    draggable={!!student}
                    onDragStart={(e) => student && handleDragStart(student.id, e)}
                    className="flex-1 flex flex-col justify-center items-center text-center cursor-grab active:cursor-grabbing w-full py-0.5 overflow-hidden min-h-0"
                  >
                    {student ? (
                      <div className={`${getGridStudentNameClass(student.name)} text-slate-900 truncate max-w-full px-0.5 leading-snug select-none`}>
                        {student.name}
                      </div>
                    ) : (
                      <div className="flex items-center justify-center w-full select-none">
                        <span className={`${isMaximizedView ? 'text-xs sm:text-sm' : 'text-[11px]'} text-slate-400 font-medium whitespace-nowrap text-center block select-none`}>
                          {selectedStudentForPlacement ? '點擊排入' : '（空位）'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end text-[10px] h-3.5 shrink-0 overflow-hidden">
                    {student ? (
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center">
                        <button
                          disabled={cell.locked}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (cell.locked) {
                              alert('此座位已被鎖定，請先點擊右上角解鎖圖示再移出學生！');
                              return;
                            }
                            onUnseatStudent(student.id);
                          }}
                          title={cell.locked ? '座位已鎖定，請先解鎖' : '移回左側名單'}
                          className={`inline-flex items-center gap-0.5 text-[10px] px-1 py-0.5 rounded transition-colors whitespace-nowrap font-medium border ${
                            cell.locked
                              ? 'text-slate-300 border-slate-200 cursor-not-allowed'
                              : 'text-rose-500 hover:text-rose-700 hover:bg-rose-50 border-rose-200/60'
                          }`}
                        >
                          <UserMinus className="w-2.5 h-2.5 shrink-0" />
                          <span className="whitespace-nowrap">移出</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-nowrap">
                        <button
                          onClick={(e) => handleToggleAisle(r, c, e)}
                          title="設為走道"
                          className="text-[10px] text-slate-400 hover:text-slate-700 px-1 py-0.5 rounded hover:bg-slate-100 whitespace-nowrap font-medium"
                        >
                          走道
                        </button>
                        <button
                          onClick={(e) => handleToggleEmpty(r, c, e)}
                          title="設為保留空位"
                          className="text-[10px] text-slate-400 hover:text-slate-700 px-1 py-0.5 rounded hover:bg-slate-100 whitespace-nowrap font-medium"
                        >
                          停用
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {viewPerspective === 'teacher' && (
          <div
            onClick={() => onTogglePerspective && onTogglePerspective()}
            title="點擊可快速對調講台方向 (目前：講台在下·導師視角)"
            className="flex flex-col items-center cursor-pointer group shrink-0 select-none"
          >
            <div className={`${isMaximizedView ? 'text-[11px]' : 'text-[10px]'} text-slate-400 mb-0.5 font-medium`}>
              ▼ 講台與黑板方向 (導師視角·講台在下方·點擊可對調方向)
            </div>
            <div
              className={`${
                isMaximizedView
                  ? 'px-8 sm:px-14 lg:px-20 py-1 sm:py-1.5 text-xs sm:text-sm lg:text-base border-2'
                  : 'w-56 py-1 text-xs border-2'
              } border-slate-800 bg-white group-hover:bg-slate-50 rounded-lg shadow-xs text-center font-extrabold tracking-widest text-slate-800 flex items-center justify-center gap-2 transition-colors`}
            >
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              講 台 (點擊對調方向)
              <span className="w-2 h-2 rounded-full bg-blue-600" />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-[#F8F9FA] select-none relative">

      <div className="w-full md:w-72 lg:w-80 xl:w-96 2xl:w-[420px] bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0 max-h-[35vh] md:max-h-full">

        <div className="p-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <span className="font-bold text-xs text-slate-900">學生名單</span>
            <span className="text-[11px] font-mono text-slate-500">
              ({students.length}人)
            </span>
          </div>

          {onOpenStudentListModal && (
            <button
              onClick={onOpenStudentListModal}
              className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 hover:bg-blue-50 px-2 py-1 rounded transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              名單管理
            </button>
          )}
        </div>

        <div className="p-2 border-b border-slate-100">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋座號或學生姓名..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-1 mt-2 bg-slate-100 p-0.5 rounded-lg text-xs">
            <button
              onClick={() => setFilterMode('all')}
              className={`flex-1 py-1 rounded text-center font-medium transition-colors ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              全部 ({students.length})
            </button>
            <button
              onClick={() => setFilterMode('unseated')}
              className={`flex-1 py-1 rounded text-center font-medium transition-colors ${
                filterMode === 'unseated'
                  ? 'bg-white text-blue-700 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              待分配 ({unseatedCount})
            </button>
            <button
              onClick={() => setFilterMode('seated')}
              className={`flex-1 py-1 rounded text-center font-medium transition-colors ${
                filterMode === 'seated'
                  ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              已入座 ({seatedCount})
            </button>
          </div>
        </div>

        {selectedStudentForPlacement && (
          <div className="px-3 py-2 bg-blue-50 border-b border-blue-100 text-xs text-blue-900 flex items-center justify-between">
            <span className="font-semibold">
              已選取【{studentMap.get(selectedStudentForPlacement)?.name}】，請在右側點擊座位放入
            </span>
            <button
              onClick={() => setSelectedStudentForPlacement(null)}
              className="text-blue-500 hover:text-blue-700 text-xs"
            >
              取消
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {filteredStudents.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-2">
              <UserX className="w-6 h-6 mx-auto text-slate-300" />
              {students.length === 0 ? (
                <div>
                  目前班級尚未建立學生名單。<br />
                  請點擊右上角「名單管理」新增或匯入。
                </div>
              ) : (
                <div>查無符合搜尋條件之學生。</div>
              )}
            </div>
          ) : (
            filteredStudents.map((student) => {
              const isSeated = seatedStudentMap.has(student.id);
              const seatPos = seatedStudentMap.get(student.id);
              const cadreTitle = cadreMap.get(student.id);
              const isSelected = selectedStudentForPlacement === student.id;

              return (
                <div
                  key={student.id}
                  draggable
                  onDragStart={(e) => handleDragStart(student.id, e)}
                  onClick={() => {
                    setSelectedStudentForPlacement(
                      isSelected ? null : student.id
                    );
                  }}
                  className={`p-2.5 rounded-lg border transition-all cursor-grab active:cursor-grabbing flex items-center justify-between group ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-500'
                      : isSeated
                      ? 'border-slate-200 bg-white hover:border-slate-300'
                      : 'border-blue-200 bg-blue-50/20 hover:border-blue-400'
                  }`}
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">

                    <span className="w-7 h-7 rounded-md bg-slate-100 font-mono font-bold text-slate-800 text-xs flex items-center justify-center shrink-0">
                      {String(student.seatNumber).padStart(2, '0')}
                    </span>

                    <div className="overflow-hidden">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-slate-900 truncate">
                          {student.name}
                        </span>

                        {showGenderColors && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              student.gender === 'M' ? 'bg-blue-500' : 'bg-rose-400'
                            }`}
                          />
                        )}

                        {cadreTitle && (
                          <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-1 rounded shrink-0">
                            {cadreTitle}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 text-xs">
                    {isSeated ? (
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                          第{seatPos!.r + 1}排第{seatPos!.c + 1}列
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnseatStudent(student.id);
                          }}
                          title="移出座位 (回到待分配)"
                          className="text-slate-300 hover:text-rose-600 p-0.5 rounded hover:bg-rose-50"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                        待安排
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 text-center">
          直接按住拖曳或點選學生排入右側座位
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2 bg-white border-b border-slate-200 shrink-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">

            <button
              type="button"
              onClick={() => onOpenClassSettings && onOpenClassSettings()}
              title="修改教室排欄矩陣維度"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 transition-colors cursor-pointer shadow-2xs group"
            >
              <Grid className="w-3.5 h-3.5 text-blue-600 group-hover:scale-110 transition-transform" />
              <span className="font-medium text-slate-600">矩陣配置：</span>
              <span className="font-mono font-bold text-blue-700">
                {rows} 排 × {cols} 欄
              </span>
            </button>

            <span className="text-slate-300 hidden sm:inline">·</span>

            <button
              type="button"
              onClick={() => onTogglePerspective && onTogglePerspective()}
              title="單鍵快速切換檢視方向 (講台在上 / 講台在下)"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 transition-colors cursor-pointer shadow-2xs group"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-indigo-600 group-hover:scale-110 transition-transform" />
              <span className="font-medium text-slate-600">檢視方向：</span>
              <strong className="text-indigo-700">
                {viewPerspective === 'student' ? '講台在上 (學生視角)' : '講台在下 (導師視角)'}
              </strong>
            </button>
            <span className="text-slate-300 hidden sm:inline">·</span>

            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-0.5">
              <span className="text-[11px] font-semibold text-slate-500 pl-1.5 pr-0.5 flex items-center gap-1">
                <ZoomIn className="w-3.5 h-3.5 text-blue-600" />
                <span>縮放：</span>
              </span>
              <button
                type="button"
                onClick={onZoomOut}
                title="縮小座位表 (快速鍵 -)"
                className="w-6 h-6 flex items-center justify-center rounded bg-white hover:bg-slate-200 text-slate-700 font-bold border border-slate-200 shadow-2xs transition-colors cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onZoomReset}
                title="點擊重設為 100% 原始大小"
                className="px-1.5 py-0.5 text-xs font-mono font-black text-slate-800 hover:text-blue-600 transition-colors cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={onZoomIn}
                title="放大座位表 (無上限！可依教室投影需求無限放大)"
                className="w-6 h-6 flex items-center justify-center rounded bg-white hover:bg-slate-200 text-slate-700 font-bold border border-slate-200 shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              onClick={() => {
                setSwapMode(!swapMode);
                setSwapSelectedCell(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                swapMode
                  ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-300'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>
                {swapMode
                  ? swapSelectedCell
                    ? '請點擊第二個座位進行對調'
                    : '請點擊第一個要對調的座位'
                  : '兩學生對調模式'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsCanvasMaximized(true)}
              title="點一下放大座位表，全畫面專注展示座位表（可自由調整講台方向）"
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>全螢幕放大座位表</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden p-2 md:p-4 flex flex-col items-center justify-center min-h-0 min-w-0 select-none">
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'center center',
              transition: 'transform 0.12s ease-out',
            }}
            className="shrink-0 flex flex-col items-center justify-center"
          >
            {renderMatrixGrid(false)}
          </div>
        </div>
      </div>

      {isCanvasMaximized && (
        <div className="fixed inset-0 z-50 bg-[#F8F9FA] flex flex-col select-none animate-in fade-in duration-150 overflow-hidden">

          <div className="w-full px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between shadow-2xs shrink-0 z-20">

            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-800 text-sm sm:text-base flex items-center gap-1.5">
                <Maximize2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{classData.name}</span>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200 hidden sm:inline">
                全螢幕座位表
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">

              <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-0.5">
                <span className="text-xs font-semibold text-slate-600 pl-2 pr-0.5 flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5 text-blue-600" />
                  <span className="hidden sm:inline">大小：</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMaximizedZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(1))))}
                  title="縮小座位表"
                  className="w-7 h-7 flex items-center justify-center rounded bg-white hover:bg-slate-200 text-slate-800 font-bold shadow-2xs border border-slate-200 transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMaximizedZoom(1.0)}
                  title="點擊重設為 100% 原始大小"
                  className="px-2 py-0.5 text-xs font-mono font-black text-slate-900 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  {Math.round(maximizedZoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setMaximizedZoom((z) => Number((z + 0.1).toFixed(1)))}
                  title="放大座位表 (無上限！)"
                  className="w-7 h-7 flex items-center justify-center rounded bg-white hover:bg-slate-200 text-slate-800 font-bold shadow-2xs border border-slate-200 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onTogglePerspective && onTogglePerspective()}
                title="單鍵快速切換檢視方向 (講台在上 / 講台在下)"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs sm:text-sm border border-indigo-200 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-indigo-600" />
                <span>{viewPerspective === 'student' ? '講台在上 (學生視角)' : '講台在下 (導師視角)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCanvasMaximized(false)}
                title="結束全螢幕 (Esc)"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer active:scale-95 shrink-0"
              >
                <X className="w-4 h-4" />
                <span>離開 (Esc)</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden p-3 sm:p-5">
            <div
              style={{
                transform: `scale(${maximizedZoom})`,
                transformOrigin: 'center center',
                transition: 'transform 0.12s ease-out',
              }}
              className="flex flex-col items-center justify-center shrink-0"
            >
              {renderMatrixGrid(true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

