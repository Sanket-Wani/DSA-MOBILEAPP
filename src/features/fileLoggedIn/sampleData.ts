import type { FileListParams, FileListResult, FileRecord } from '@/api/files';
import { FILES_PAGE_SIZE, FileRecordSchema } from '@/api/files';
import type { MasterData } from '@/api/masterData';
import { getConfigResult } from '@/lib/config';

import type { FormState } from './formState';

/**
 * Sample entries for the development build, shown ONLY when the backend has nothing to show
 * (no files, or empty sales-member / bank lists). They exist so the screen can be reviewed against
 * an empty test backend. They are display-only: ids are marked (`SAMPLE-…`, negative numbers) and
 * saving or deleting them is refused. Demo data, not real records. Remove with the backend fix.
 */

const SAMPLE_PREFIX = 'SAMPLE-';

export const SAMPLE_BANKS = [
  { id: -1, bank_name: 'HDFC Bank (sample)' },
  { id: -2, bank_name: 'ICICI Bank (sample)' },
  { id: -3, bank_name: 'State Bank of India (sample)' },
];
export const SAMPLE_SALES_MEMBERS = [
  { id: -1, name: 'Anil Kumar (sample)' },
  { id: -2, name: 'Sunita Rao (sample)' },
];

const sampleFile = (n: number, over: Record<string, unknown>): FileRecord =>
  FileRecordSchema.parse({
    id: `${SAMPLE_PREFIX}${String(n).padStart(4, '0')}`,
    login_date: '2026-11-10',
    client_email: `sample${n}@example.test`,
    client_phone: '',
    product_id: 1,
    product_name: 'Business Loan',
    sales_member_id: -1,
    sales_member_name: 'Anil Kumar (sample)',
    firm_id: 1,
    firm_name: 'Mavin Credits',
    status: 'WIP (Work in Progress)',
    sanction_loan_amount: 0,
    ...over,
  });

export const SAMPLE_FILES: FileRecord[] = [
  sampleFile(1, {
    company_name: 'Sample Traders Pvt Ltd',
    client_name: 'Rohan Desai',
    gst_no: '27AAAAA0000A1Z5',
    bank_id: -1,
    bank_name: 'HDFC Bank (sample)',
    bank_manager_name: 'Pooja Nair',
    code: 'S1',
    source: 'CA partner',
    banks: [{ bank_id: -1, bank_name: 'HDFC Bank (sample)', bank_manager_name: 'Pooja Nair' }],
  }),
  sampleFile(2, {
    login_date: '2026-11-12',
    company_name: 'Sample Agro Industries',
    client_name: 'Meera Joshi',
    gst_no: '',
    product_id: 4,
    product_name: 'Commercial Purchase',
    bank_id: -2,
    bank_name: 'ICICI Bank (sample)',
    bank_manager_name: 'Vikram Shah',
    sales_member_id: -2,
    sales_member_name: 'Sunita Rao (sample)',
    code: 'S2',
    banks: [{ bank_id: -2, bank_name: 'ICICI Bank (sample)', bank_manager_name: 'Vikram Shah' }],
  }),
  sampleFile(3, {
    login_date: '2026-11-15',
    company_name: 'Sample Logistics LLP',
    client_name: 'Imran Sheikh',
    gst_no: '27BBBBB1111B1Z5',
    bank_id: -3,
    bank_name: 'State Bank of India (sample)',
    bank_manager_name: 'Kavita Rane',
    code: 'S3',
    source: 'Walk-in',
    status: 'Query',
    banks: [
      { bank_id: -3, bank_name: 'State Bank of India (sample)', bank_manager_name: 'Kavita Rane' },
    ],
  }),
];

export const isSampleFile = (id: string) => id.startsWith(SAMPLE_PREFIX);

/** Only a development build shows samples; staging and production never do. */
export function samplesEnabled(): boolean {
  const config = getConfigResult();
  return config.ok && config.config.env === 'development';
}

/** Fills only the lists the backend left empty, so real data is never mixed with samples. */
export function withSampleMaster(master: MasterData): MasterData {
  if (!samplesEnabled()) return master;
  return {
    ...master,
    salesMembers: master.salesMembers.length ? master.salesMembers : SAMPLE_SALES_MEMBERS,
    banks: master.banks.length ? master.banks : SAMPLE_BANKS,
  };
}

export type ListWithSampleFlag = FileListResult & { isSample: boolean };

/**
 * The real result, or the samples when the backend has no files at all (no search or filter).
 * Samples are filtered by the tab's statuses too, so a sample never shows under the wrong tab.
 */
export function withSampleFiles(
  result: FileListResult,
  params: FileListParams,
): ListWithSampleFlag {
  const unfiltered = !params.search.trim() && params.firmId === 'All' && params.bankId === 'All';
  const samples = SAMPLE_FILES.filter(
    (f) => !params.statuses || params.statuses.includes(f.status),
  );
  if (samplesEnabled() && unfiltered && result.total === 0 && samples.length > 0) {
    return {
      files: samples.slice((params.page - 1) * FILES_PAGE_SIZE, params.page * FILES_PAGE_SIZE),
      total: samples.length,
      totalPages: Math.max(1, Math.ceil(samples.length / FILES_PAGE_SIZE)),
      isSample: true,
    };
  }
  return { ...result, isSample: false };
}

/** Whether saving this form would send a sample record or sample ids to the server. */
export function isSampleSave(form: FormState, editingId?: string): boolean {
  return (
    (editingId !== undefined && isSampleFile(editingId)) ||
    Number(form.salesMemberId) < 0 ||
    form.banks.some((b) => Number(b.bank_id) < 0)
  );
}

export const SAMPLE_SAVE_MESSAGE =
  'This is sample data and cannot be saved. Add real sales members, banks and files on the backend first.';
