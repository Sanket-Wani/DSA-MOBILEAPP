/**
 * Date entry without a date-picker library: dates are typed as `dd/mm/yyyy` (also `dd Mon yyyy`,
 * as shown elsewhere, and `yyyy-mm-dd`) and stored as `yyyy-mm-dd`, the format the backend uses.
 */

const pad = (n: number) => String(n).padStart(2, '0');

export const todayIso = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** `dd Mon yyyy`, `dd/mm/yyyy` or `yyyy-mm-dd` -> `yyyy-mm-dd`, or null when it is not a real date. */
export function parseDateInput(text: string): string | null {
  const t = text.trim();
  const named = /^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})$/.exec(t);
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const [y, m, d] = named
    ? [Number(named[3]), MONTHS.indexOf((named[2] ?? '').toLowerCase()) + 1, Number(named[1])]
    : dmy
      ? [Number(dmy[3]), Number(dmy[2]), Number(dmy[1])]
      : ymd
        ? [Number(ymd[1]), Number(ymd[2]), Number(ymd[3])]
        : [0, 0, 0];
  const date = new Date(y, m - 1, d);
  if (!y || !m || date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    return null;
  }
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** `yyyy-mm-dd` -> `dd/mm/yyyy` for an input box (anything else is returned unchanged). */
export function toInputDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}
