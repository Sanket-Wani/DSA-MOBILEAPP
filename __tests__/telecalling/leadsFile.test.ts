import * as fs from 'fs';
import * as path from 'path';

import {
  buildSampleCsv,
  invalidStructureMessage,
  leadsFromRows,
  MAX_UPLOAD_BYTES,
  parseCsv,
  parseLeadsFile,
  SAMPLE_ROWS,
  UPLOAD_MESSAGES,
  type PickedFile,
} from '@/features/telecalling/leadsFile';

const fixture = (name: string): Buffer =>
  fs.readFileSync(path.join(__dirname, '..', 'fixtures', name));

/** A picked file backed by in-memory content (the way Expo's File reads it). */
function picked(name: string, content: string | Buffer, size?: number): PickedFile {
  const buffer = typeof content === 'string' ? Buffer.from(content, 'utf8') : content;
  return {
    name,
    size: size ?? buffer.byteLength,
    text: async () => buffer.toString('utf8'),
    arrayBuffer: async () =>
      buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer,
  };
}

describe('parseCsv', () => {
  it('parses simple rows, CRLF and LF alike', () => {
    expect(parseCsv('a,b\r\n1,2\n3,4')).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
  });

  it('handles quoted fields with commas, escaped quotes and newlines', () => {
    expect(parseCsv('Name,Phone\n"Doe, Jane",9\n"Say ""hi""","line1\nline2"')).toEqual([
      ['Name', 'Phone'],
      ['Doe, Jane', '9'],
      ['Say "hi"', 'line1\nline2'],
    ]);
  });

  it('strips a byte-order mark and keeps an unterminated last row', () => {
    expect(parseCsv('﻿Name,Phone\nA,1')).toEqual([
      ['Name', 'Phone'],
      ['A', '1'],
    ]);
  });

  it('returns no rows for empty input', () => {
    expect(parseCsv('')).toEqual([]);
  });

  it('keeps empty fields', () => {
    expect(parseCsv('a,,c')).toEqual([['a', '', 'c']]);
  });
});

describe('leadsFromRows', () => {
  it('builds masked pending leads from a Name / Phone Number header', () => {
    const result = leadsFromRows([
      ['Name', 'Phone Number'],
      ['Test One', '9876543210'],
      ['Test Two', '9123456789'],
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.contacts).toHaveLength(2);
    expect(result.contacts[0]).toMatchObject({
      name: 'Test One',
      rawPhone: '9876543210',
      maskedPhone: '98******10',
      status: 'pending',
    });
    expect(new Set(result.contacts.map((c) => c.id)).size).toBe(2);
  });

  it.each([
    ['Name', 'Phone Number'],
    ['NAME', 'PHONE NUMBER'],
    ['  name ', 'phone_number'],
    ['Name', 'Phone-Number'],
  ])('accepts the template headers written as "%s" and "%s"', (nameHeader, phoneHeader) => {
    const result = leadsFromRows([
      [nameHeader, phoneHeader],
      ['Test One', '9876543210'],
    ]);
    expect(result.ok).toBe(true);
  });

  it.each([
    ['Name', 'Phone'],
    ['Full Name', 'Mobile No.'],
    ['Client Name', 'Contact Number'],
    ['Lead Name', 'phone_no'],
  ])('refuses the headers "%s" and "%s": they are not the template', (nameHeader, phoneHeader) => {
    const result = leadsFromRows([
      [nameHeader, phoneHeader],
      ['Test One', '9876543210'],
    ]);
    expect(result.ok).toBe(false);
  });

  it('finds the columns in any position', () => {
    const result = leadsFromRows([
      ['City', 'Phone Number', 'Name'],
      ['Pune', '9876543210', 'Test One'],
    ]);
    expect(result).toMatchObject({
      ok: true,
      contacts: [{ name: 'Test One', rawPhone: '9876543210' }],
    });
  });

  it('accepts numeric cells and trims values', () => {
    const result = leadsFromRows([
      ['Name', 'Phone Number'],
      ['  Test One  ', 9876543210],
    ]);
    expect(result).toMatchObject({
      ok: true,
      contacts: [{ name: 'Test One', rawPhone: '9876543210' }],
    });
  });

  it('skips empty rows and rows missing the name or the phone', () => {
    const result = leadsFromRows([
      ['Name', 'Phone Number'],
      [],
      ['', ''],
      ['Test One', ''],
      ['', '9876543210'],
      ['Test Two', '9123456789'],
    ]);
    expect(result).toMatchObject({ ok: true, contacts: [{ name: 'Test Two' }] });
  });

  it('refuses a file with no data rows', () => {
    expect(leadsFromRows([['Name', 'Phone Number']])).toEqual({
      ok: false,
      error: UPLOAD_MESSAGES.notEnoughData,
    });
    expect(leadsFromRows([])).toEqual({ ok: false, error: UPLOAD_MESSAGES.notEnoughData });
  });

  it('refuses a file missing the Name or Phone column and lists the headers found', () => {
    expect(
      leadsFromRows([
        ['Name', 'Email'],
        ['Test One', 'x@example.test'],
      ]),
    ).toEqual({
      ok: false,
      error:
        "Invalid file structure! The file must contain both 'Name' and 'Phone Number' columns. Found columns: [Name, Email]. Please check your headers and upload again.",
    });
    expect(
      leadsFromRows([
        ['', null],
        ['A', 'B'],
      ]),
    ).toEqual({
      ok: false,
      error: invalidStructureMessage('None'),
    });
  });

  it('refuses a file where no row has both values', () => {
    expect(
      leadsFromRows([
        ['Name', 'Phone Number'],
        ['Test One', ''],
        ['', '9'],
      ]),
    ).toEqual({
      ok: false,
      error: UPLOAD_MESSAGES.noValidRows,
    });
  });
});

describe('parseLeadsFile', () => {
  it('reads a CSV', async () => {
    const result = await parseLeadsFile(
      picked('leads.csv', 'Name,Phone Number\nTest One,9876543210\nTest Two,9123456789\n'),
    );
    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect(result.contacts.map((c) => c.name)).toEqual(['Test One', 'Test Two']);
  });

  it('is case-insensitive about the extension', async () => {
    const result = await parseLeadsFile(
      picked('LEADS.CSV', 'Name,Phone Number\nTest One,9876543210'),
    );
    expect(result.ok).toBe(true);
  });

  it('reads a real Excel .xlsx (numeric and text phones, blank and incomplete rows)', async () => {
    const result = await parseLeadsFile(picked('leads.xlsx', fixture('leads-valid.xlsx')));
    expect(result).toMatchObject({ ok: true });
    if (!result.ok) return;
    expect(result.contacts.map((c) => [c.name, c.rawPhone, c.maskedPhone])).toEqual([
      ['Test Lead One', '9876543210', '98******10'],
      ['Test Lead Two', '+91 98765 43211', '+91 98******11'],
      ['Test Lead Four', '9123456780', '91******80'],
    ]);
  });

  it('reports the columns of an .xlsx that lacks a phone column', async () => {
    const result = await parseLeadsFile(picked('x.xlsx', fixture('leads-bad-columns.xlsx')));
    expect(result).toEqual({ ok: false, error: invalidStructureMessage('Name, Email') });
  });

  it('reports an .xlsx with only a header row', async () => {
    const result = await parseLeadsFile(picked('x.xlsx', fixture('leads-header-only.xlsx')));
    expect(result).toEqual({ ok: false, error: UPLOAD_MESSAGES.notEnoughData });
  });

  it('refuses legacy .xls with its own message', async () => {
    expect(await parseLeadsFile(picked('old.xls', 'x'))).toEqual({
      ok: false,
      error: UPLOAD_MESSAGES.legacyXls,
    });
  });

  it.each(['notes.txt', 'photo.png', 'leads', 'leads.csv.exe', 'archive.xlsx.zip'])(
    'refuses the file type of "%s"',
    async (name) => {
      expect(await parseLeadsFile(picked(name, 'x'))).toEqual({
        ok: false,
        error: UPLOAD_MESSAGES.invalidType,
      });
    },
  );

  it('refuses a file over 5 MB without reading it', async () => {
    const file = picked('big.csv', 'Name,Phone Number\nA,1', MAX_UPLOAD_BYTES + 1);
    const text = jest.spyOn(file, 'text');
    expect(await parseLeadsFile(file)).toEqual({ ok: false, error: UPLOAD_MESSAGES.tooLarge });
    expect(text).not.toHaveBeenCalled();
  });

  it('accepts a file of exactly 5 MB', async () => {
    const result = await parseLeadsFile(
      picked('edge.csv', 'Name,Phone Number\nTest One,9876543210', MAX_UPLOAD_BYTES),
    );
    expect(result.ok).toBe(true);
  });

  it('reports a damaged .xlsx generically, without parser internals or content', async () => {
    const result = await parseLeadsFile(picked('broken.xlsx', 'this is not a zip file'));
    expect(result).toEqual({ ok: false, error: UPLOAD_MESSAGES.unreadable });
  });

  it('never throws, even if reading the file fails', async () => {
    const file: PickedFile = {
      name: 'x.csv',
      size: 10,
      text: async () => {
        throw new Error('secret path /data/user/0/private');
      },
      arrayBuffer: async () => new ArrayBuffer(0),
    };
    const result = await parseLeadsFile(file);
    expect(result).toEqual({ ok: false, error: UPLOAD_MESSAGES.unreadable });
    expect(JSON.stringify(result)).not.toContain('secret');
  });
});

describe('sample template', () => {
  it('has the web headers and the six sample leads', () => {
    const csv = buildSampleCsv();
    expect(csv.split('\r\n')[0]).toBe('Name,Phone Number');
    expect(SAMPLE_ROWS).toHaveLength(6);
    expect(csv).toContain('Rahul Sharma,9820112345');
    expect(csv).toContain('Ananya Verma,9845671234');
  });

  it('uploads back successfully (round trip)', async () => {
    const result = await parseLeadsFile(
      picked('telecalling_sample_template.csv', buildSampleCsv()),
    );
    expect(result).toMatchObject({ ok: true });
    if (result.ok) {
      expect(result.contacts).toHaveLength(6);
      expect(result.contacts[0]).toMatchObject({ name: 'Rahul Sharma', maskedPhone: '98******45' });
    }
  });
});

describe('parseLeadsFile: names without an extension (Android document providers)', () => {
  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const withType = (name: string, content: string | Buffer, type: string | null) => ({
    ...picked(name, content),
    type,
  });

  it('reads an .xlsx whose name has no extension, by MIME type', async () => {
    const result = await parseLeadsFile(
      withType('msf:1234', fixture('leads-valid.xlsx'), XLSX_MIME),
    );
    expect(result.ok).toBe(true);
  });

  it('reads it by its first bytes when the MIME type is generic or missing', async () => {
    for (const type of ['application/octet-stream', null, '']) {
      const result = await parseLeadsFile(withType('msf:1234', fixture('leads-valid.xlsx'), type));
      expect(result.ok).toBe(true);
    }
  });

  it('reads a .csv by MIME type', async () => {
    const result = await parseLeadsFile(
      withType('msf:99', 'Name,Phone Number\nTest One,9876543210', 'text/csv'),
    );
    expect(result).toMatchObject({ ok: true, contacts: [{ name: 'Test One' }] });
  });

  it('treats application/vnd.ms-excel as csv unless it is an old binary .xls', async () => {
    const csv = await parseLeadsFile(
      withType('msf:99', 'Name,Phone Number\nTest One,9876543210', 'application/vnd.ms-excel'),
    );
    expect(csv.ok).toBe(true);
    const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]);
    expect(await parseLeadsFile(withType('msf:99', ole, 'application/vnd.ms-excel'))).toEqual({
      ok: false,
      error: UPLOAD_MESSAGES.legacyXls,
    });
  });

  it('still refuses other file types', async () => {
    for (const [name, type] of [
      ['msf:5', 'image/png'],
      ['msf:5', 'application/pdf'],
      ['photo.png', XLSX_MIME],
      ['notes.txt', 'text/plain'],
    ] as const) {
      expect(await parseLeadsFile(withType(name, 'x', type))).toEqual({
        ok: false,
        error: UPLOAD_MESSAGES.invalidType,
      });
    }
    // no extension, unknown type and not a spreadsheet
    expect(await parseLeadsFile(withType('msf:5', 'just text', null))).toEqual({
      ok: false,
      error: UPLOAD_MESSAGES.invalidType,
    });
  });
});
