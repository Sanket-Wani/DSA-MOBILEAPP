import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';
import { AppError, toAppError } from './errors';
import type { UploadPart } from '@/lib/upload';

/**
 * Banking (DSA-Web `server/routes/banking.ts`): bank accounts with monthly statement status,
 * account holders, statement upload (the server reads the PDF), transactions with remarks, ledger
 * head and linked invoice, and the pending statement held back by a balance gap.
 */

const text = z
  .string()
  .nullish()
  .transform((v) => v ?? '');
const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => Number(v ?? 0) || 0);

export const MonthlyStatusSchema = z.union([
  z.string(),
  z.object({ status: z.string(), total: num, filled: num, progress: num }),
]);

export const BankAccountSchema = z.object({
  id: z.number(),
  bank_name: text,
  branch: text,
  account_type: text,
  ifsc_code: text,
  account_number: text,
  account_holder_name: text,
  monthly_statuses: z.record(z.string(), MonthlyStatusSchema).nullish(),
});
export type BankAccount = z.infer<typeof BankAccountSchema>;

export const AccountHolderSchema = z.object({ id: z.number(), name: z.string() });
export type AccountHolder = z.infer<typeof AccountHolderSchema>;

export const TransactionSchema = z.object({
  id: z.number(),
  account_id: z.number(),
  transaction_date: z.string(),
  particulars: text,
  debit: num,
  credit: num,
  balance: num,
  remarks: text,
  ledger_head_id: z.number().nullish(),
  ledger_head_name: z.string().nullish(),
  ledger_head_path: z.string().nullish(),
  invoice_number: z.string().nullish(),
  ref_code: z.string().nullish(),
});
export type BankTransaction = z.infer<typeof TransactionSchema>;

export const InvoiceOptionSchema = z.object({
  invoice_number: z.string(),
  invoice_date: text,
  client_company_snapshot: text,
  loan_account_no: text,
  total_amount: num,
});
export type InvoiceOption = z.infer<typeof InvoiceOptionSchema>;

export async function listBankAccounts(client: ApiClient = getApiClient()): Promise<BankAccount[]> {
  const response = await client.http.get('/api/banking/accounts');
  return z.object({ accounts: z.array(BankAccountSchema) }).parse(response.data).accounts;
}

export async function listAccountHolders(
  client: ApiClient = getApiClient(),
): Promise<AccountHolder[]> {
  const response = await client.http.get('/api/banking/account-holders');
  return z.object({ accountHolders: z.array(AccountHolderSchema) }).parse(response.data)
    .accountHolders;
}

export async function createAccountHolder(
  name: string,
  client: ApiClient = getApiClient(),
): Promise<AccountHolder> {
  const response = await client.http.post('/api/banking/account-holders', { name });
  return z.object({ accountHolder: AccountHolderSchema }).parse(response.data).accountHolder;
}

export type NewBankAccount = {
  bank_name: string;
  branch: string;
  account_type: 'CA' | 'Saving';
  ifsc_code: string;
  account_number: string;
  account_holder_name: string;
};

export async function createBankAccount(
  body: NewBankAccount,
  client: ApiClient = getApiClient(),
): Promise<BankAccount> {
  const response = await client.http.post('/api/banking/accounts', body);
  return z.object({ account: BankAccountSchema }).parse(response.data).account;
}

const GapSchema = z.object({
  missing_from_date: text,
  missing_to_date: text,
  difference: num,
  reason: text,
});
export type StatementGap = z.infer<typeof GapSchema>;

const UploadBodySchema = z.object({
  status: z.string(),
  imported_count: num.optional(),
  duplicate_count: num.optional(),
  months_updated: z.array(z.string()).optional(),
  gap_details: GapSchema.optional(),
});

export type StatementOutcome =
  | { kind: 'success'; imported: number; monthsUpdated: string[] }
  | { kind: 'allDuplicates'; duplicates: number }
  | { kind: 'duplicates'; duplicates: number; newCount: number }
  | { kind: 'gap'; gap: StatementGap | null };

/** Parsing a statement PDF takes the server a while; longer than the default upload limit. */
const STATEMENT_TIMEOUT = 120_000;

/**
 * Uploads a bank statement PDF. The server answers 409 (duplicates found: ask whether to skip
 * them) and 422 (a balance gap holds the statement back) with a body the screen needs, so those
 * come back as outcomes; every other failure throws.
 */
export async function uploadStatement(
  accountId: number,
  file: UploadPart,
  skipDuplicates: boolean,
  client: ApiClient = getApiClient(),
): Promise<StatementOutcome> {
  const form = new FormData();
  form.append('statement', file as unknown as Blob);
  try {
    const response = await client.http.post(
      `/api/banking/accounts/${accountId}/upload-statement`,
      form,
      {
        params: skipDuplicates ? { skip_duplicates: 'true' } : undefined,
        timeout: STATEMENT_TIMEOUT,
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    );
    const body = UploadBodySchema.parse(response.data);
    if (body.status === 'all_duplicates') {
      return { kind: 'allDuplicates', duplicates: body.duplicate_count ?? 0 };
    }
    return {
      kind: 'success',
      imported: body.imported_count ?? 0,
      monthsUpdated: body.months_updated ?? [],
    };
  } catch (e) {
    const error = toAppError(e);
    const body = UploadBodySchema.safeParse(error.body);
    if (error.status === 409 && body.success && body.data.status === 'duplicates_detected') {
      return {
        kind: 'duplicates',
        duplicates: body.data.duplicate_count ?? 0,
        newCount: body.data.imported_count ?? 0,
      };
    }
    if (error.status === 422 && body.success && body.data.status === 'gap_detected') {
      return { kind: 'gap', gap: body.data.gap_details ?? null };
    }
    throw error instanceof AppError ? error : toAppError(e);
  }
}

export type AccountTransactions = {
  transactions: BankTransaction[];
  availableMonths: string[];
};

export async function listTransactions(
  accountId: number,
  month: string,
  client: ApiClient = getApiClient(),
): Promise<AccountTransactions> {
  const response = await client.http.get(`/api/banking/accounts/${accountId}/transactions`, {
    params: month ? { month } : {},
  });
  const body = z
    .object({
      transactions: z.array(TransactionSchema),
      available_months: z.array(z.string()).nullish(),
    })
    .parse(response.data);
  return { transactions: body.transactions, availableMonths: body.available_months ?? [] };
}

export async function saveRemarks(
  id: number,
  remarks: string,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.put(`/api/banking/transactions/${id}/remarks`, { remarks });
}

export async function saveLedgerHead(
  id: number,
  ledgerHeadId: number | null,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.put(`/api/banking/transactions/${id}/ledger-head`, {
    ledger_head_id: ledgerHeadId,
  });
}

export async function saveTransactionInvoice(
  id: number,
  invoiceNumber: string | null,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.put(`/api/banking/transactions/${id}/invoice`, {
    invoice_number: invoiceNumber,
  });
}

export async function listInvoiceSuggestions(
  id: number,
  client: ApiClient = getApiClient(),
): Promise<InvoiceOption[]> {
  const response = await client.http.get(`/api/banking/transactions/${id}/invoice-suggestions`);
  return z.object({ suggestions: z.array(InvoiceOptionSchema) }).parse(response.data).suggestions;
}

/** Every invoice, for the Invoice Number search (the same `/api/invoices` list the web uses). */
export async function listInvoiceOptions(
  client: ApiClient = getApiClient(),
): Promise<InvoiceOption[]> {
  const response = await client.http.get('/api/invoices');
  return z.object({ invoices: z.array(InvoiceOptionSchema) }).parse(response.data).invoices;
}
