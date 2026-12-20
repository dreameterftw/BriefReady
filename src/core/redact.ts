/** One-click redaction of emails and phone numbers before anything leaves the device. */
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
// A phone is 10-15 digits, optionally with +, spaces, dots, dashes or brackets between them.
const PHONE = /(?<![\p{L}\p{N}(])(?:\+|\()?\d[\d\s().-]{8,18}\d(?![\p{L}\p{N}])/gu;

const digitCount = (s: string) => (s.match(/\d/g) ?? []).length;

export interface RedactionResult {
  text: string;
  emails: number;
  phones: number;
}

export function redact(input: string): RedactionResult {
  let emails = 0;
  let phones = 0;
  const text = input
    .replace(EMAIL, () => {
      emails++;
      return '[email]';
    })
    .replace(PHONE, (m) => {
      const n = digitCount(m);
      // Leave dates (2027-03-15) and short numbers alone.
      if (n < 10 || n > 15 || /^\d{4}-\d{2}-\d{2}$/.test(m.trim())) return m;
      phones++;
      return '[phone]';
    });
  return { text, emails, phones };
}

export function countRedactable(input: string): number {
  const r = redact(input);
  return r.emails + r.phones;
}
