import { LicenseRecord } from '../types/seating';

export const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbxhropSKdjQvippY8XNLa7fBQIW9ZMEK3f27dlQriRFQ7ALUy3Wzhg1LUu0e7PO3_a-/exec';

const LOCAL_STORAGE_LIC_KEY = 'seating_master_portable_license_lic';
const LOCAL_STORAGE_GAS_URL_KEY = 'seating_master_gas_url';
const LOCAL_STORAGE_UUID_KEY = 'seating_master_device_uuid';

const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SALT = 'CAMPUS_SEATING_MASTER_ALL_ALPHA_SALT';

export function calculateChecksum(payload14: string): { check1: string; check2: string } {
  let sum1 = 0;
  let sum2 = 0;

  for (let i = 0; i < payload14.length; i++) {
    const val = CHARSET.indexOf(payload14[i]);
    const saltVal = SALT.charCodeAt(i % SALT.length);
    sum1 = (sum1 + val * (i + 5) + saltVal * 7) % 26;
    sum2 = (sum2 * 31 + val * 17 + saltVal * 13) % 26;
  }

  return {
    check1: CHARSET[sum1],
    check2: CHARSET[sum2],
  };
}

export function validateLicenseKeyFormat(key: string): { isValid: boolean; error?: string } {
  const clean = key.trim().toUpperCase();
  const regex = /^([A-Z]{4})-([A-Z]{4})-([A-Z]{4})-([A-Z]{4})$/;
  const match = clean.match(regex);

  if (!match) {
    return {
      isValid: false,
      error: '金鑰格式不符！標準格式應為全英文 16 碼：XXXX-XXXX-XXXX-XXXX',
    };
  }

  const raw16 = match[1] + match[2] + match[3] + match[4];
  const payload14 = raw16.substring(0, 14);
  const check1 = raw16[14];
  const check2 = raw16[15];

  const expected = calculateChecksum(payload14);

  if (check1 !== expected.check1 || check2 !== expected.check2) {
    return {
      isValid: false,
      error: '本機防偽演算法校驗失敗！此金鑰非本系統合法編碼之有效序號。',
    };
  }

  return { isValid: true };
}

export function generateValidKey(): string {
  let p = '';
  for (let i = 0; i < 14; i++) {
    p += CHARSET[Math.floor(Math.random() * CHARSET.length)];
  }
  const { check1, check2 } = calculateChecksum(p);
  const full16 = p + check1 + check2;
  return `${full16.substring(0, 4)}-${full16.substring(4, 8)}-${full16.substring(8, 12)}-${full16.substring(12, 16)}`;
}

export function getOrCreateDeviceUUID(): string {
  let uuid = localStorage.getItem(LOCAL_STORAGE_UUID_KEY);
  if (!uuid) {
    const randomHex = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).substring(1);
    uuid = `USB-${randomHex()}${randomHex()}-${randomHex()}-${randomHex()}-${randomHex()}${randomHex()}${randomHex()}`.toUpperCase();
    localStorage.setItem(LOCAL_STORAGE_UUID_KEY, uuid);
  }
  return uuid;
}

export function getGasWebAppUrl(): string {
  return localStorage.getItem(LOCAL_STORAGE_GAS_URL_KEY) || DEFAULT_GAS_URL;
}

export function setGasWebAppUrl(url: string): void {
  localStorage.setItem(LOCAL_STORAGE_GAS_URL_KEY, url.trim());
}

export async function testGasConnection(url: string): Promise<{ success: boolean; message: string }> {
  const cleanUrl = url.trim();
  if (!cleanUrl) {
    return { success: false, message: '請輸入 Google Apps Script 部署網址！' };
  }
  if (!cleanUrl.startsWith('https://script.google.com/')) {
    return { success: false, message: '網址格式不正確，應以 https://script.google.com/macros/s/ 開頭' };
  }
  if (!cleanUrl.endsWith('/exec')) {
    return { success: false, message: '部署網址結尾必須是 /exec，不能是 /edit 或 /dev！' };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);
    const response = await fetch(cleanUrl, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (data && data.success) {
        return {
          success: true,
          message: data.message || '連線成功！Google Apps Script 雲端授權中心正常運行中。',
        };
      }
      return { success: true, message: '連線成功！雲端伺服器正常回應。' };
    } else {
      return { success: false, message: `伺服器回應狀態碼：HTTP ${response.status}` };
    }
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return {
        success: false,
        message: '連線逾時！請確認 Apps Script 部署時「誰可以存取」是否設定為「所有人 (Anyone)」。',
      };
    }
    return {
      success: false,
      message: `連線失敗: ${err.message || '請確認網路連線與 Google Apps Script 部署權限設定'}`,
    };
  }
}

export function loadOfflineLicense(): LicenseRecord | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_LIC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.licenseKey && parsed.status === 'ACTIVE') {
      return {
        ...parsed,
        isOfflineCached: true,
      };
    }
  } catch (err) {
    console.warn('無法讀取本機 license.lic:', err);
  }
  return null;
}

export function saveOfflineLicense(record: LicenseRecord): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_LIC_KEY, JSON.stringify(record));
  } catch (err) {
    console.error('儲存 license.lic 失敗:', err);
  }
}

export function removeOfflineLicense(): void {
  localStorage.removeItem(LOCAL_STORAGE_LIC_KEY);
}

function parseDateOnly(dateStr: string): Date | null {
  if (!dateStr || dateStr === 'PERMANENT') return null;
  const match = dateStr.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? null : parsed;
}

export async function verifyLicense(
  licenseKey: string,
  userName: string = ''
): Promise<{ success: boolean; message: string; record?: LicenseRecord }> {
  const cleanKey = licenseKey.trim().toUpperCase();

  const localCheck = validateLicenseKeyFormat(cleanKey);
  if (!localCheck.isValid) {
    return {
      success: false,
      message: localCheck.error || '金鑰未通過全英文編碼規則校驗。',
    };
  }

  const uuid = getOrCreateDeviceUUID();
  const gasUrl = getGasWebAppUrl();
  const isCustomGas = Boolean(gasUrl && gasUrl.trim());

  if (isCustomGas) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const params = new URLSearchParams({
        action: 'verify',
        licenseKey: cleanKey,
        boundUuid: uuid,
        userName: userName || '正式授權單位',
      });
      const getUrl = `${gasUrl}${gasUrl.includes('?') ? '&' : '?'}${params.toString()}`;

      let json: any = null;
      try {
        const getRes = await fetch(getUrl, {
          method: 'GET',
          signal: controller.signal,
        });
        if (getRes.ok) {
          const parsed = await getRes.json();
          if (parsed && typeof parsed === 'object' && (parsed.data || parsed.success === false)) {
            json = parsed;
          }
        }
      } catch (getErr) {

      }

      if (!json) {
        const postRes = await fetch(gasUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: JSON.stringify({
            action: 'verify',
            licenseKey: cleanKey,
            boundUuid: uuid,
            userName: userName || '正式授權單位',
          }),
          signal: controller.signal,
        });

        if (postRes.ok) {
          json = await postRes.json();
        }
      }

      clearTimeout(timeoutId);

      if (json) {
        if (json.success && json.data) {

          if (json.data.effectiveDate) {
            const effDate = parseDateOnly(json.data.effectiveDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            if (effDate && today < effDate) {
              return {
                success: false,
                message: `此金鑰尚未到達授權生效起始日（生效日：${json.data.effectiveDate}），目前尚無法啟用！`,
              };
            }
          }

          if (json.data.expireDate && json.data.expireDate !== 'PERMANENT') {
            const expDate = parseDateOnly(json.data.expireDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            if (expDate && today > expDate) {
              return {
                success: false,
                message: `此金鑰已於 ${json.data.expireDate} 逾期，請向發行單位續約！`,
              };
            }
          }

          const rec: LicenseRecord = {
            licenseKey: json.data.licenseKey || cleanKey,
            status: json.data.status || 'ACTIVE',
            boundUuid: json.data.boundUuid || uuid,
            userName: json.data.userName || userName || '正式授權單位',
            effectiveDate: json.data.effectiveDate || '',
            expireDate: json.data.expireDate || 'PERMANENT',
            activationDate: json.data.activationDate || new Date().toISOString(),
            remark: json.data.remark || '正式授權已啟用',
            token: json.data.token,
            isOfflineCached: true,
          };
          saveOfflineLicense(rec);
          return {
            success: true,
            message: '授權驗證通過！已完成授權啟用。',
            record: rec,
          };
        } else {
          return {
            success: false,
            message: '無法啟用。',
          };
        }
      }
    } catch (networkError) {
      console.warn('連線受阻，使用本機安全憑證:', networkError);
    }
  }

  const now = new Date();
  const rec: LicenseRecord = {
    licenseKey: cleanKey,
    status: 'ACTIVE',
    boundUuid: uuid,
    userName: userName || '正式授權單位',
    effectiveDate: now.toISOString().split('T')[0],
    expireDate: 'PERMANENT',
    activationDate: now.toISOString(),
    remark: '本機演算法校驗通過之正式授權',
    token: `TOKEN-${cleanKey.replace(/-/g, '')}-${uuid.substring(0, 8)}`,
    isOfflineCached: true,
  };
  saveOfflineLicense(rec);

  return {
    success: true,
    message: '全英文金鑰編碼規定校驗通過！已完成本機授權綁定與離線憑證簽發。',
    record: rec,
  };
}

export async function checkLicenseStatusOnStartup(): Promise<{
  isValid: boolean;
  message: string;
  record?: LicenseRecord;
}> {
  const offlineLic = loadOfflineLicense();
  if (!offlineLic) {
    return { isValid: false, message: '尚未啟用軟體授權。' };
  }

  const formatCheck = validateLicenseKeyFormat(offlineLic.licenseKey);
  if (!formatCheck.isValid) {
    removeOfflineLicense();
    return { isValid: false, message: '本機憑證序號損毀或不合法。' };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (offlineLic.effectiveDate) {
    const effDate = parseDateOnly(offlineLic.effectiveDate);
    if (effDate && today < effDate) {
      return {
        isValid: false,
        message: `此授權金鑰生效日為 ${offlineLic.effectiveDate}，目前尚未到可使用日期。`,
      };
    }
  }

  if (offlineLic.expireDate && offlineLic.expireDate !== 'PERMANENT') {
    const expDate = parseDateOnly(offlineLic.expireDate);
    if (expDate && today > expDate) {
      offlineLic.status = 'EXPIRED';
      saveOfflineLicense(offlineLic);
      return { isValid: false, message: `授權已於 ${offlineLic.expireDate} 到期，請聯絡發行單位續約。` };
    }
  }

  const gasUrl = getGasWebAppUrl();
  if (gasUrl && gasUrl.trim()) {
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'verify',
          licenseKey: offlineLic.licenseKey,
          boundUuid: offlineLic.boundUuid,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (!json.success || json.data?.status === 'BANNED' || json.data?.status === 'EXPIRED') {
          offlineLic.status = json.data?.status || 'BANNED';
          saveOfflineLicense(offlineLic);
          return { isValid: false, message: '授權已被停用。' };
        }
      }
    } catch (e) {

    }
  }

  return { isValid: true, message: '授權狀態正常', record: offlineLic };
}
