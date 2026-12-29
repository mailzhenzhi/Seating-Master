import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { lotterySound } from '../../utils/lotteryAudio';
import { cryptoShuffle, cryptoRandomInt } from '../../utils/fairRandom';
import { getSpecialOptionMeta, isSpecialOption } from '../../utils/lotterySpecialCards';
import confetti from 'canvas-confetti';
import { Sparkles, Dices, Hand } from 'lucide-react';

interface MysteryCardGameProps {
  availableNumbers: number[];
  targetNumber: number;
  drawRound?: number;
  onFinished: (drawnNumber: number) => void;
  disabled?: boolean;
  getSeatRowType?: (drawnNumber: number) => 'firstRow' | 'backRow' | 'normal';
  numberLabelMap?: Map<number, string>;
  activityType?: 'draw_seat' | 'pick_seat';
}

type CardPhase = 'CHOOSING' | 'FLIPPING' | 'REVEALED';

export const MysteryCardGame: React.FC<MysteryCardGameProps> = ({
  availableNumbers,
  targetNumber,
  drawRound = 0,
  onFinished,
  disabled = false,
  getSeatRowType,
  numberLabelMap,
  activityType = 'draw_seat',
}) => {
  const [phase, setPhase] = useState<CardPhase>('CHOOSING');
  const [chosenIdx, setChosenIdx] = useState<number | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [canConfirm, setCanConfirm] = useState(false);

  const phaseRef = useRef<CardPhase>('CHOOSING');
  const canConfirmRef = useRef(false);
  const disabledRef = useRef(disabled);
  const chosenIdxRef = useRef<number | null>(null);

  phaseRef.current = phase;
  canConfirmRef.current = canConfirm;
  disabledRef.current = disabled;
  chosenIdxRef.current = chosenIdx;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [arenaSize, setArenaSize] = useState({ width: 840, height: 380 });

  useEffect(() => {
    const el = stageRef.current;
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

  const cardNumbers = useMemo(() => {
    if (availableNumbers.length === 0) return [targetNumber];
    const list = availableNumbers.includes(targetNumber)
      ? availableNumbers
      : [...availableNumbers, targetNumber];
    return cryptoShuffle(list);
  }, [availableNumbers, targetNumber, drawRound]);

  const cardMetrics = useMemo(() => {
    const count = Math.max(cardNumbers.length, 1);
    const gap =
      arenaSize.width > 1200
        ? count > 24
          ? 8
          : 10
        : count > 24
        ? 6
        : 8;

    const availW = Math.max(arenaSize.width - 48, 200);
    const availH = Math.max(arenaSize.height - 40, 90);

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
      if (maxCellH < 30 || maxCellW < 22) continue;

      const candidateW = Math.min(maxCellW, Math.floor(maxCellH * 0.72), 92);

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
    const maxAllowedH = Math.max(30, Math.floor((availH - (totalRows - 1) * gap) / totalRows));
    const finalW = Math.min(
      maxAllowedW,
      Math.floor(maxAllowedH * 0.72),
      Math.max(24, Math.min(bestW, 92))
    );
    const finalH = Math.min(maxAllowedH, Math.max(30, Math.round(finalW / 0.72)));
    const numFontSize = Math.max(13, Math.min(Math.round(finalW * 0.38), 38));
    const emblemSize = Math.max(16, Math.min(Math.round(finalW * 0.38), 44));
    const labelFontSize = Math.max(9, Math.min(Math.round(finalW * 0.13), 13));

    return {
      cols: bestCols,
      width: finalW,
      height: finalH,
      gap,
      numFontSize,
      emblemSize,
      labelFontSize,
    };
  }, [cardNumbers.length, arenaSize.width, arenaSize.height]);

  const cardRows = useMemo(() => {
    const rows: { num: number; idx: number }[][] = [];
    for (let i = 0; i < cardNumbers.length; i += cardMetrics.cols) {
      rows.push(
        cardNumbers.slice(i, i + cardMetrics.cols).map((num, offset) => ({
          num,
          idx: i + offset,
        }))
      );
    }
    return rows;
  }, [cardNumbers, cardMetrics.cols]);

  useEffect(() => {
    setPhase('CHOOSING');
    setChosenIdx(null);
    setHoveredIdx(null);
    setCanConfirm(false);
    phaseRef.current = 'CHOOSING';
    canConfirmRef.current = false;
    chosenIdxRef.current = null;
  }, [targetNumber, drawRound]);

  const handleSelectCard = useCallback(
    (index: number) => {
      if (disabledRef.current || phaseRef.current !== 'CHOOSING') return;

      lotterySound.warmup();
      setChosenIdx(index);
      chosenIdxRef.current = index;
      setPhase('FLIPPING');
      phaseRef.current = 'FLIPPING';
      lotterySound.playCardFlip(2);

      window.setTimeout(() => {
        setPhase('REVEALED');
        phaseRef.current = 'REVEALED';

        const drawnNum = cardNumbers[index];
        if (isSpecialOption(drawnNum)) {
          lotterySound.playSpecialCard();
        } else {
          const rowType = getSeatRowType ? getSeatRowType(drawnNum) : 'normal';
          if (rowType === 'firstRow') {
            lotterySound.playFirstRowTragic();
          } else if (rowType === 'backRow') {
            lotterySound.playBackRowCheer();
          } else {
            lotterySound.playWinnerFanfare();
          }
        }

        confetti({
          particleCount: 65,
          spread: 80,
          origin: { y: 0.52 },
          disableForReducedMotion: true,
        });

        window.setTimeout(() => {
          setCanConfirm(true);
          canConfirmRef.current = true;
        }, 150);
      }, 600);
    },
    [cardNumbers, getSeatRowType]
  );

  const handleRandomPick = useCallback(() => {
    if (disabledRef.current || phaseRef.current !== 'CHOOSING') return;
    const randomIdx = cryptoRandomInt(cardNumbers.length);
    handleSelectCard(randomIdx);
  }, [cardNumbers.length, handleSelectCard]);

  const handleConfirmResult = useCallback(() => {
    if (phaseRef.current !== 'REVEALED' || !canConfirmRef.current) return;
    const idx = chosenIdxRef.current;
    if (idx === null || idx === undefined || cardNumbers[idx] === undefined) return;

    canConfirmRef.current = false;
    const drawnNumber = cardNumbers[idx];
    onFinished(drawnNumber);
  }, [cardNumbers, onFinished]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!disabledRef.current && phaseRef.current === 'CHOOSING') {

          if (hoveredIdx !== null) {
            handleSelectCard(hoveredIdx);
          } else {
            handleRandomPick();
          }
        } else if (phaseRef.current === 'REVEALED' && canConfirmRef.current) {
          handleConfirmResult();
        }
      } else if (e.code === 'ArrowRight' && phaseRef.current === 'CHOOSING') {
        e.preventDefault();
        setHoveredIdx((prev) => (prev === null ? 0 : (prev + 1) % cardNumbers.length));
        lotterySound.playTick(1.1);
      } else if (e.code === 'ArrowLeft' && phaseRef.current === 'CHOOSING') {
        e.preventDefault();
        setHoveredIdx((prev) =>
          prev === null
            ? cardNumbers.length - 1
            : (prev - 1 + cardNumbers.length) % cardNumbers.length
        );
        lotterySound.playTick(1.1);
      }
    };

    const handleGlobalClick = (e: MouseEvent) => {
      if (phaseRef.current === 'REVEALED' && canConfirmRef.current) {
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
  }, [hoveredIdx, cardNumbers.length, handleSelectCard, handleRandomPick, handleConfirmResult]);

  const winningNumber = chosenIdx !== null ? cardNumbers[chosenIdx] : null;

  return (
    <div
      onClick={(e) => {
        if (phase === 'REVEALED' && canConfirm) {
          e.preventDefault();
          e.stopPropagation();
          handleConfirmResult();
        }
      }}
      className={`flex-1 min-h-0 flex flex-col items-center justify-between w-full h-full px-6 py-2.5 sm:px-8 sm:py-3 select-none overflow-hidden ${
        phase === 'REVEALED' && canConfirm ? 'cursor-pointer' : ''
      }`}
    >

      <div className="w-full flex items-center justify-center pb-1 shrink-0">
        {phase === 'CHOOSING' && (
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <Hand className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>請直接點擊下方任一張牌卡進行翻牌，或按【空白鍵】隨機抽取</span>
          </div>
        )}

        {phase === 'FLIPPING' && (
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
            <Sparkles className="w-3.5 h-3.5 text-blue-600 animate-spin" />
            <span>正在翻開所選牌卡...</span>
          </div>
        )}

        {phase === 'REVEALED' && (
          <div className="text-xs font-medium text-slate-500">
            {activityType === 'pick_seat' ? '已完成學生抽選' : '已完成座位抽選'}
          </div>
        )}
      </div>

      <div
        ref={stageRef}
        className="relative flex-1 min-h-0 w-full overflow-hidden"
      >
        <div
          style={{ gap: `${cardMetrics.gap}px` }}
          className="absolute inset-0 flex flex-col items-center justify-center"
        >
          {cardRows.map((rowItems, rIdx) => (
            <div
              key={rIdx}
              style={{ gap: `${cardMetrics.gap}px` }}
              className="flex items-center justify-center shrink-0"
            >
              {rowItems.map(({ num, idx }) => {
                const isChosen = chosenIdx === idx;
                const isHovered = hoveredIdx === idx;
                const isFlippedOpen = isChosen && (phase === 'FLIPPING' || phase === 'REVEALED');

                return (
                  <div
                    key={idx}
                    onMouseEnter={() => {
                      if (phase === 'CHOOSING') {
                        setHoveredIdx(idx);
                        lotterySound.playTick(1.05);
                      }
                    }}
                    onMouseLeave={() => {
                      if (phase === 'CHOOSING' && hoveredIdx === idx) {
                        setHoveredIdx(null);
                      }
                    }}
                    onClick={(e) => {
                      if (phase === 'CHOOSING') {
                        e.stopPropagation();
                        handleSelectCard(idx);
                      }
                    }}
                    style={{
                      width: `${cardMetrics.width}px`,
                      height: `${cardMetrics.height}px`,
                      transform: isFlippedOpen
                        ? 'scale(1.12) rotateY(180deg)'
                        : isHovered
                        ? 'scale(1.05) translateY(-3px)'
                        : 'scale(1)',
                      transition: 'transform 450ms cubic-bezier(0.34, 1.25, 0.64, 1), box-shadow 200ms',
                    }}
                    className={`
                      rounded-xl relative flex items-center justify-center shrink-0
                      ${isChosen ? 'z-30' : isHovered ? 'z-20 cursor-pointer' : 'z-10'}
                      ${phase === 'CHOOSING' ? 'cursor-pointer hover:shadow-xl' : ''}
                    `}
                  >
                    {isFlippedOpen ? (

                      (() => {
                        const specialMeta = getSpecialOptionMeta(num, activityType);
                        if (specialMeta) {
                          return (
                            <div
                              style={{ transform: 'rotateY(180deg)' }}
                              className="w-full h-full rounded-xl border-2 border-indigo-400 bg-indigo-600 shadow-xl flex flex-col items-center justify-center p-1.5 text-white ring-4 ring-indigo-300/60 text-center"
                            >
                              <span className="text-[10px] font-semibold text-indigo-100 leading-none">
                                輔助卡
                              </span>
                              <span className="text-xs sm:text-sm font-bold leading-tight my-1">
                                {specialMeta.cardTitle}
                              </span>
                            </div>
                          );
                        }
                        return (
                          <div
                            style={{ transform: 'rotateY(180deg)' }}
                            className="w-full h-full rounded-xl border-2 border-blue-500 bg-white shadow-xl flex flex-col items-center justify-center p-1.5 text-slate-900 ring-4 ring-blue-500/25"
                          >
                            <div
                              style={{ fontSize: `${cardMetrics.labelFontSize}px` }}
                              className="font-semibold tracking-wider text-blue-600 leading-none"
                            >
                              {numberLabelMap?.has(num) ? '學生' : '座位'}
                            </div>
                            <span
                              style={{ fontSize: `${cardMetrics.numFontSize}px` }}
                              className="font-bold text-slate-900 leading-tight my-0.5 font-mono tabular-nums truncate max-w-full px-1"
                            >
                              {numberLabelMap?.get(num) || num}
                            </span>
                            {!numberLabelMap?.has(num) && (
                              <span
                                style={{ fontSize: `${cardMetrics.labelFontSize}px` }}
                                className="font-semibold text-slate-500 leading-none"
                              >
                                號
                              </span>
                            )}
                          </div>
                        );
                      })()
                    ) : (

                      <div
                        className={`w-full h-full rounded-xl border-2 flex flex-col items-center justify-center shadow-sm transition-all duration-150 ${
                          isHovered
                            ? 'border-blue-400 bg-blue-600 ring-4 ring-blue-400/35 shadow-lg'
                            : phase === 'REVEALED'
                            ? 'border-slate-200 bg-slate-100 opacity-35 scale-95'
                            : 'border-slate-700 bg-slate-800 hover:border-blue-400'
                        }`}
                      >
                        <div
                          style={{
                            width: `${cardMetrics.emblemSize}px`,
                            height: `${cardMetrics.emblemSize}px`,
                          }}
                          className={`rounded-full border flex items-center justify-center transition-all ${
                            isHovered
                              ? 'border-white/70 bg-white/15 scale-105'
                              : 'border-slate-500/70 bg-white/5'
                          }`}
                        >
                          <span
                            style={{ fontSize: `${Math.round(cardMetrics.emblemSize * 0.52)}px` }}
                            className="text-white font-bold leading-none"
                          >
                            ?
                          </span>
                        </div>

                        <span
                          style={{ fontSize: `${cardMetrics.labelFontSize}px` }}
                          className={`font-semibold mt-1.5 transition-colors leading-none ${
                            isHovered ? 'text-white' : 'text-slate-300'
                          }`}
                        >
                          {isHovered ? '點擊翻牌' : '抽籤卡'}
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

      <div className="w-full flex flex-col items-center justify-end shrink-0 pt-1.5 pb-1 text-center">
        {phase === 'CHOOSING' && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleRandomPick();
              }}
              disabled={disabled}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base rounded-lg shadow-sm transition-colors active:scale-98 cursor-pointer whitespace-nowrap"
            >
              <Dices className="w-4 h-4" />
              <span>按【空白鍵】或點擊此處隨機抽一張</span>
            </button>
          </div>
        )}

        {phase === 'FLIPPING' && (
          <div className="inline-flex items-center gap-2 px-6 py-2.5 bg-slate-800 text-white font-semibold text-sm rounded-lg shadow-sm">
            <span>正在翻開所選牌卡...</span>
          </div>
        )}

        {phase === 'REVEALED' && (
          <div className="flex flex-col items-center gap-2.5 animate-in zoom-in-95 duration-200">
            {(() => {
              const specialMeta = winningNumber !== null ? getSpecialOptionMeta(winningNumber, activityType) : null;
              if (specialMeta) {
                return (
                  <div className="inline-flex items-center gap-2 px-7 py-3 bg-indigo-600 text-white font-bold text-lg sm:text-xl rounded-xl shadow-md border border-indigo-400">
                    <span>{specialMeta.resultBanner}</span>
                  </div>
                );
              }
              const labelName = winningNumber !== null ? numberLabelMap?.get(winningNumber) || `${winningNumber} 號` : '';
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
              className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-2xs cursor-pointer transition-colors whitespace-nowrap"
            >
              {(winningNumber !== null && getSpecialOptionMeta(winningNumber, activityType)?.confirmBtnText) ||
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
