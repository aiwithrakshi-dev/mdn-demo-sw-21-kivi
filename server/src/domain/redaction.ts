/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

// Verhoeff algorithm tables for 12-digit Aadhaar-like validation
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export function isValidVerhoeff(numStr: string): boolean {
  const digits = numStr.replace(/\D/g, '');
  if (digits.length !== 12 || /^[01]/.test(digits)) return false;
  let c = 0;
  const rev = digits.split('').reverse().map(Number);
  for (let i = 0; i < rev.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][rev[i]]];
  }
  return c === 0;
}

export function isValidLuhn(numStr: string): boolean {
  const digits = numStr.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export interface RedactionMatch {
  kind: 'PHONE' | 'EMAIL' | 'CARD' | 'AADHAAR' | 'BANK_ACCOUNT' | 'IFSC' | 'OTP';
  rawLength: number;
  tag: string;
}

export interface RedactionResult {
  redacted: string;
  matches: RedactionMatch[];
  hasSensitiveReadback: boolean; // true for CARD, AADHAAR, BANK_ACCOUNT
}

export function redactText(input: string): RedactionResult {
  const matches: RedactionMatch[] = [];
  let text = input;

  // 1. Emails
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (m) => {
    matches.push({ kind: 'EMAIL', rawLength: m.length, tag: '[EMAIL]' });
    return '[EMAIL]';
  });

  // 2. Card numbers (13-19 digits with optional spaces/dashes, Luhn-checked)
  text = text.replace(/\b(?:\d[ -]?){13,19}\b/g, (m) => {
    const clean = m.replace(/\D/g, '');
    if (clean.length >= 13 && clean.length <= 19 && isValidLuhn(clean)) {
      matches.push({ kind: 'CARD', rawLength: m.length, tag: '[CARD]' });
      return '[CARD]';
    }
    return m;
  });

  // 3. Aadhaar-like 12-digit numbers (Verhoeff-checked)
  text = text.replace(/\b(?:\d{4}[ -]?\d{4}[ -]?\d{4})\b/g, (m) => {
    const clean = m.replace(/\D/g, '');
    if (clean.length === 12 && isValidVerhoeff(clean)) {
      matches.push({ kind: 'AADHAAR', rawLength: m.length, tag: '[AADHAAR]' });
      return '[AADHAAR]';
    }
    return m;
  });

  // 4. IFSC codes (4 uppercase letters, 0, 6 alphanumeric)
  text = text.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, (m) => {
    matches.push({ kind: 'IFSC', rawLength: m.length, tag: '[IFSC]' });
    return '[IFSC]';
  });

  // 5. Indian phone numbers (+91 or 0 prefix or standalone 10-digit starting 6-9)
  text = text.replace(/(?:\+91[\s-]?|0)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, (m) => {
    matches.push({ kind: 'PHONE', rawLength: m.length, tag: '[PHONE]' });
    return '[PHONE]';
  });

  // 6. Bank account numbers (context-driven 9-18 digits)
  text = text.replace(
    /\b(account(?:\s+number|\s+no\.?)?\s*(?:is|:)?\s*)(\d{9,18})\b/gi,
    (_m, prefix, digits) => {
      matches.push({ kind: 'BANK_ACCOUNT', rawLength: digits.length, tag: '[BANK_ACCOUNT]' });
      return `${prefix}[BANK_ACCOUNT]`;
    },
  );

  // 7. Spoken / written OTP codes (4-6 digits near OTP / code / verification)
  text = text.replace(
    /\b((?:otp|one[- ]time\s+(?:code|password)|verification\s+code)\s*(?:is|:)?\s*)(\d{4,6})\b/gi,
    (_m, prefix, digits) => {
      matches.push({ kind: 'OTP', rawLength: digits.length, tag: '[OTP]' });
      return `${prefix}[OTP]`;
    },
  );

  const hasSensitiveReadback = matches.some(
    (m) => m.kind === 'CARD' || m.kind === 'AADHAAR' || m.kind === 'BANK_ACCOUNT',
  );

  return { redacted: text, matches, hasSensitiveReadback };
}
