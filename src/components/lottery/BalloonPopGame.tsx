import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { lotterySound } from '../../utils/lotteryAudio';
import { cryptoShuffle } from '../../utils/fairRandom';
import { getSpecialOptionMeta, isSpecialOption } from '../../utils/lotterySpecialCards';
import confetti from 'canvas-confetti';

interface BalloonPopGameProps {
  availableNumbers: number[];
  targetNumber: number;
  drawRound?: number;
  onFinished: (drawnNumber: number) => void;
  disabled?: boolean;
  getSeatRowType?: (drawnNumber: number) => 'firstRow' | 'backRow' | 'normal';
  numberLabelMap?: Map<number, string>;
  activityType?: 'draw_seat' | 'pick_seat';
}

type BalloonPhase = 'AIMING' | 'SHOOTING' | 'POPPED';

const BALLOON_STYLES = [
  { bg: 'from-rose-400 to-red-600', border: 'border-rose-300', knot: 'bg-red-700' },
  { bg: 'from-blue-400 to-blue-600', border: 'border-blue-300', knot: 'bg-blue-700' },
  { bg: 'from-emerald-400 to-emerald-600', border: 'border-emerald-300', knot: 'bg-emerald-700' },
  { bg: 'from-amber-400 to-orange-500', border: 'border-amber-300', knot: 'bg-orange-600' },
  { bg: 'from-purple-400 to-purple-600', border: 'border-purple-300', knot: 'bg-purple-700' },
  { bg: 'from-pink-400 to-rose-500', border: 'border-pink-300', knot: 'bg-rose-600' },
  { bg: 'from-cyan-400 to-teal-600', border: 'border-cyan-300', knot: 'bg-teal-700' },
  { bg: 'from-indigo-400 to-indigo-600', border: 'border-indigo-300', knot: 'bg-indigo-700' },
];

export const BalloonPopGame: React.FC<BalloonPopGameProps> = ({
  availableNumbers,
  targetNumber,
  drawRound = 0,
  onFinished,
  disabled = false,
  getSeatRowType,
  numberLabelMap,
  activityType = 'draw_seat',
}) => {
  const [phase, setPhase] = useState<BalloonPhase>('AIMING');
  const [canConfirm, setCanConfirm] = useState(false);
  const [arrowTransform, setArrowTransform] = useState({
    x: 0,
    y: 0,
    angle: 0,
    flying: false,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const launcherRef = useRef<HTMLDivElement | null>(null);
  const aimingBowRef = useRef<HTMLDivElement | null>(null);
  const balloonRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const phaseRef = useRef<BalloonPhase>('AIMING');
  const canConfirmRef = useRef(false);
  const disabledRef = useRef(disabled);
  const aimAnimRef = useRef<number | null>(null);
  const currentAimAngleRef = useRef(0);

  const [hitNumber, setHitNumber] = useState<number>(targetNumber);
  const hitNumberRef = useRef<number>(targetNumber);

  phaseRef.current = phase;
  canConfirmRef.current = canConfirm;
  disabledRef.current = disabled;

  const wallRef = useRef<HTMLDivElement | null>(null);

  const [arenaSize, setArenaSize] = useState({ width: 820, height: 340 });

  useEffect(() => {
    const el = wallRef.current;
    if (!el) return;

    const updateArenaSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setArenaSize((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h }
        );
      }
    };

    updateArenaSize();
    const observer = new ResizeObserver(updateArenaSize);
    observer.observe(el);
    window.addEventListener('resize', updateArenaSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateArenaSize);
    };
  }, []);

  const balloonNumbers = useMemo(() => {
    if (availableNumbers.length === 0) return [targetNumber];
    const list = availableNumbers.includes(targetNumber)
      ? availableNumbers
      : [...availableNumbers, targetNumber];
    return cryptoShuffle(list);
  }, [availableNumbers, targetNumber, drawRound]);

  const balloonMetrics = useMemo(() => {
    const count = Math.max(balloonNumbers.length, 1);
    const gap =
      arenaSize.width > 1200
        ? count > 24
          ? 8
          : 12
        : count > 24
        ? 6
        : 8;

    const availW = Math.max(arenaSize.width - 48, 220);
    const availH = Math.max(arenaSize.height - 32, 90);

    let bestCols = Math.min(count, 8);
    let bestW = 28;
    let bestScore = -1;

    const minCols = Math.min(count, 3);
    const maxCols = Math.min(count, 14);

    for (let c = minCols; c <= maxCols; c++) {
      const r = Math.ceil(count / c);
      if (r > 5 && count < 40) continue;

      const maxCellW = Math.floor((availW - (c - 1) * gap) / c);
      const maxCellH = Math.floor((availH - (r - 1) * gap) / r);
      const maxBodyH = maxCellH - 14;
      if (maxBodyH < 20 || maxCellW < 22) continue;

      const candidateW = Math.min(maxCellW, Math.floor(maxBodyH * 0.78), 96);

      const lastRowItems = count % c === 0 ? c : count % c;
      const balanceFactor =
        lastRowItems === 1 && count > 6
          ? 0.65
          : lastRowItems === 2 && count > 10
          ? 0.75
          : lastRowItems === 3 && count > 15 && r >= 3
          ? 0.82
          : 1.0;

      const score = candidateW * balanceFactor;
      if (score > bestScore) {
        bestScore = score;
        bestW = candidateW;
        bestCols = c;
      }
    }

    const totalRows = Math.ceil(count / bestCols);
    const maxAllowedW = Math.max(22, Math.floor((availW - (bestCols - 1) * gap) / bestCols));
    const maxAllowedBodyH = Math.max(20, Math.floor((availH - (totalRows - 1) * gap) / totalRows) - 14);
    const finalW = Math.min(
      maxAllowedW,
      Math.floor(maxAllowedBodyH * 0.78),
      Math.max(24, Math.min(bestW, 96))
    );
    const finalBodyH = Math.min(maxAllowedBodyH, Math.max(24, Math.round(finalW / 0.78)));
    const finalTotalH = finalBodyH + 14;
    const qFontSize = Math.max(12, Math.min(Math.round(finalW * 0.42), 34));

    return {
      cols: bestCols,
      width: finalW,
      bodyHeight: finalBodyH,
      totalHeight: finalTotalH,
      gap,
      qFontSize,
    };
  }, [balloonNumbers.length, arenaSize.width, arenaSize.height]);

  const balloonRows = useMemo(() => {
    const rows: { num: number; idx: number }[][] = [];
    for (let i = 0; i < balloonNumbers.length; i += balloonMetrics.cols) {
      rows.push(
        balloonNumbers.slice(i, i + balloonMetrics.cols).map((num, offset) => ({
          num,
          idx: i + offset,
        }))
      );
    }
    return rows;
  }, [balloonNumbers, balloonMetrics.cols]);

  useEffect(() => {
    setPhase('AIMING');
    setCanConfirm(false);
    setHitNumber(targetNumber);
    hitNumberRef.current = targetNumber;
    phaseRef.current = 'AIMING';
    canConfirmRef.current = false;
    setArrowTransform({ x: 0, y: 0, angle: 0, flying: false });
  }, [targetNumber, drawRound]);

  useEffect(() => {
    if (phase !== 'AIMING') {
      if (aimAnimRef.current) cancelAnimationFrame(aimAnimRef.current);
      return;
    }

    let start: number | null = null;
    const animateAim = (now: number) => {
      if (!start) start = now;
      const t = (now - start) / 1000;
      const angle = Math.sin(t * 2.6) * 32;
      currentAimAngleRef.current = angle;
      if (aimingBowRef.current) {
        aimingBowRef.current.style.transform = `rotate(${angle}deg)`;
      }
      aimAnimRef.current = requestAnimationFrame(animateAim);
    };

    aimAnimRef.current = requestAnimationFrame(animateAim);
    return () => {
      if (aimAnimRef.current) cancelAnimationFrame(aimAnimRef.current);
    };
  }, [phase]);

  const triggerShoot = useCallback((specificBalloonNum?: number) => {
    if (disabledRef.current || phaseRef.current !== 'AIMING') return;

    lotterySound.warmup();
    setPhase('SHOOTING');
    phaseRef.current = 'SHOOTING';

    const launcherEl = launcherRef.current;

    let targetBalloonNum = specificBalloonNum;
    let targetBalloonEl = targetBalloonNum ? balloonRefs.current.get(targetBalloonNum) : null;

    let startX = 0;
    let startY = 0;

    if (launcherEl) {
      const launcherRect = launcherEl.getBoundingClientRect();
      startX = launcherRect.left + launcherRect.width / 2;
      startY = launcherRect.top + launcherRect.height / 2;
    }

    if (!targetBalloonEl && launcherEl) {
      const currentAngle = currentAimAngleRef.current;
      let closestNum: number | null = null;
      let minAngularDiff = Infinity;
      let minDistance = Infinity;

      balloonNumbers.forEach((num) => {
        const el = balloonRefs.current.get(num);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const bx = rect.left + rect.width / 2;
        const by = rect.top + rect.height / 2;
        const dx = bx - startX;
        const dy = by - startY;

        const bAngle = Math.atan2(dx, -dy) * (180 / Math.PI);
        const diff = Math.abs(currentAngle - bAngle);
        const dist = Math.hypot(dx, dy);

        if (diff < minAngularDiff || (Math.abs(diff - minAngularDiff) < 1.5 && dist < minDistance)) {
          minAngularDiff = diff;
          minDistance = dist;
          closestNum = num;
        }
      });

      targetBalloonNum = closestNum ?? balloonNumbers[0] ?? targetNumber;
      targetBalloonEl = balloonRefs.current.get(targetBalloonNum);
    }

    if (!targetBalloonNum) targetBalloonNum = targetNumber;
    setHitNumber(targetBalloonNum);
    hitNumberRef.current = targetBalloonNum;

    let dx = 0;
    let dy = -180;
    let angle = currentAimAngleRef.current;

    if (launcherEl && targetBalloonEl) {
      const targetRect = targetBalloonEl.getBoundingClientRect();
      const endX = targetRect.left + targetRect.width / 2;
      const endY = targetRect.top + targetRect.height / 2;

      dx = endX - startX;
      dy = endY - startY;
      angle = Math.atan2(dx, -dy) * (180 / Math.PI);
    }

    if (aimingBowRef.current) {
      aimingBowRef.current.style.transform = `rotate(${angle}deg)`;
    }
    setArrowTransform({ x: 0, y: 0, angle, flying: false });
    lotterySound.playArrowShoot();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setArrowTransform({ x: dx, y: dy, angle, flying: true });
      });
    });

    setTimeout(() => {
      setPhase('POPPED');
      phaseRef.current = 'POPPED';
      lotterySound.playBalloonPop();

      if (isSpecialOption(targetBalloonNum)) {
        lotterySound.playSpecialCard();
      } else {
        const rowType = getSeatRowType ? getSeatRowType(targetBalloonNum) : 'normal';
        if (rowType === 'firstRow') {
          lotterySound.playFirstRowTragic();
        } else if (rowType === 'backRow') {
          lotterySound.playBackRowCheer();
        } else {
          lotterySound.playWinnerFanfare();
        }
      }

      confetti({
        particleCount: 55,
        spread: 70,
        origin: { y: 0.5 },
        disableForReducedMotion: true,
      });

      setTimeout(() => {
        setCanConfirm(true);
        canConfirmRef.current = true;
      }, 150);
    }, 450);
  }, [balloonNumbers, targetNumber, getSeatRowType]);

  const handleConfirmResult = useCallback(() => {
    if (phaseRef.current !== 'POPPED' || !canConfirmRef.current) return;
    canConfirmRef.current = false;
    onFinished(hitNumberRef.current);
  }, [onFinished]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (!disabledRef.current && phaseRef.current === 'AIMING') {
          triggerShoot();
        } else if (phaseRef.current === 'POPPED' && canConfirmRef.current) {
          handleConfirmResult();
        }
      }
    };

    const handleGlobalClick = (e: MouseEvent) => {
      if (phaseRef.current === 'POPPED' && canConfirmRef.current) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        handleConfirmResult();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('click', handleGlobalClick, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('click', handleGlobalClick, true);
    };
  }, [triggerShoot, handleConfirmResult]);

  return (
    <div
      ref={stageRef}
      onClick={(e) => {
        if (phase === 'POPPED' && canConfirm) {
          e.preventDefault();
          e.stopPropagation();
          handleConfirmResult();
        }
      }}
      className={`flex-1 min-h-0 flex flex-col items-center justify-between w-full h-full px-5 py-2.5 sm:px-8 sm:py-3 select-none relative overflow-hidden ${
        phase === 'POPPED' && canConfirm ? 'cursor-pointer' : ''
      }`}
    >

      <div className="text-xs font-medium text-slate-500 pb-1 shrink-0 text-center tabular-nums">
        剩餘可抽氣球共 <strong className="text-slate-800">{balloonNumbers.length}</strong> 顆 · 按空白鍵依瞄準方向發射，或直接點擊任一氣球
      </div>

      <div
        ref={wallRef}
        className="relative flex-1 min-h-0 w-full overflow-hidden"
      >
        <div
          style={{ gap: `${balloonMetrics.gap}px` }}
          className="absolute inset-0 flex flex-col items-center justify-center"
        >
          {balloonRows.map((rowItems, rIdx) => (
            <div
              key={rIdx}
              style={{ gap: `${balloonMetrics.gap}px` }}
              className="flex items-center justify-center shrink-0"
            >
              {rowItems.map(({ num, idx }) => {
                const style = BALLOON_STYLES[idx % BALLOON_STYLES.length];
                const isHit = phase === 'POPPED' && num === hitNumber;
                const specialMeta = getSpecialOptionMeta(num, activityType);

                return (
                  <div
                    key={num}
                    ref={(el) => {
                      if (el) balloonRefs.current.set(num, el);
                      else balloonRefs.current.delete(num);
                    }}
                    onClick={(e) => {
                      if (phase === 'AIMING') {
                        e.stopPropagation();
                        triggerShoot(num);
                      }
                    }}
                    style={{
                      width: `${balloonMetrics.width}px`,
                      height: `${balloonMetrics.totalHeight}px`,
                    }}
                    className={`relative flex flex-col items-center justify-start shrink-0 ${
                      phase === 'AIMING'
                        ? 'cursor-pointer hover:scale-108 active:scale-95 transition-transform'
                        : ''
                    }`}
                  >
                    {!isHit ? (
                      <div
                        className={`flex flex-col items-center transition-opacity duration-300 ${
                          phase === 'POPPED' ? 'opacity-40' : 'opacity-100'
                        }`}
                      >

                        <div
                          style={{
                            width: `${balloonMetrics.width}px`,
                            height: `${balloonMetrics.bodyHeight}px`,
                          }}
                          className={`rounded-[50%/58%_58%_42%_42%] bg-gradient-to-br ${style.bg} border ${style.border} shadow-md relative flex items-center justify-center`}
                        >
                          <div className="absolute top-1 left-1.5 w-2 h-3.5 bg-white/35 rounded-full rotate-[-25deg]" />
                          <span
                            style={{ fontSize: `${balloonMetrics.qFontSize}px` }}
                            className="text-white/95 font-black leading-none"
                          >
                            ?
                          </span>
                        </div>

                        <div className={`w-2 h-1 ${style.knot} rounded-b -mt-0.5`} />
                        <div className="w-px h-2.5 bg-slate-300" />
                      </div>
                    ) : (

                      <div className="z-20 scale-110 px-3 py-1.5 rounded-xl bg-blue-600 border-2 border-blue-200 shadow-xl flex flex-col items-center justify-center animate-in zoom-in-75 duration-200 text-white">
                        <span className="text-[10px] font-semibold text-blue-100 leading-none">
                          {specialMeta ? '輔助卡' : '抽中'}
                        </span>
                        <span className="text-sm sm:text-base font-bold text-white leading-tight whitespace-nowrap mt-0.5 tabular-nums">
                          {specialMeta
                            ? specialMeta.cardTitle
                            : hitNumber !== null && numberLabelMap?.has(hitNumber)
                            ? numberLabelMap.get(hitNumber)
                            : `${hitNumber} 號`}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="w-full flex flex-col items-center justify-end shrink-0 pt-1 pb-1">

        <div ref={launcherRef} className="relative h-16 w-20 flex items-center justify-center mb-1">

          {phase === 'SHOOTING' && (
            <div
              style={{
                transform: `translate(${arrowTransform.x}px, ${arrowTransform.y}px) rotate(${arrowTransform.angle}deg)`,
                transition: arrowTransform.flying ? 'transform 450ms cubic-bezier(0.18, 0.89, 0.32, 1)' : 'none',
              }}
              className="absolute z-30 pointer-events-none flex flex-col items-center"
            >

              <div className="w-0 h-0 border-x-[6px] border-x-transparent border-b-[14px] border-b-blue-600" />

              <div className="w-1.5 h-10 bg-slate-700 rounded-full -mt-0.5" />

              <div className="w-3.5 h-2.5 bg-blue-500 clip-path-feather -mt-1.5 rounded-xs" />
            </div>
          )}

          <div
            ref={aimingBowRef}
            className="w-16 h-16 flex flex-col items-center justify-center origin-bottom"
          >
            <svg viewBox="0 0 100 100" className="w-16 h-16 overflow-visible drop-shadow-sm">

              <line x1="12" y1="55" x2="88" y2="55" stroke="#94A3B8" strokeWidth="2.5" />

              <path
                d="M 10 55 Q 50 10 90 55"
                fill="none"
                stroke="#1E3A8A"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M 10 55 Q 50 10 90 55"
                fill="none"
                stroke="#3B82F6"
                strokeWidth="3"
                strokeLinecap="round"
              />

              {phase === 'AIMING' && (
                <g>
                  <line x1="50" y1="68" x2="50" y2="12" stroke="#334155" strokeWidth="4" />
                  <polygon points="50,2 42,18 58,18" fill="#2563EB" />
                  <polygon points="44,68 50,58 56,68" fill="#3B82F6" />
                </g>
              )}
            </svg>
          </div>
        </div>

        <div className="text-center">
          {phase === 'AIMING' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerShoot();
              }}
              disabled={disabled}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base rounded-lg shadow-sm transition-colors active:scale-98 cursor-pointer whitespace-nowrap"
            >
              <span>按【空白鍵】發射或直接點擊氣球</span>
            </button>
          )}

          {phase === 'SHOOTING' && (
            <div className="inline-flex items-center gap-2 px-6 py-2.5 bg-slate-800 text-white font-semibold text-sm sm:text-base rounded-lg shadow-sm">
              <span>正在進行抽籤...</span>
            </div>
          )}

          {phase === 'POPPED' && (
            <div className="flex flex-col items-center gap-2.5 animate-in zoom-in-95 duration-200">
              {(() => {
                const specialMeta = getSpecialOptionMeta(hitNumber, activityType);
                if (specialMeta) {
                  return (
                    <div className="inline-flex items-center gap-2 px-7 py-3 bg-indigo-600 text-white font-bold text-lg sm:text-xl rounded-xl shadow-md border border-indigo-400">
                      <span>{specialMeta.resultBanner}</span>
                    </div>
                  );
                }
                const labelName = hitNumber !== null ? numberLabelMap?.get(hitNumber) || `${hitNumber} 號` : '';
                if (activityType === 'pick_seat') {
                  return (
                    <div className="inline-flex items-center gap-2 px-7 py-3 bg-blue-600 text-white font-bold text-xl sm:text-2xl rounded-xl shadow-md border border-blue-400">
                      <span>已抽出學生：【{labelName}】，請前往選擇座位</span>
                    </div>
                  );
                }
                return (
                  <div className="inline-flex items-center gap-2 px-7 py-3 bg-emerald-600 text-white font-bold text-xl sm:text-2xl rounded-xl shadow-md border border-emerald-400 tabular-nums">
                    <span>抽中第 {labelName} 座位</span>
                  </div>
                );
              })()}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleConfirmResult();
                }}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-2xs cursor-pointer transition-colors whitespace-nowrap"
              >
                {getSpecialOptionMeta(hitNumber, activityType)?.confirmBtnText ||
                  (activityType === 'pick_seat'
                    ? '點擊畫面任意處或按【空白鍵】前往選擇座位'
                    : '點擊畫面任意處或按【空白鍵】確認入座')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
