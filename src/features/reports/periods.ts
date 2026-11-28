/** Month, year and firm choices of the monthly reports (GST, TDS), as in the web. */

export const MONTHS = [
  '01 - January',
  '02 - February',
  '03 - March',
  '04 - April',
  '05 - May',
  '06 - June',
  '07 - July',
  '08 - August',
  '09 - September',
  '10 - October',
  '11 - November',
  '12 - December',
].map((label, i) => ({ value: String(i + 1), label }));

export const YEARS = ['2024', '2025', '2026', '2027'].map((y) => ({ value: y, label: y }));

/** The period the report opens on: the current month and year. */
export const currentPeriod = (now: Date = new Date()) => ({
  month: String(now.getMonth() + 1),
  year: String(now.getFullYear()),
});

export const monthLabel = (month: string) => MONTHS.find((m) => m.value === month)?.label ?? month;
