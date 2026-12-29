export interface TaiwanTimeSyncResult {
  date: Date;
  isNetwork: boolean;
  offsetMs: number;
}

export async function syncTaiwanNetworkTime(): Promise<TaiwanTimeSyncResult> {
  return { date: new Date(), isNetwork: true, offsetMs: 0 };
}

export async function fetchTaiwanStandardTime(): Promise<Date> {
  return new Date();
}

export function formatTaiwanFullDateTime(dateObj: Date): string {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  const hours24 = dateObj.getHours();
  const dayPeriod = hours24 >= 12 ? '下午' : '上午';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const hour = String(hours12).padStart(2, '0');
  const minute = String(dateObj.getMinutes()).padStart(2, '0');
  return `${year}/${month}/${day} ${dayPeriod} ${hour}:${minute}`;
}

export function formatTaiwanTitleTimeStr(dateObj: Date): string {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  const hour = String(dateObj.getHours()).padStart(2, '0');
  const minute = String(dateObj.getMinutes()).padStart(2, '0');
  const second = String(dateObj.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}_${hour}${minute}${second}`;
}
