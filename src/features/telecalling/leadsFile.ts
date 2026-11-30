import { readSheet } from 'read-excel-file/universal';

import { maskPhoneNumber } from './phone';
import type { LeadContact } from './types';

/**
 * Lead import. Validation order and wording follow the web screen, except that only the
 * template's own headers are accepted, and with three documented differences (docs/modules/MOD-TC/PLAN.md): `.xls` is not supported, files over
 * 5 MB are refused, and parser internals are never shown. File content is only ever read in
 * memory and is never logged.
 */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const UPLOAD_MESSAGES = {
  invalidType: 'Invalid file type. Please upload only Excel (.xlsx) or CSV (.csv) files.',
  legacyXls:
    'Legacy .xls files are not supported. Please save the file as Excel (.xlsx) or CSV (.csv) and upload again.',
  tooLarge: 'The file is too large. Please upload a file up to 5 MB.',
  noSheets: 'The uploaded workbook contains no sheets.',
  notEnoughData:
    'The file does not have enough data. Please include a header row and at least one contact row.',
  noValidRows: 'No valid rows found. Please make sure the rows contain both Name and Phone Number.',
  unreadable: 'Failed to parse file. The file may be damaged or in an unsupported format.',
} as const;

export const invalidStructureMessage = (foundColumns: string): string =>
  `Invalid file structure! The file must contain both 'Name' and 'Phone Number' columns. Found columns: [${foundColumns}]. Please check your headers and upload again.`;

/**
 * The template's own headers, and only those (owner decision 2026-11-29): "Name" and "Phone
 * Number", ignoring case, spaces and punctuation ("PHONE NUMBER", "phone_number" and so on). Any
 * other wording ("Mobile", "Contact", ...) is refused as not matching the template.
 */
const NAME_HEADERS = ['name'];
const PHONE_HEADERS = ['phonenumber'];

export type LeadsParseResult = { ok: true; contacts: LeadContact[] } | { ok: false; error: string };

export type Cell = string | number | boolean | Date | null | undefined;

/**
 * Minimal RFC 4180 CSV parser: quoted fields, escaped quotes (`""`), commas and newlines inside
 * quotes, CRLF / LF / CR line ends, and a leading byte-order mark.
 */
export function parseCsv(input: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const normaliseHeader = (h: Cell): string =>
  String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

let leadCounter = 0;

/** Turns spreadsheet rows (first row = header) into leads, applying the web's validation. */
export function leadsFromRows(rows: readonly (readonly Cell[])[]): LeadsParseResult {
  if (!rows || rows.length < 2) {
    return { ok: false, error: UPLOAD_MESSAGES.notEnoughData };
  }

  const headerCells = rows[0] ?? [];
  const header = headerCells.map(normaliseHeader);
  const nameIndex = header.findIndex((h) => NAME_HEADERS.includes(h));
  const phoneIndex = header.findIndex((h) => PHONE_HEADERS.includes(h));

  if (nameIndex === -1 || phoneIndex === -1) {
    const found = headerCells.filter(Boolean).join(', ') || 'None';
    return { ok: false, error: invalidStructureMessage(found) };
  }

  const stamp = Date.now();
  const contacts: LeadContact[] = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const name = String(row[nameIndex] ?? '').trim();
    const rawPhone = String(row[phoneIndex] ?? '').trim();
    if (name && rawPhone) {
      leadCounter += 1;
      contacts.push({
        id: `lead-${stamp}-${leadCounter}`,
        name,
        rawPhone,
        maskedPhone: maskPhoneNumber(rawPhone),
        status: 'pending',
      });
    }
  }

  if (contacts.length === 0) {
    return { ok: false, error: UPLOAD_MESSAGES.noValidRows };
  }
  return { ok: true, contacts };
}

/** What `parseLeadsFile` needs from a picked file; satisfied by Expo's `File`. */
export interface PickedFile {
  name: string;
  /** MIME type reported by the system, when known. */
  type?: string | null;
  size: number;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot).toLowerCase();
};

type FileKind = '.csv' | '.xlsx' | '.xls' | 'invalid';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const XLS_MIME = 'application/vnd.ms-excel';
const CSV_MIMES = [
  'text/csv',
  'text/comma-separated-values',
  'text/x-csv',
  'application/csv',
  'application/x-csv',
];

/** First bytes of a file: `PK` is a zip (.xlsx), `D0 CF 11 E0` is an old Excel (.xls) file. */
async function sniff(file: PickedFile): Promise<'zip' | 'ole' | 'other'> {
  try {
    const head = new Uint8Array(await file.arrayBuffer()).subarray(0, 4);
    if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return 'zip';
    if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) return 'ole';
  } catch {
    // unreadable: treated as an unknown type below
  }
  return 'other';
}

/**
 * The file's kind from its name. Android document providers (Downloads, Drive) often hand over a
 * name with no extension (e.g. "msf:1234"), so only then are the MIME type and the file's first
 * bytes used. A name with another extension (.txt, .png, ...) is refused as before.
 */
async function detectKind(file: PickedFile): Promise<FileKind> {
  const ext = extensionOf(file.name);
  if (ext === '.csv' || ext === '.xlsx' || ext === '.xls') return ext;
  if (ext !== '') return 'invalid';

  const mime = (file.type ?? '').toLowerCase();
  if (mime === XLSX_MIME) return '.xlsx';
  if (CSV_MIMES.includes(mime)) return '.csv';
  if (mime === XLS_MIME) return (await sniff(file)) === 'ole' ? '.xls' : '.csv';
  if (mime !== '' && mime !== 'application/octet-stream') return 'invalid';

  const kind = await sniff(file);
  return kind === 'zip' ? '.xlsx' : kind === 'ole' ? '.xls' : 'invalid';
}

/** Validates and parses a picked `.csv` or `.xlsx` file. Never throws. */
export async function parseLeadsFile(file: PickedFile): Promise<LeadsParseResult> {
  const ext = await detectKind(file);
  if (ext === '.xls') return { ok: false, error: UPLOAD_MESSAGES.legacyXls };
  if (ext === 'invalid') return { ok: false, error: UPLOAD_MESSAGES.invalidType };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: UPLOAD_MESSAGES.tooLarge };

  try {
    if (ext === '.csv') {
      return leadsFromRows(parseCsv(await file.text()));
    }

    // Metro's inline requires evaluate the xlsx reader on first use, not at app start-up.
    let sheet: Cell[][];
    try {
      // A typed array (not a bare ArrayBuffer) so the reader does not depend on `instanceof ArrayBuffer`.
      sheet = (await readSheet(new Uint8Array(await file.arrayBuffer()))) as Cell[][];
    } catch (error) {
      if (error instanceof Error && error.name === 'SheetNotFoundError') {
        return { ok: false, error: UPLOAD_MESSAGES.noSheets };
      }
      throw error;
    }
    return leadsFromRows(sheet);
  } catch (error) {
    // The parser's message may describe file content or internals, so it is never shown to the
    // user; developers get the error type and message in the Metro log (never the file content).
    if (__DEV__) {
      console.warn(
        '[telecalling] could not read the uploaded file:',
        error instanceof Error ? `${error.name}: ${error.message}` : String(error),
      );
    }
    return { ok: false, error: UPLOAD_MESSAGES.unreadable };
  }
}

/** The web's six sample rows; also the template the user can share and upload back. */
export const SAMPLE_ROWS: readonly (readonly [string, string])[] = [
  ['Rahul Sharma', '9820112345'],
  ['Priya Deshmukh', '9819234567'],
  ['Amit Kulkarni', '9867345678'],
  ['Neha Joshi', '9833456789'],
  ['Vikram Patil', '9822567890'],
  ['Ananya Verma', '9845671234'],
];

/** The file kinds the system picker offers for a lead upload. */
export const LEADS_PICKER_MIME_TYPES = [XLSX_MIME, ...CSV_MIMES, XLS_MIME].join(',');

export const SAMPLE_FILE_NAME = 'telecalling_sample_template.csv';

export function buildSampleCsv(): string {
  return ['Name,Phone Number', ...SAMPLE_ROWS.map(([n, p]) => `${n},${p}`)].join('\r\n') + '\r\n';
}
