import { AppError } from '@/api/errors';
import {
  createFile,
  deleteFile,
  getFile,
  listFiles,
  previewFileId,
  updateFile,
  type FilePayload,
} from '@/api/files';
import { fetchMasterData } from '@/api/masterData';
import { formatDate } from '@/lib/format';

import { makeBackend, makeFile } from '../helpers/fakeBackend';

const payload: FilePayload = {
  company_name: 'Acme',
  gst_no: '',
  client_name: 'Raj',
  client_email: '',
  client_phone: '',
  product_id: 1,
  firm_id: 1,
  sales_member_id: 1,
  code: 'K1',
  source: '',
  status: 'WIP (Work in Progress)',
  banks: [{ bank_id: 1, bank_manager_name: 'M', sanction_loan_amount: 0 }],
};

describe('files API', () => {
  it('lists with the web query and hides Disburse files', async () => {
    const be = makeBackend([makeFile(1), makeFile(2, { status: 'Disburse' }), makeFile(3)]);
    const res = await listFiles(
      { page: 2, search: '  acme ', firmId: 'All', bankId: '2' },
      be.client,
    );
    expect(be.calls[0]?.params).toEqual({
      page: 2,
      limit: 10,
      search: 'acme',
      status: 'All',
      firm_id: 'All',
      bank_id: '2',
    });
    expect(res.files.map((f) => f.id)).toEqual([]); // page 2 of 3 rows is empty
    const first = await listFiles({ page: 1, search: '', firmId: 'All', bankId: 'All' }, be.client);
    expect(first.files.map((f) => f.status)).not.toContain('Disburse');
    expect(first.total).toBe(3);
  });

  it('tolerates nulls from the server', async () => {
    const be = makeBackend([makeFile(1, { source: null, gst_no: null, firm_name: null })]);
    const res = await listFiles({ page: 1, search: '', firmId: 'All', bankId: 'All' }, be.client);
    expect(res.files[0]).toMatchObject({ source: '', gst_no: '', firm_name: '' });
  });

  it('rejects a response of the wrong shape', async () => {
    const be = makeBackend([makeFile(1)]);
    be.client.http.defaults.adapter = async (config) => ({
      status: 200,
      data: { files: [{ id: 5 }], pagination: {} },
      statusText: '',
      headers: {},
      config,
    });
    await expect(
      listFiles({ page: 1, search: '', firmId: 'All', bankId: 'All' }, be.client),
    ).rejects.toThrow();
  });

  it('gets one file and previews an id', async () => {
    const be = makeBackend([makeFile(1)]);
    expect((await getFile('26-HL-0001', be.client)).company_name).toBe('Demo Company 1');
    expect(await previewFileId('1', 2, be.client)).toBe('26-HL-202');
    expect(be.calls[1]?.params).toEqual({ productId: '1', count: 2 });
  });

  it('creates one id per bank and sends the payload unchanged', async () => {
    const be = makeBackend();
    const two = { ...payload, banks: [...payload.banks, ...payload.banks] };
    const res = await createFile(two, be.client);
    expect(res.ids).toHaveLength(2);
    expect(be.callsTo('POST', '/api/files')[0]?.body).toEqual(two);
  });

  it('updates with PUT (full body) and deletes', async () => {
    const be = makeBackend([makeFile(1)]);
    const updated = await updateFile('26-HL-0001', { ...payload, code: 'NEW' }, be.client);
    expect(updated.code).toBe('NEW');
    expect(be.callsTo('PUT', '/api/files/26-HL-0001')[0]?.body).toMatchObject({
      code: 'NEW',
      banks: payload.banks,
    });
    expect(await deleteFile('26-HL-0001', be.client)).toBe('File 26-HL-0001 deleted');
    expect(be.files).toHaveLength(0);
  });

  it('maps server errors: 409 text kept, 5xx generic', async () => {
    const be = makeBackend();
    be.failNext.set('POST /api/files', { status: 409, body: { error: 'Duplicate file code' } });
    await expect(createFile(payload, be.client)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'Duplicate file code',
    });
    be.failNext.set('POST /api/files', {
      status: 500,
      body: { error: 'SQLITE_ERROR: no such table' },
    });
    const err = await createFile(payload, be.client).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).message).not.toContain('SQLITE');
  });
});

describe('master data API', () => {
  it('loads the four lists', async () => {
    const be = makeBackend();
    const m = await fetchMasterData(be.client);
    expect(m.products[0]).toEqual({ id: 1, name: 'Home Loan', acronym: 'HL' });
    expect(m.salesMembers).toHaveLength(2);
    expect(m.banks[1]?.bank_name).toBe('ICICI Bank');
    expect(m.firms[0]?.firm_name).toBe('Mavin Credits');
  });
});

describe('formatDate', () => {
  it('matches the web format', () => {
    expect(formatDate('2026-01-04')).toBe('04 Jan 2026');
    expect(formatDate('2026-01-04T10:30:00Z')).toBe('04 Jan 2026');
    expect(formatDate('04/01/2026')).toBe('04 Jan 2026');
    expect(formatDate(new Date(2026, 0, 4))).toBe('04 Jan 2026');
    expect(formatDate(new Date('x'))).toBe('');
    expect(formatDate('garbage')).toBe('garbage');
    expect(formatDate('')).toBe('');
    expect(formatDate(null)).toBe('');
  });
});
