/**
 * Masks a phone number for display. Ported exactly from the web `maskPhoneNumber`:
 * a 10-digit number `9876543210` becomes `98******10`; `+91` / `91` prefixed numbers keep a
 * `+91 ` prefix. The raw number is never shown in the UI.
 */
export function maskPhoneNumber(phone: string): string {
  if (!phone) return '—';
  const cleaned = String(phone).replace(/[\s\-()]/g, '');

  if (cleaned.startsWith('+91') && cleaned.length >= 12) {
    const core = cleaned.slice(3);
    if (core.length >= 10) {
      return `+91 ${core.slice(0, 2)}******${core.slice(-2)}`;
    }
    return `+91 ${core.slice(0, 2)}****${core.slice(-2)}`;
  } else if (cleaned.startsWith('91') && cleaned.length >= 12) {
    const core = cleaned.slice(2);
    if (core.length >= 10) {
      return `+91 ${core.slice(0, 2)}******${core.slice(-2)}`;
    }
  }

  // Standard 10 digit Indian number: 9876543210 -> 98******10
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 2)}******${cleaned.slice(8)}`;
  } else if (cleaned.length > 6) {
    const visibleStart = Math.min(2, Math.floor(cleaned.length / 4));
    const visibleEnd = Math.min(2, Math.floor(cleaned.length / 4));
    const maskLen = cleaned.length - visibleStart - visibleEnd;
    return `${cleaned.slice(0, visibleStart)}${'*'.repeat(Math.max(maskLen, 4))}${cleaned.slice(-visibleEnd)}`;
  }
  return cleaned.slice(0, 2) + '****';
}
