/**
 * Report export. The web writes an .xlsx file; the app has no spreadsheet-writing library in its
 * approved list, so it writes a CSV with the same columns and a total row, which Excel opens.
 */

export type CsvCell = string | number;

const escape = (cell: CsvCell): string => {
  const text = String(cell);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** `header` and `rows` as CSV text with a UTF-8 byte-order mark (so Excel reads it correctly). */
export function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [header, ...rows].map((row) => row.map(escape).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** `GST_Report_Mavin_Credits_2026_M11.csv` (the web's naming, with .csv). */
export function reportFileName(prefix: string, firmName: string, year: string, month: string) {
  return `${prefix}_Report_${firmName.replace(/[^a-zA-Z0-9]/g, '_')}_${year}_M${month}.csv`;
}
