import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { lotterySound } from '../../utils/lotteryAudio';
import { cryptoShuffle, cryptoRandomFloat } from '../../utils/fairRandom';
import { getSpecialOptionMeta } from '../../utils/lotterySpecialCards';
import confetti from 'canvas-confetti';

interface LuckyWheelGameProps {
  availableNumbers: number[];
  targetNumber: number;
  drawRound?: number;
  onFinished: (drawnNumber: number) => void;
  disabled?: boolean;
  getSeatRowType?: (drawnNumber: number) => 'firstRow' | 'backRow' | 'normal';
  numberLabelMap?: Map<number, string>;
  activityType?: 'draw_seat' | 'pick_seat';
}

export const LuckyWheelGame: React.FC<LuckyWheelGameProps> = ({
  availableNumbers,
  targetNumber,
  drawRound = 0,
  onFinished,
  disabled = false,
  getSeatRowType,
  numberLabelMap,
  activityType = 'draw_seat',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelContainerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<HTMLDivElement | null>(null);
  const centerNumberRef = useRef<HTMLSpanElement | null>(null);

  const [isSpinning, setIsSpinning] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [canConfirm, setCanConfirm] = useState(false);

  const currentRotationRef = useRef<number>(0);
  const animFrameIdRef = useRef<number | null>(null);
  const pointerTimeoutRef = useRef<number | null>(null);
  const isSpinningRef = useRef(false);
  const hasDrawnRef = useRef(false);
  const canConfirmRef = useRef(false);
  const disabledRef = useRef(disabled);

  disabledRef.current = disabled;
  isSpinningRef.current = isSpinning;
  hasDrawnRef.current = hasDrawn;
  canConfirmRef.current = canConfirm;

  const wheelNumbers = useMemo(() => {
    if (availableNumbers.length <= 1) return [...availableNumbers];
    return cryptoShuffle(availableNumbers);
  }, [availableNumbers, drawRound]);

  const colors = [
    '#2563EB',
    '#059669',
    '#D97706',
    '#DB2777',
    '#7C3AED',
    '#0891B2',
    '#DC2626',
    '#0D9488',
    '#EA580C',
    '#4F46E5',
  ];

  const drawWheel = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const radius = width / 2 - 14;
    const centerX = width / 2;
    const centerY = height / 2;

    ctx.clearRect(0, 0, width, height);

    const totalSlices = Math.max(wheelNumbers.length, 1);
    const sliceAngle = (2 * Math.PI) / totalSlices;
    const startOffset = -Math.PI / 2;

    wheelNumbers.forEach((num, index) => {
      const startAngle = startOffset + index * sliceAngle;
      const endAngle = startAngle + sliceAngle;
      const specialMeta = getSpecialOptionMeta(num, activityType);

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();

      if (specialMeta) {
        ctx.fillStyle = specialMeta.wheelColor;
      } else {

        let colorIdx = index % colors.length;
        if (index === totalSlices - 1 && totalSlices > 1 && colorIdx === 0) {
          colorIdx = 1;
        }
        ctx.fillStyle = colors[colorIdx];
      }
      ctx.fill();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = totalSlices > 24 ? 1.5 : 2.5;
      ctx.stroke();

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';

      if (specialMeta) {
        if (totalSlices > 28) {
          ctx.font = 'bold 15px sans-serif';
        } else if (totalSlices > 16) {
          ctx.font = 'bold 18px sans-serif';
        } else {
          ctx.font = 'bold 21px sans-serif';
        }
        ctx.fillText(specialMeta.shortWheelText, radius - 24, 6);
      } else {
        const labelText = numberLabelMap?.get(num) || `${num}`;
        if (labelText.length > 5) {
          ctx.font = 'bold 15px sans-serif';
        } else if (labelText.length > 3 || totalSlices > 22) {
          ctx.font = 'bold 20px sans-serif';
        } else if (totalSlices > 14) {
          ctx.font = 'bold 24px sans-serif';
        } else {
          ctx.font = 'bold 30px sans-serif';
        }
        ctx.fillText(labelText, radius - 28, 8);
      }
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 10;
    ctx.stroke();
  }, [wheelNumbers, activityType, numberLabelMap]);

  useEffect(() => {
    const animId = requestAnimationFrame(() => {
      drawWheel();
    });
    return () => cancelAnimationFrame(animId);
  }, [drawWheel]);

  useEffect(() => {
    setIsSpinning(false);
    setHasDrawn(false);
    setCanConfirm(false);
    isSpinningRef.current = false;
    hasDrawnRef.current = false;
    canConfirmRef.current = false;
  }, [targetNumber, drawRound]);

  const triggerSpin = useCallback(() => {
    if (isSpinningRef.current || hasDrawnRef.current || disabledRef.current) return;

    lotterySound.warmup();
    setIsSpinning(true);
    isSpinningRef.current = true;

    const totalSlices = Math.max(wheelNumbers.length, 1);
    const sliceDeg = 360 / totalSlices;

    const targetIndex = wheelNumbers.indexOf(targetNumber);
    const validIndex = targetIndex >= 0 ? targetIndex : 0;

    const targetSliceCenterDeg = validIndex * sliceDeg + sliceDeg / 2;
    const targetNormalized = (360 - (targetSliceCenterDeg % 360) + 360) % 360;

    const startRot = currentRotationRef.current;
    const currentNormalized = ((startRot % 360) + 360) % 360;

    let delta = (targetNormalized - currentNormalized + 360) % 360;
    if (delta < 45) {
      delta += 360;
    }

    const fullSpins = 360 * 7;
    const finalRot = startRot + fullSpins + delta;
    const totalDistance = finalRot - startRot;

    const rand = cryptoRandomFloat();
    const suspenseMode: 'none' | 'teeter' | 'creep' =
      totalSlices <= 1 ? 'none' : rand < 0.15 ? 'teeter' : rand < 0.26 ? 'creep' : 'none';

    const duration = suspenseMode === 'none' ? 6000 : 6600;
    let startTime: number | null = null;

    const getPointedSliceIndex = (deg: number) => {
      const rel = ((360 - (deg % 360)) % 360 + 360) % 360;
      return Math.floor(rel / sliceDeg) % totalSlices;
    };

    let lastPointedIdx = getPointedSliceIndex(startRot);

    const animate = (now: number) => {
      if (!startTime) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      let currentDeg = startRot;

      if (suspenseMode === 'none') {

        const ease = 1 - Math.pow(1 - progress, 4.4);
        currentDeg = startRot + totalDistance * ease;
      } else if (suspenseMode === 'teeter') {

        if (progress < 0.86) {
          const p = progress / 0.86;
          const ease = 1 - Math.pow(1 - p, 4.0);
          const overshoot = sliceDeg * 0.42;
          currentDeg = startRot + (totalDistance + overshoot) * ease;
        } else {
          const p = (progress - 0.86) / 0.14;
          const backEase = 0.5 - 0.5 * Math.cos(p * Math.PI);
          const overshoot = sliceDeg * 0.42 * (1 - backEase);
          currentDeg = finalRot + overshoot;
        }
      } else {

        if (progress < 0.82) {
          const p = progress / 0.82;
          const ease = 1 - Math.pow(1 - p, 4.2);
          const undershoot = sliceDeg * 0.45;
          currentDeg = startRot + (totalDistance - undershoot) * ease;
        } else {
          const p = (progress - 0.82) / 0.18;
          const creepEase = p * p * (3 - 2 * p);
          const undershoot = sliceDeg * 0.45 * (1 - creepEase);
          currentDeg = finalRot - undershoot;
        }
      }

      currentRotationRef.current = currentDeg;

      if (wheelContainerRef.current) {
        wheelContainerRef.current.style.transform = `rotate(${currentDeg}deg)`;
      }

      const currentPointedIdx = getPointedSliceIndex(currentDeg);
      if (centerNumberRef.current) {
        const num = wheelNumbers[currentPointedIdx] ?? targetNumber;
        const meta = getSpecialOptionMeta(num, activityType);
        centerNumberRef.current.textContent = meta
          ? meta.centerWheelText
          : numberLabelMap?.get(num) || `${num}`;
      }

      if (currentPointedIdx !== lastPointedIdx) {
        lastPointedIdx = currentPointedIdx;
        lotterySound.playTick();

        if (pointerRef.current) {
          pointerRef.current.style.transform = 'translateX(-50%) rotate(-16deg)';
          if (pointerTimeoutRef.current) clearTimeout(pointerTimeoutRef.current);
          pointerTimeoutRef.current = window.setTimeout(() => {
            if (pointerRef.current) {
              pointerRef.current.style.transform = 'translateX(-50%) rotate(0deg)';
            }
          }, 55);
        }
      }

      if (progress < 1) {
        animFrameIdRef.current = requestAnimationFrame(animate);
      } else {
        currentRotationRef.current = finalRot;
        if (wheelContainerRef.current) {
          wheelContainerRef.current.style.transform = `rotate(${finalRot}deg)`;
        }
        if (pointerRef.current) {
          pointerRef.current.style.transform = 'translateX(-50%) rotate(0deg)';
        }
        if (centerNumberRef.current) {
          const meta = getSpecialOptionMeta(targetNumber, activityType);
          centerNumberRef.current.textContent = meta
            ? meta.centerWheelText
            : numberLabelMap?.get(targetNumber) || `${targetNumber}`;
        }

        setIsSpinning(false);
        isSpinningRef.current = false;
        setHasDrawn(true);
        hasDrawnRef.current = true;

        const rowType = getSeatRowType ? getSeatRowType(targetNumber) : 'normal';
        if (rowType === 'firstRow') {
          lotterySound.playFirstRowTragic();
        } else if (rowType === 'backRow') {
          lotterySound.playBackRowCheer();
        } else {
          lotterySound.playWinnerFanfare();
        }

        confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.55 },
          disableForReducedMotion: true,
        });

        setTimeout(() => {
          setCanConfirm(true);
          canConfirmRef.current = true;
        }, 120);
      }
    };

    animFrameIdRef.current = requestAnimationFrame(animate);
  }, [wheelNumbers, targetNumber]);

  const handleConfirmResult = useCallback(() => {
    if (!hasDrawnRef.current || !canConfirmRef.current) return;
    canConfirmRef.current = false;
    onFinished(targetNumber);
  }, [onFinished, targetNumber]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (!disabledRef.current && !isSpinningRef.current && !hasDrawnRef.current) {
          triggerSpin();
        } else if (hasDrawnRef.current && canConfirmRef.current) {
          handleConfirmResult();
        }
      }
    };

    const handleGlobalClick = (e: MouseEvent) => {
      if (hasDrawnRef.current && canConfirmRef.current) {
        e.stopPropagation();
        handleConfirmResult();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('click', handleGlobalClick, true);
    window.addEventListener('pointerdown', handleGlobalClick, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('click', handleGlobalClick, true);
      window.removeEventListener('pointerdown', handleGlobalClick, true);
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      if (pointerTimeoutRef.current) clearTimeout(pointerTimeoutRef.current);
    };
  }, [triggerSpin, handleConfirmResult]);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const [arenaSize, setArenaSize] = useState({ width: 760, height: 520 });

  useEffect(() => {
    const el = stageContainerRef.current;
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

  const wheelDiameter = Math.max(
    180,
    Math.min(arenaSize.width - 56, arenaSize.height - 140, 840)
  );
  const hubDiameter = Math.max(66, Math.round(wheelDiameter * 0.22));
  const hubTitleSize = Math.max(10, Math.min(Math.round(hubDiameter * 0.14), 16));
  const hubNumSize = Math.max(18, Math.min(Math.round(hubDiameter * 0.34), 42));

  return (
    <div
      ref={stageContainerRef}
      onClick={() => {
        if (hasDrawn && canConfirm) {
          handleConfirmResult();
        }
      }}
      className={`flex flex-col items-center justify-center px-6 py-4 select-none w-full h-full overflow-hidden ${
        hasDrawn && canConfirm ? 'cursor-pointer' : ''
      }`}
    >

      <div className="relative flex items-center justify-center shrink-0">

        <div
          ref={pointerRef}
          className="absolute -top-4 left-1/2 z-30 flex flex-col items-center pointer-events-none transition-transform duration-75 origin-top"
          style={{ transform: 'translateX(-50%) rotate(0deg)' }}
        >
          <div className="w-0 h-0 border-x-[15px] border-x-transparent border-t-[34px] border-t-rose-600 drop-shadow-md" />
          <div className="w-4 h-4 rounded-full bg-amber-400 border-2 border-white -mt-7" />
        </div>

        <div
          ref={wheelContainerRef}
          className="rounded-full shadow-2xl"
          style={{
            width: `${wheelDiameter}px`,
            height: `${wheelDiameter}px`,
            transform: `rotate(${currentRotationRef.current}deg)`,
            willChange: 'transform',
          }}
        >
          <canvas
            ref={canvasRef}
            width={800}
            height={800}
            style={{ width: `${wheelDiameter}px`, height: `${wheelDiameter}px` }}
            className="rounded-full block object-contain"
          />
        </div>

        <div
          style={{ width: `${hubDiameter}px`, height: `${hubDiameter}px` }}
          className="absolute rounded-full bg-slate-900 border-4 border-blue-400 shadow-xl flex flex-col items-center justify-center z-20 pointer-events-none"
        >
          <span
            style={{ fontSize: `${hubTitleSize}px` }}
            className="text-blue-200 font-semibold leading-none"
          >
            目前指到
          </span>
          <span
            ref={centerNumberRef}
            style={{ fontSize: `${hubNumSize}px` }}
            className="font-bold text-white leading-tight mt-0.5 text-center px-1 truncate max-w-full font-mono tabular-nums"
          >
            {(() => {
              const num = wheelNumbers[0] ?? targetNumber;
              const meta = getSpecialOptionMeta(num, activityType);
              if (meta) return meta.centerWheelText;
              return numberLabelMap?.get(num) || `${num}`;
            })()}
          </span>
        </div>
      </div>

      <div className="mt-4 text-center shrink-0">
        {!isSpinning && !hasDrawn && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerSpin();
            }}
            disabled={disabled}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-base rounded-lg shadow-sm transition-colors active:scale-98 cursor-pointer whitespace-nowrap"
          >
            <span>按【空白鍵】或點擊啟動轉盤</span>
          </button>
        )}

        {isSpinning && (
          <div className="inline-flex items-center gap-2 px-6 py-2.5 bg-slate-800 text-white font-semibold text-base rounded-lg shadow-sm">
            <span>轉盤旋轉抽籤中...</span>
          </div>
        )}

        {hasDrawn && (
          <div className="flex flex-col items-center gap-2.5 animate-in zoom-in-95 duration-200">
            {(() => {
              const specialMeta = getSpecialOptionMeta(targetNumber, activityType);
              if (specialMeta) {
                return (
                  <div className="inline-flex items-center gap-2 px-7 py-3 bg-indigo-600 text-white font-bold text-lg sm:text-xl rounded-xl shadow-md border border-indigo-400">
                    <span>{specialMeta.resultBanner}</span>
                  </div>
                );
              }
              const labelName = numberLabelMap?.get(targetNumber) || `${targetNumber} 號`;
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
                e.stopPropagation();
                handleConfirmResult();
              }}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-2xs cursor-pointer transition-colors whitespace-nowrap"
            >
              {getSpecialOptionMeta(targetNumber, activityType)?.confirmBtnText ||
                (activityType === 'pick_seat'
                  ? '點擊畫面任意處或按【空白鍵】前往選擇座位'
                  : '點擊畫面任意處或按【空白鍵】確認入座')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
