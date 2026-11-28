/**
 * Display formatting only. The app never computes money (audit A13); it formats values the server
 * has already computed.
 */

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats a rupee amount with Indian digit grouping, e.g. `₹12,34,567.50`. */
export function formatINR(amount: number): string {
  return inr.format(amount);
}

/** Masks an account number to its last four characters (audit A24). */
export function maskAccountNumber(value: string): string {
  const trimmed = value.replace(/\s+/g, '');
  if (trimmed.length <= 4) return trimmed;
  return `${'•'.repeat(Math.min(trimmed.length - 4, 8))}${trimmed.slice(-4)}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * App-wide date-time format, identical to the web `formatDateTime`: `04 Jan 2026, 10:30 AM`
 * (local time). Returns an empty string for a missing value and the input unchanged for an
 * unparseable string.
 */
export function formatDateTime(input?: string | Date | null): string {
  if (!input) return '';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return typeof input === 'string' ? input : '';
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${pad2(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad2(h)}:${pad2(d.getMinutes())} ${ampm}`;
}

/**
 * App-wide date format, identical to the web `formatDate`: `04 Jan 2026`. Accepts `2026-01-04`,
 * `2026-01-04T10:30:00Z`, `04/01/2026` or a Date. Anything unrecognised is returned unchanged;
 * empty input gives an empty string.
 */
export function formatDate(input?: string | Date | null): string {
  if (input === null || input === undefined || input === '') return '';
  const make = (d: number, m: number, y: number) => `${pad2(d)} ${MONTHS[m - 1]} ${y}`;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime())
      ? ''
      : make(input.getDate(), input.getMonth() + 1, input.getFullYear());
  }
  const s = String(input).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(s);
  if (m) return make(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return make(Number(m[1]), Number(m[2]), Number(m[3]));
  return s;
}
