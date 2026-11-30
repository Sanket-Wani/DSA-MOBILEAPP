import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/**
 * File (loan file) endpoints used by the File Logged-in screen. Shapes follow DSA-Web
 * `server/routes/files.ts` and `FileRecord`. The app displays server values only: file ids are
 * issued by the server, never generated here.
 */

const text = z
  .string()
  .nullish()
  .transform((v) => v ?? '');

export const FileBankSchema = z.object({
  bank_id: z.number(),
  bank_name: text,
  bank_manager_name: text,
  sanction_loan_amount: z
    .union([z.number(), z.string()])
    .nullish()
    .transform((v) => v ?? 0),
});
export type FileBank = z.infer<typeof FileBankSchema>;

export const FileRecordSchema = z.object({
  id: z.string(),
  login_date: text,
  company_name: text,
  gst_no: text,
  client_name: text,
  client_email: text,
  client_phone: text,
  product_id: z.number(),
  product_name: text,
  /** Short product code the server sends with each file ("BL"); empty on older servers. */
  product_acronym: text,
  bank_id: z.number().nullish(),
  bank_name: text,
  bank_manager_name: text,
  sales_member_id: z.number().nullish(),
  sales_member_name: text,
  code: text,
  source: text,
  sanction_loan_amount: z
    .union([z.number(), z.string()])
    .nullish()
    .transform((v) => v ?? 0),
  status: z.string(),
  firm_id: z.number().nullish(),
  firm_name: text,
  banks: z.array(FileBankSchema).nullish(),
});
export type FileRecord = z.infer<typeof FileRecordSchema>;

const PaginationSchema = z.object({ total: z.number(), totalPages: z.number() });

export type FileListParams = {
  search: string;
  firmId: string;
  bankId: string;
  /** Only files with one of these statuses (the screen's tab). Omitted: every file but Disburse. */
  statuses?: readonly string[];
};

export type FileListResult = { files: FileRecord[]; total: number; totalPages: number };

/** The most the server returns in one request (it caps `limit` at this). */
export const FILES_FETCH_SIZE = 100;

/** The body of POST and PUT (PUT replaces the whole record). */
export type FilePayload = {
  company_name: string;
  gst_no: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  product_id: number;
  firm_id: number;
  sales_member_id: number;
  code: string;
  source: string;
  status: string;
  banks: { bank_id: number; bank_manager_name: string; sanction_loan_amount: number }[];
};

export type CreateFileResult = { ids: string[] };

/**
 * Every file for the tab, not one page: the first request learns how many pages there are, the
 * rest are fetched together and joined in order. There is no paging on the screen.
 */
export async function listFiles(
  params: FileListParams,
  client: ApiClient = getApiClient(),
): Promise<FileListResult> {
  const fetchPage = async (page: number) => {
    const response = await client.http.get('/api/files', {
      params: {
        page,
        limit: FILES_FETCH_SIZE,
        search: params.search.trim(),
        status: params.statuses?.length ? params.statuses.join(',') : 'All',
        firm_id: params.firmId,
        bank_id: params.bankId,
      },
    });
    return z
      .object({ files: z.array(FileRecordSchema), pagination: PaginationSchema })
      .parse(response.data);
  };

  const first = await fetchPage(1);
  const pages = Math.max(1, first.pagination.totalPages);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => fetchPage(i + 2)));
  const all = [first, ...rest].flatMap((p) => p.files);
  return {
    // Without an explicit status list File Logged-in hides files already moved to Disbursement
    // (as the web does). An explicit list (a tab) is shown as asked.
    files: params.statuses?.length ? all : all.filter((f) => f.status !== 'Disburse'),
    total: first.pagination.total,
    totalPages: 1,
  };
}

export async function getFile(id: string, client: ApiClient = getApiClient()): Promise<FileRecord> {
  const response = await client.http.get(`/api/files/${encodeURIComponent(id)}`);
  return z.object({ file: FileRecordSchema }).parse(response.data).file;
}

/** The id the server will issue for a new file of this product (display only). */
export async function previewFileId(
  productId: string,
  count: number,
  client: ApiClient = getApiClient(),
): Promise<string> {
  const response = await client.http.get('/api/files/preview-id', {
    params: { productId, count },
  });
  return z.object({ fileId: z.string() }).parse(response.data).fileId;
}

export async function createFile(
  payload: FilePayload,
  client: ApiClient = getApiClient(),
): Promise<CreateFileResult> {
  const response = await client.http.post('/api/files', payload);
  const parsed = z
    .object({ file: FileRecordSchema, files: z.array(FileRecordSchema).nullish() })
    .parse(response.data);
  return { ids: (parsed.files ?? [parsed.file]).map((f) => f.id) };
}

export async function updateFile(
  id: string,
  payload: FilePayload,
  client: ApiClient = getApiClient(),
): Promise<FileRecord> {
  const response = await client.http.put(`/api/files/${encodeURIComponent(id)}`, payload);
  return z.object({ file: FileRecordSchema }).parse(response.data).file;
}

/** Returns the server's confirmation message, if it sent one. */
export async function deleteFile(
  id: string,
  client: ApiClient = getApiClient(),
): Promise<string | undefined> {
  const response = await client.http.delete(`/api/files/${encodeURIComponent(id)}`);
  const parsed = z.object({ message: z.string().optional() }).safeParse(response.data);
  return parsed.success ? parsed.data.message : undefined;
}

/** Files an invoice may be raised for: Sanction, Disburse or Approved (the web's approved-account list). */
export async function listInvoiceableFiles(
  client: ApiClient = getApiClient(),
): Promise<FileRecord[]> {
  const response = await client.http.get('/api/files', {
    params: { status: 'Disburse,Sanction,Approved', limit: 100 },
  });
  return z.object({ files: z.array(FileRecordSchema) }).parse(response.data).files;
}
