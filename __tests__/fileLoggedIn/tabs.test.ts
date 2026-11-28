import { listFiles } from '@/api/files';
import { productCode } from '@/features/fileLoggedIn/formState';
import {
  FILE_TABS,
  LOST_CHIPS,
  fileStatusVariant,
  statusesFor,
  tabHeading,
} from '@/features/fileLoggedIn/tabs';

import { makeBackend, makeFile } from '../helpers/fakeBackend';

describe('tab statuses', () => {
  it('keeps the three tabs disjoint, so a file shows under one tab only', () => {
    const all = FILE_TABS.flatMap((t) => t.statuses);
    expect(new Set(all).size).toBe(all.length);
  });

  it('In-Process runs from document stage to sanction; Hold and the lost statuses are not in it', () => {
    const inProcess = statusesFor('inProcess', 'all');
    for (const s of ['Document Pending', 'IP Pending', 'Valuation', 'Legal', 'Query', 'Sanction'])
      expect(inProcess).toContain(s);
    for (const s of ['Hold', 'Cancelled', 'Rejected from Bank', 'Disburse'])
      expect(inProcess).not.toContain(s);
  });

  it('Completed is the disbursed statuses', () => {
    expect(statusesFor('completed', 'all')).toEqual(['Disburse', 'Disbursement', 'Approved']);
  });

  it('Lost = the four lost statuses; each chip is a subset and Dropped is Qualification + Hold', () => {
    const lost = statusesFor('lost', 'all');
    expect(lost).toHaveLength(4);
    const chips = LOST_CHIPS.filter((c) => c.statuses).flatMap((c) => c.statuses!);
    expect([...chips].sort()).toEqual([...lost].sort());
    expect(statusesFor('lost', 'dropped')).toEqual([
      'Qualification Issue (Rejected by Firm)',
      'Hold',
    ]);
    expect(statusesFor('lost', 'bankRejected')).toEqual(['Rejected from Bank']);
    expect(statusesFor('lost', 'clientCancelled')).toEqual(['Cancelled']);
  });

  it('a chip never narrows the other tabs', () => {
    expect(statusesFor('completed', 'dropped')).toEqual(statusesFor('completed', 'all'));
  });

  it('has a heading per tab', () => {
    expect(FILE_TABS.map((t) => tabHeading(t.key))).toEqual([
      'In-Process leads',
      'Completed leads',
      'Lost leads',
    ]);
  });

  it("colours the status pill like the web's badge", () => {
    expect(fileStatusVariant('Sanction')).toBe('info');
    expect(fileStatusVariant('Disburse')).toBe('success');
    expect(fileStatusVariant('Hold')).toBe('warning');
    expect(fileStatusVariant('Cancelled')).toBe('danger');
    expect(fileStatusVariant('WIP (Work in Progress)')).toBe('neutral');
  });
});

describe('productCode', () => {
  it('prefers the server acronym, else the name initials', () => {
    expect(productCode({ product_acronym: 'BL', product_name: 'Business Loan' })).toBe('BL');
    expect(productCode({ product_acronym: '', product_name: 'Commercial Purchase' })).toBe('CP');
    expect(productCode({ product_acronym: '', product_name: '' })).toBe('FL');
  });
});

describe('listFiles with a status list', () => {
  it('sends the statuses, and keeps Disburse rows when asked for them', async () => {
    const be = makeBackend([makeFile(1, { status: 'Disburse' }), makeFile(2)]);
    const done = await listFiles(
      { page: 1, search: '', firmId: 'All', bankId: 'All', statuses: ['Disburse', 'Approved'] },
      be.client,
    );
    expect(be.callsTo('GET', '/api/files')[0]?.params).toMatchObject({
      status: 'Disburse,Approved',
    });
    expect(done.files.map((f) => f.status)).toEqual(['Disburse']);
  });

  it('without a list it still asks for All and hides Disburse (unchanged)', async () => {
    const be = makeBackend([makeFile(1, { status: 'Disburse' }), makeFile(2)]);
    const r = await listFiles({ page: 1, search: '', firmId: 'All', bankId: 'All' }, be.client);
    expect(be.callsTo('GET', '/api/files')[0]?.params).toMatchObject({ status: 'All' });
    expect(r.files.map((f) => f.status)).not.toContain('Disburse');
  });
});
