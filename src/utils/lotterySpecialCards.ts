export type SpecialOptionType = 'friend' | 'teacher' | 'again';

export interface SpecialOptionCounts {
  friend: number;
  teacher: number;
  again: number;
}

export interface SpecialOptionMeta {
  type: SpecialOptionType;
  shortWheelText: string;
  centerWheelText: string;
  cardTitle: string;
  fullTitle: string;
  resultBanner: string;
  confirmBtnText: string;
  activeStageBadge: string;
  wheelColor: string;
}

export function isSpecialOption(num: number): boolean {
  return num < 0;
}

export function getSpecialOptionType(num: number): SpecialOptionType | null {
  if (num >= 0) return null;
  if (num <= -100 && num > -200) return 'friend';
  if (num <= -200 && num > -300) return 'teacher';
  if (num <= -300) return 'again';
  return 'again';
}

export function getSpecialOptionMeta(
  num: number,
  mode: 'draw_seat' | 'pick_seat' = 'draw_seat'
): SpecialOptionMeta | null {
  const type = getSpecialOptionType(num);
  if (!type) return null;

  const isPick = mode === 'pick_seat';

  switch (type) {
    case 'friend':
      return {
        type: 'friend',
        shortWheelText: isPick ? '同學代選' : '同學代抽',
        centerWheelText: isPick ? '同學代選' : '同學代抽',
        cardTitle: isPick ? '同學代選' : '同學代抽',
        fullTitle: isPick ? '由同學代選座位' : '由同學代抽一次',
        resultBanner: isPick
          ? '抽中輔助卡【同學代選】：請指派一位同學協助選擇座位'
          : '抽中輔助卡【同學代抽】：請指派一位同學協助進行本次抽籤',
        confirmBtnText: isPick
          ? '點擊畫面任意處或按【空白鍵】前往選位'
          : '點擊畫面任意處或按【空白鍵】由同學代抽',
        activeStageBadge: isPick
          ? '目前狀態：由同學協助代選座位'
          : '目前狀態：由同學協助代抽',
        wheelColor: '#0284C7',
      };
    case 'teacher':
      return {
        type: 'teacher',
        shortWheelText: isPick ? '導師代選' : '導師代抽',
        centerWheelText: isPick ? '導師代選' : '導師代抽',
        cardTitle: isPick ? '導師代選' : '導師代抽',
        fullTitle: isPick ? '由導師代選座位' : '由導師代抽一次',
        resultBanner: isPick
          ? '抽中輔助卡【導師代選】：請導師協助選擇座位'
          : '抽中輔助卡【導師代抽】：請導師協助進行本次抽籤',
        confirmBtnText: isPick
          ? '點擊畫面任意處或按【空白鍵】前往選位'
          : '點擊畫面任意處或按【空白鍵】由導師代抽',
        activeStageBadge: isPick
          ? '目前狀態：由導師協助代選座位'
          : '目前狀態：由導師協助代抽',
        wheelColor: '#4F46E5',
      };
    case 'again':
      return {
        type: 'again',
        shortWheelText: '重新抽籤',
        centerWheelText: '重新抽籤',
        cardTitle: '重新抽籤',
        fullTitle: '重新抽籤一次',
        resultBanner: '抽中輔助卡【重新抽籤】：本輪可重新進行一次抽籤',
        confirmBtnText: '點擊畫面任意處或按【空白鍵】重新抽籤',
        activeStageBadge: '目前狀態：重新抽籤',
        wheelColor: '#0F766E',
      };
  }
}

export function buildSpecialOptionPool(counts: SpecialOptionCounts): number[] {
  const pool: number[] = [];
  for (let i = 1; i <= counts.friend; i++) {
    pool.push(-100 - i);
  }
  for (let i = 1; i <= counts.teacher; i++) {
    pool.push(-200 - i);
  }
  for (let i = 1; i <= counts.again; i++) {
    pool.push(-300 - i);
  }
  return pool;
}
