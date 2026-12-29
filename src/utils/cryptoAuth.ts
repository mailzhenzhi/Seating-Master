function bufferToHex(buffer: ArrayBuffer): string {
  const byteArray = new Uint8Array(buffer);
  return Array.from(byteArray)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSalt(): string {
  const array = new Uint8Array(16);
  window.crypto.getRandomValues(array);
  return bufferToHex(array.buffer);
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${password}`);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  return bufferToHex(hashBuffer);
}

export async function verifyPassword(
  passwordAttempt: string,
  salt: string,
  storedHash: string
): Promise<boolean> {
  if (!passwordAttempt || !salt || !storedHash) return false;
  const computedHash = await hashPassword(passwordAttempt, salt);
  return computedHash.toLowerCase() === storedHash.toLowerCase();
}

export function generateRandomNumericPassword(length: number = 6): string {
  const array = new Uint32Array(length);
  window.crypto.getRandomValues(array);
  return Array.from(array)
    .map((num) => (num % 10).toString())
    .join('');
}

export interface PasswordRuleResult {
  hasUpper: boolean;
  hasLower: boolean;
  hasDigit: boolean;
  hasSpecial: boolean;
  hasMinLength: boolean;
  isValid: boolean;
}

export function validatePasswordPolicy(password: string): PasswordRuleResult {
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password);
  const hasMinLength = password.length >= 8;

  const isValid = hasUpper && hasLower && hasDigit && hasSpecial && hasMinLength;

  return {
    hasUpper,
    hasLower,
    hasDigit,
    hasSpecial,
    hasMinLength,
    isValid,
  };
}
