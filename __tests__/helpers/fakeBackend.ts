import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import { findDocType, validateSlot } from '@/features/compliance/config';
import { createApiClient, type ApiClient } from '@/api/client';

/**
 * In-memory stand-in for the DSA-Web files and master-data endpoints, shaped from
 * `server/routes/files.ts`. Demo data only. It records every request so tests can assert exactly
 * what the app sent.
 */

export type FakeFile = Record<string, unknown> & { id: string; status: string };

export type Call = { method: string; path: string; params?: unknown; body?: unknown };

export const PRODUCTS = [
  { id: 1, name: 'Home Loan', acronym: 'HL' },
  { id: 2, name: 'Business Loan', acronym: 'BL' },
];
export const SALES = [
  { id: 1, name: 'Anil Kumar' },
  { id: 2, name: 'Sunita Rao' },
];
export const BANKS = [
  { id: 1, bank_name: 'HDFC Bank' },
  { id: 2, bank_name: 'ICICI Bank' },
];
export const FIRMS = [
  {
    id: 1,
    firm_name: 'Mavin Credits',
    gstin: '27AAUCM0275A1ZH',
    state_code: '27',
    address: 'Office No. 502, Varun Capital, Pune',
    bank_name: 'HDFC Bank',
    account_name: 'Mavin Credit Consultant Private Limited',
    account_no: '50200012345678',
    ifsc_code: 'HDFC0000240',
    branch: 'Shivajinagar, Pune',
  },
  {
    id: 2,
    firm_name: 'Vinayak Associates',
    gstin: '27AAAAV1234A1Z5',
    state_code: '27',
    address: 'Pune',
    bank_name: 'ICICI Bank',
    account_name: 'Vinayak Associates',
    account_no: '000405001234',
    ifsc_code: 'ICIC0000004',
    branch: 'Pune',
  },
];

export const TAX_RATES = [
  { sac_code: '997159', gst_rate: 18, description: 'Other Financial Services (Loan Syndication)' },
];

export type FakeInvoice = Record<string, unknown> & { id: string; invoice_number: string };

export function makeInvoice(n: number, over: Partial<FakeInvoice> = {}): FakeInvoice {
  const amount = 100000 * n;
  return {
    id: `inv-${n}`,
    invoice_number: `INV/2026-27/${String(n).padStart(4, '0')}`,
    file_id: '26-HL-0001',
    firm_id: n % 2 === 0 ? 2 : 1,
    invoice_date: `2026-11-${String(10 + n).padStart(2, '0')}`,
    reverse_charge: 0,
    amount,
    cgst_amount: 0,
    sgst_amount: 0,
    igst_amount: amount * 0.18,
    total_amount: amount * 1.18,
    firm_name_snapshot: n % 2 === 0 ? 'Vinayak Associates' : 'Mavin Credits',
    client_company_snapshot: `Buyer Company ${n}`,
    client_name_snapshot: `Contact ${n}`,
    ...over,
  };
}

export function makeFile(n: number, over: Partial<FakeFile> = {}): FakeFile {
  const id = `26-HL-${String(n).padStart(4, '0')}`;
  return {
    id,
    login_date: '2026-01-04T10:30:00.000Z',
    company_name: `Demo Company ${n}`,
    gst_no: n % 2 === 0 ? '' : `27ABCDE${String(1000 + n)}F1Z5`,
    client_name: `Client ${n}`,
    client_email: `client${n}@example.test`,
    client_phone: '',
    product_id: 1,
    product_name: 'Home Loan',
    bank_id: 1,
    bank_name: 'HDFC Bank',
    sales_member_id: 1,
    sales_member_name: 'Anil Kumar',
    bank_manager_name: `Manager ${n}`,
    code: `C${n}`,
    source: n % 3 === 0 ? 'Walk-in' : '',
    sanction_loan_amount: 500000,
    status: 'WIP (Work in Progress)',
    firm_id: 1,
    firm_name: 'Mavin Credits',
    banks: [
      {
        bank_id: 1,
        bank_name: 'HDFC Bank',
        bank_manager_name: `Manager ${n}`,
        sanction_loan_amount: 500000,
      },
    ],
    ...over,
  };
}

export type FakeBackend = {
  client: ApiClient;
  calls: Call[];
  files: FakeFile[];
  invoices: FakeInvoice[];
  accounts: Record<string, unknown>[];
  /** Rows of the GST report; each carries firm_id, year and month for the fake's filter. */
  gstRecords: Record<string, unknown>[];
  /** Rows of the TDS report (same filter fields). */
  tdsRecords: Record<string, unknown>[];
  /** The P&L statement the fake serves (`GET /api/pnl`); folder PUTs change it. */
  pnl: Record<string, unknown> & { folders: { id: number; name: string; category: string }[] };
  /** Settings banks and users served by the fake (`/api/settings/banks`, `/api/users`). */
  admin: {
    banks: Record<string, unknown>[];
    users: Record<string, unknown>[];
  };
  /** Invoice remarks, credits, receiving banks and sub-commission served by the fake. */
  remarks: {
    /** `GET /api/invoices/:id/remarks` -> invoice, by invoice id. */
    invoices: Record<string, Record<string, unknown>>;
    credits: Record<string, Record<string, unknown>[]>;
    receivingAccounts: Record<string, unknown>[];
    /** ref code -> the bank transaction it matches. */
    refs: Record<
      string,
      { bank_name: string; account_last4: string; transaction_date: string; credit: number }
    >;
    commissions: Record<string, unknown>[];
    recipients: { id: number; name: string; pan: string; gst_no: string }[];
  };
  /** Compliance documents served by the fake (`/api/compliance/documents`). */
  compliance: Record<string, unknown>[];
  /** Banking data served by the fake (`/api/banking`, `/api/ledger`). */
  banking: {
    accounts: Record<string, unknown>[];
    holders: { id: number; name: string }[];
    transactions: Record<string, unknown>[];
    ledger: { id: number; parent_id: number | null; node_type: string; name: string }[];
    suggestions: Record<string, unknown>[];
    /** The response of the next statement upload (default: 200 success). */
    statement: { status: number; body: unknown };
  };
  /** File notes by file id, then key (`/api/file-notes`). */
  notes: Record<string, Record<string, unknown>>;
  /** Master-data lists served by the fake; tests may empty them. */
  master: { products: unknown[]; salesMembers: unknown[]; banks: unknown[]; firms: unknown[] };
  /** `"METHOD /path"` -> status; the next matching request fails once with that status. */
  failNext: Map<string, { status: number; body: unknown }>;
  callsTo: (method: string, pathPrefix: string) => Call[];
};

const zeros = () => Array<number>(12).fill(0);
export function emptyPnl() {
  const months = Array.from({ length: 12 }, (_, i) => {
    const m = ((3 + i) % 12) + 1;
    return `${m >= 4 ? 2026 : 2027}-${String(m).padStart(2, '0')}`;
  });
  return {
    fy: 2026,
    fy_label: '2026-27',
    months,
    available_fys: [
      { value: 2026, label: '2026-27' },
      { value: 2025, label: '2025-26' },
    ],
    revenue: [] as unknown[],
    other_income: [] as unknown[],
    direct_costs: [{ key: 'sub-commission', label: 'Sub-commission paid', values: zeros() }],
    operating_expenses: [] as unknown[],
    uncategorised: { count: 0, debits: zeros(), credits: zeros() },
    memo: { gst_output: zeros(), tds_receivable: zeros(), tds_on_sub_commission: zeros() },
    invoice_count: 0,
    folders: [] as { id: number; name: string; category: string }[],
  };
}

export function makeBackend(initial: FakeFile[] = []): FakeBackend {
  const backend = {
    calls: [] as Call[],
    files: [...initial],
    invoices: [] as FakeInvoice[],
    accounts: [] as Record<string, unknown>[],
    gstRecords: [] as Record<string, unknown>[],
    tdsRecords: [] as Record<string, unknown>[],
    pnl: emptyPnl(),
    compliance: [] as Record<string, unknown>[],
    admin: { banks: [], users: [] },
    remarks: {
      invoices: {},
      credits: {},
      receivingAccounts: [],
      refs: {},
      commissions: [],
      recipients: [],
    },
    banking: {
      accounts: [],
      holders: [],
      transactions: [],
      ledger: [],
      suggestions: [],
      statement: {
        status: 200,
        body: { status: 'success', imported_count: 3, months_updated: ['2026-04'] },
      },
    },
    master: { products: PRODUCTS, salesMembers: SALES, banks: BANKS, firms: FIRMS },
    notes: {} as Record<string, Record<string, unknown>>,
    failNext: new Map<string, { status: number; body: unknown }>(),
  } as unknown as FakeBackend;
  let created = 100;

  const respond = (config: InternalAxiosRequestConfig, status: number, data: unknown) =>
    ({ status, data, statusText: '', headers: {}, config }) as AxiosResponse;

  const fail = (config: InternalAxiosRequestConfig, status: number, data: unknown): never => {
    throw new AxiosError(
      'failed',
      'ERR_BAD_RESPONSE',
      config,
      undefined,
      respond(config, status, data),
    );
  };

  const adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const method = (config.method ?? 'get').toUpperCase();
    const path = (config.url ?? '').replace(/^https?:\/\/[^/]+/, '');
    const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    backend.calls.push({ method, path, params: config.params, body });

    const key = `${method} ${path}`;
    const injected = backend.failNext.get(key);
    if (injected) {
      backend.failNext.delete(key);
      throw new AxiosError(
        'failed',
        'ERR_BAD_RESPONSE',
        config,
        undefined,
        respond(config, injected.status, injected.body),
      );
    }

    if (method === 'GET' && path === '/api/file-notes') {
      const ids = String((config.params as { file_ids?: string })?.file_ids ?? '').split(',');
      const notes = Object.fromEntries(
        ids.filter((id) => backend.notes[id]).map((id) => [id, backend.notes[id]]),
      );
      return respond(config, 200, { notes });
    }
    const noteMatch = /^\/api\/file-notes\/([^/]+)\/([^/]+)$/.exec(path);
    if (method === 'PUT' && noteMatch) {
      const [, id, noteKey] = noteMatch.map(decodeURIComponent);
      (backend.notes[id!] ??= {})[noteKey!] = (body as { data: unknown }).data;
      return respond(config, 200, { success: true });
    }

    if (method === 'GET' && path === '/api/products')
      return respond(config, 200, { products: backend.master.products });
    if (method === 'GET' && path === '/api/sales-members')
      return respond(config, 200, { salesMembers: backend.master.salesMembers });
    if (method === 'GET' && path === '/api/banks')
      return respond(config, 200, { banks: backend.master.banks });
    if (method === 'GET' && path === '/api/firms')
      return respond(config, 200, { firms: backend.master.firms });

    if (method === 'GET' && path === '/api/tax-rates')
      return respond(config, 200, { taxRates: TAX_RATES });
    if (method === 'POST' && path === '/api/tax-rates/calculate') {
      const b = body as {
        amount: number;
        firm_id: number;
        client_gstin: string;
        reverse_charge: boolean;
      };
      const firm = FIRMS.find((f) => f.id === b.firm_id);
      if (!firm) return fail(config, 400, { error: 'Configured firm not found.' });
      const inter = (b.client_gstin || '').slice(0, 2) !== firm.state_code;
      const tax = b.reverse_charge ? 0 : Math.round(b.amount * 18) / 100;
      return respond(config, 200, {
        calculation: {
          taxableAmount: b.amount,
          sacCode: '997159',
          gstRate: 18,
          isInterState: inter,
          cgstRate: inter || b.reverse_charge ? 0 : 9,
          cgstAmount: inter ? 0 : tax / 2,
          sgstRate: inter || b.reverse_charge ? 0 : 9,
          sgstAmount: inter ? 0 : tax / 2,
          igstRate: inter && !b.reverse_charge ? 18 : 0,
          igstAmount: inter ? tax : 0,
          totalTax: tax,
          totalAmount: b.amount + tax,
        },
      });
    }
    if (method === 'GET' && path === '/api/invoices')
      return respond(config, 200, { invoices: backend.invoices });
    const lookup = /^\/api\/invoices\/lookup\/([^/]+)$/.exec(path);
    if (method === 'GET' && lookup) {
      const id = decodeURIComponent(lookup[1] ?? '');
      const f = backend.files.find((x) => x.id === id);
      if (!f) return fail(config, 404, { error: `File ID "${id}" not found in system records.` });
      if (!['Disburse', 'Sanction', 'Approved'].includes(f.status)) {
        return fail(config, 400, {
          error: `Invoices can only be created for Sanctioned or Disbursed files. Current status of "${id}" is "${f.status}".`,
        });
      }
      return respond(config, 200, {
        file: f,
        existingInvoices: [],
        suggestedDisbursementAmount: 750000,
      });
    }
    if (method === 'POST' && path === '/api/invoices') {
      const b = body as {
        firm_id: number;
        file_id: string;
        amount: number;
        reverse_charge: boolean;
        invoice_date: string;
      };
      const n = backend.invoices.length + 1;
      const inv = makeInvoice(n, {
        firm_id: b.firm_id,
        file_id: b.file_id,
        invoice_date: b.invoice_date,
        amount: b.amount,
        total_amount: b.amount * 1.18,
      });
      backend.invoices = [inv, ...backend.invoices];
      return respond(config, 201, {
        message: `Invoice ${inv.invoice_number} created successfully`,
        invoice: inv,
      });
    }
    if (method === 'GET' && path === '/api/reports/gst') {
      const p = (config.params ?? {}) as Record<string, string>;
      if (!p.firm_id || !p.year || !p.month) {
        return fail(config, 400, {
          error: 'Firm, Year, and Month are required filters to generate GST Report.',
        });
      }
      const records = backend.gstRecords.filter(
        (r) =>
          String(r.firm_id) === p.firm_id &&
          String(r.year) === p.year &&
          String(r.month) === p.month,
      );
      const sum = (k: string) => records.reduce((t, r) => t + Number(r[k] ?? 0), 0);
      return respond(config, 200, {
        records,
        summary: {
          totalTaxable: sum('taxable_amount'),
          totalInvoiceGst: sum('invoice_gst_amount'),
          totalCgst: sum('cgst_amount'),
          totalSgst: sum('sgst_amount'),
          totalIgst: sum('igst_amount'),
          totalCollectedGst: sum('accounts_gst_amount'),
        },
      });
    }
    if (method === 'GET' && path === '/api/reports/tds') {
      const p = (config.params ?? {}) as Record<string, string>;
      if (!p.firm_id || !p.year || !p.month) {
        return fail(config, 400, {
          error: 'Firm, Year, and Month are required filters to generate TDS Report.',
        });
      }
      const records = backend.tdsRecords.filter(
        (r) =>
          String(r.firm_id) === p.firm_id &&
          String(r.year) === p.year &&
          String(r.month) === p.month,
      );
      const by = (status: string) =>
        records
          .filter((r) => r.tds_recovery_status === status)
          .reduce((t, r) => t + Number(r.tds_amount ?? 0), 0);
      return respond(config, 200, {
        records,
        summary: {
          totalTds: records.reduce((t, r) => t + Number(r.tds_amount ?? 0), 0),
          totalRecovered: by('Recovered'),
          totalPending: by('Pending'),
        },
      });
    }
    if (method === 'GET' && path === '/api/pnl') {
      const fy = (config.params as { fy?: number } | undefined)?.fy;
      return respond(
        config,
        200,
        fy === undefined
          ? backend.pnl
          : { ...backend.pnl, fy, fy_label: `${fy}-${String((fy + 1) % 100).padStart(2, '0')}` },
      );
    }
    const folder = /^\/api\/pnl\/folders\/(\d+)$/.exec(path);
    if (method === 'PUT' && folder) {
      const category = (body as { category?: string }).category;
      if (!['expense', 'income', 'exclude'].includes(category ?? '')) {
        return fail(config, 400, { error: 'Category must be expense, income or exclude.' });
      }
      const f = backend.pnl.folders.find((x) => x.id === Number(folder[1]));
      if (!f) return fail(config, 404, { error: 'Master folder not found.' });
      f.category = category as string;
      return respond(config, 200, { success: true });
    }
    if (method === 'GET' && path === '/api/compliance/documents') {
      const p = config.params as { firm_id: number; fy: string };
      return respond(config, 200, {
        documents: backend.compliance.filter((d) => d.firm_id === p.firm_id && d.fy === p.fy),
      });
    }
    if (method === 'POST' && path === '/api/compliance/documents') {
      const form = config.data as FormData;
      const f: Record<string, unknown> = {};
      ['fy', 'category', 'document_type', 'period', 'firm_id'].forEach((k) => {
        f[k] = form.get(k);
      });
      // Under Jest the multipart part is Node's FormData, which keeps only a stand-in for the
      // React Native {uri, name, type} object, so the file name is a fixed one here.
      const file = form.has('file') ? { name: 'upload.pdf' } : undefined;
      if (!file) return fail(config, 400, { error: 'No PDF file uploaded.' });
      const invalid = validateSlot(
        String(f.fy),
        String(f.category),
        String(f.document_type),
        String(f.period),
      );
      if (invalid) return fail(config, 400, { error: invalid });
      const multiple = findDocType(String(f.category), String(f.document_type))?.multiple;
      const same = backend.compliance.filter(
        (d) =>
          d.firm_id === Number(f.firm_id) &&
          d.fy === f.fy &&
          d.category === f.category &&
          d.document_type === f.document_type &&
          d.period === f.period,
      );
      if (!multiple) backend.compliance = backend.compliance.filter((d) => !same.includes(d));
      const doc = {
        id: ++created,
        firm_id: Number(f.firm_id),
        fy: f.fy,
        category: f.category,
        document_type: f.document_type,
        period: f.period,
        seq: multiple ? same.length + 1 : 1,
        original_filename: file.name ?? 'file.pdf',
        size_bytes: 1000,
        uploaded_by_name: 'Admin',
        uploaded_at: '2026-11-27T10:00:00.000Z',
        verified: false,
        verified_by_name: null,
        verified_at: null,
      };
      backend.compliance.push(doc);
      return respond(config, 201, { document: doc });
    }
    const cdoc = /^\/api\/compliance\/documents\/(\d+)(\/verify)?$/.exec(path);
    if (cdoc && (method === 'PUT' || method === 'DELETE')) {
      const d = backend.compliance.find((x) => x.id === Number(cdoc[1]));
      if (!d) return fail(config, 404, { error: 'Document not found.' });
      if (method === 'PUT') {
        d.verified = (body as { verified?: boolean }).verified !== false;
        return respond(config, 200, { document: d });
      }
      backend.compliance = backend.compliance.filter((x) => x !== d);
      return respond(config, 200, { success: true });
    }
    // ---- Settings > Banks ----
    if (method === 'GET' && path === '/api/settings/banks')
      return respond(config, 200, { banks: backend.admin.banks });
    if (method === 'POST' && path === '/api/settings/banks') {
      const b = body as Record<string, string>;
      if (!b.bank_name) return fail(config, 400, { error: 'Bank name is required.' });
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifsc_code ?? '')) {
        return fail(config, 400, {
          error: 'Invalid IFSC code. It must be 11 characters, for example HDFC0000240.',
        });
      }
      const bank = {
        id: ++created,
        ...b,
        account_name:
          b.account_name ||
          `${b.bank_name} - ${b.account_type === 'Saving' ? 'Savings' : 'Current'} A/C`,
        banking_account_id: ++created,
        transactions: 0,
        usage: { credits: 0, ledger: 0, commissions: 0 },
      };
      backend.admin.banks.push(bank);
      return respond(config, 201, { bank });
    }
    const sbank = /^\/api\/settings\/banks\/(\d+)$/.exec(path);
    if (sbank && (method === 'PUT' || method === 'DELETE')) {
      const at = backend.admin.banks.findIndex((x) => x.id === Number(sbank[1]));
      if (at < 0) return fail(config, 404, { error: 'Bank not found.' });
      const current = backend.admin.banks[at] as Record<string, unknown>;
      if (method === 'DELETE') {
        if (Number(current.transactions) > 0) {
          return fail(config, 409, {
            error: `This bank cannot be deleted because it is still used by ${current.transactions} bank transactions in Banking.`,
          });
        }
        backend.admin.banks.splice(at, 1);
        return respond(config, 200, { success: true });
      }
      backend.admin.banks[at] = { ...current, ...(body as object) };
      return respond(config, 200, { bank: backend.admin.banks[at] });
    }

    // ---- Users ----
    if (method === 'GET' && path === '/api/users')
      return respond(config, 200, { users: backend.admin.users });
    if (method === 'POST' && path === '/api/users') {
      const b = body as { full_name: string; email: string; role: string };
      if (backend.admin.users.some((u) => u.email === b.email)) {
        return fail(config, 400, { error: `User with email "${b.email}" already exists` });
      }
      const user = {
        id: ++created,
        email: b.email,
        full_name: b.full_name,
        role: b.role === 'Superadmin' ? 'Superadmin' : 'Team',
        is_active: 1,
        created_at: '2026-11-27T10:00:00.000Z',
      };
      backend.admin.users.push(user);
      return respond(config, 201, { message: 'User created successfully', user });
    }
    const userStatus = /^\/api\/users\/(\d+)\/status$/.exec(path);
    if (method === 'PUT' && userStatus) {
      const u = backend.admin.users.find((x) => x.id === Number(userStatus[1]));
      if (!u) return fail(config, 404, { error: 'User not found' });
      const next = (body as { is_active: number }).is_active === 1 ? 1 : 0;
      const supers = backend.admin.users.filter(
        (x) => x.role === 'Superadmin' && x.is_active === 1,
      );
      if (next === 0 && u.role === 'Superadmin' && supers.length <= 1) {
        return fail(config, 400, { error: 'Cannot deactivate the primary Superadmin account' });
      }
      u.is_active = next;
      return respond(config, 200, { user: u });
    }
    const oneUser = /^\/api\/users\/(\d+)$/.exec(path);
    if (method === 'DELETE' && oneUser) {
      const u = backend.admin.users.find((x) => x.id === Number(oneUser[1]));
      if (!u) return fail(config, 404, { error: 'User not found' });
      if (
        u.role === 'Superadmin' &&
        backend.admin.users.filter((x) => x.role === 'Superadmin').length <= 1
      ) {
        return fail(config, 400, { error: 'Cannot delete the primary Superadmin account' });
      }
      backend.admin.users = backend.admin.users.filter((x) => x !== u);
      return respond(config, 200, { message: 'deleted' });
    }

    // ---- Invoice remarks and credits ----
    const remarksOf = /^\/api\/invoices\/([^/]+)\/remarks$/.exec(path);
    if (method === 'GET' && remarksOf) {
      const id = remarksOf[1] as string;
      const invoice = backend.remarks.invoices[id];
      if (!invoice) return fail(config, 404, { error: 'Invoice not found.' });
      return respond(config, 200, { invoice, credits: backend.remarks.credits[id] ?? [] });
    }
    if (method === 'GET' && path === '/api/receiving-accounts')
      return respond(config, 200, { accounts: backend.remarks.receivingAccounts });
    const creditBody = (b: Record<string, unknown>) => {
      const amount = Number(b.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { error: 'Amount must be greater than zero.', status: 400 };
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.credit_date ?? ''))) {
        return { error: 'Invalid date.', status: 400 };
      }
      const code = String(b.ref_code ?? '')
        .trim()
        .toUpperCase();
      const hit = code ? backend.remarks.refs[code] : undefined;
      if (code && !hit) {
        return { error: 'No bank transaction found with this ref code.', status: 404 };
      }
      return {
        credit: {
          amount,
          credit_date: b.credit_date,
          bank_account_id: b.bank_account_id ?? null,
          ref_code: code || null,
          match: hit ?? null,
          warning:
            hit && hit.credit !== amount
              ? `Bank credit is ${Math.round(hit.credit)} but the amount entered is ${Math.round(amount)}.`
              : null,
        },
      };
    };
    const addCredit = /^\/api\/invoices\/([^/]+)\/credits$/.exec(path);
    if (method === 'POST' && addCredit) {
      const r = creditBody(body as Record<string, unknown>);
      if ('error' in r) return fail(config, r.status as number, { error: r.error });
      const credit = { id: ++created, ...r.credit };
      const invId = addCredit[1] as string;
      backend.remarks.credits[invId] = [...(backend.remarks.credits[invId] ?? []), credit];
      return respond(config, 201, { credit });
    }
    const oneCredit = /^\/api\/invoices\/credits\/(\d+)$/.exec(path);
    if (oneCredit && (method === 'PUT' || method === 'DELETE')) {
      const cid = Number(oneCredit[1]);
      for (const list of Object.values(backend.remarks.credits)) {
        const at = list.findIndex((c) => c.id === cid);
        if (at < 0) continue;
        if (method === 'DELETE') {
          list.splice(at, 1);
          return respond(config, 200, { success: true });
        }
        const r = creditBody(body as Record<string, unknown>);
        if ('error' in r) return fail(config, r.status as number, { error: r.error });
        list[at] = { id: cid, ...r.credit };
        return respond(config, 200, { success: true, credit: list[at] });
      }
      return fail(config, 404, { error: 'Credit not found.' });
    }

    // ---- Sub-commission ----
    if (method === 'GET' && path === '/api/commissions/recipients')
      return respond(config, 200, { recipients: backend.remarks.recipients });
    if (method === 'POST' && path === '/api/commissions/recipients') {
      const b = body as { name: string; pan: string; gst_no: string };
      if (b.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(b.pan)) {
        return fail(config, 400, { error: 'Invalid PAN (expected format ABCDE1234F).' });
      }
      if (backend.remarks.recipients.some((r) => r.name.toLowerCase() === b.name.toLowerCase())) {
        return fail(config, 409, { error: 'This recipient already exists.' });
      }
      const recipient = { id: ++created, name: b.name, pan: b.pan, gst_no: b.gst_no };
      backend.remarks.recipients.push(recipient);
      return respond(config, 201, { recipient });
    }
    const forInvoice = /^\/api\/commissions\/invoice\/([^/]+)$/.exec(path);
    if (forInvoice) {
      const inv = forInvoice[1];
      if (method === 'GET')
        return respond(config, 200, {
          commissions: backend.remarks.commissions.filter((c) => c.invoice_id === inv),
        });
      if (method === 'POST') {
        const commission = {
          id: ++created,
          invoice_id: inv,
          recipient_id: null,
          paid_to_name: '',
          paid_to_pan: '',
          paid_to_gst: '',
          commission_pct: 0,
          include_tds: true,
          tds_section: '194C',
          file_name: null,
          payments: [],
        };
        backend.remarks.commissions.push(commission);
        return respond(config, 201, { commission });
      }
    }
    const comm = /^\/api\/commissions\/(\d+)$/.exec(path);
    if (comm && (method === 'PUT' || method === 'DELETE')) {
      const c = backend.remarks.commissions.find((x) => x.id === Number(comm[1]));
      if (!c) return fail(config, 404, { error: 'Commission entry not found.' });
      if (method === 'DELETE') {
        backend.remarks.commissions = backend.remarks.commissions.filter((x) => x !== c);
        return respond(config, 200, { success: true });
      }
      const b = body as Record<string, unknown>;
      if ('recipient_id' in b) {
        const rec = backend.remarks.recipients.find((r) => r.id === b.recipient_id);
        c.recipient_id = rec?.id ?? null;
        c.paid_to_name = rec?.name ?? '';
        c.paid_to_pan = rec?.pan ?? '';
        c.paid_to_gst = rec?.gst_no ?? '';
      }
      if ('commission_pct' in b) {
        const pct = Number(b.commission_pct);
        if (!(pct >= 0 && pct <= 100)) {
          return fail(config, 400, { error: 'Commission % must be between 0 and 100.' });
        }
        c.commission_pct = pct;
      }
      if ('include_tds' in b) c.include_tds = !!b.include_tds;
      if ('tds_section' in b) c.tds_section = b.tds_section;
      return respond(config, 200, { commission: c });
    }
    const payFor = /^\/api\/commissions\/(\d+)\/payments$/.exec(path);
    if (method === 'POST' && payFor) {
      const c = backend.remarks.commissions.find((x) => x.id === Number(payFor[1]));
      if (!c) return fail(config, 404, { error: 'Commission entry not found.' });
      const payment = {
        id: ++created,
        commission_id: c.id,
        payment_date: null,
        amount: 0,
        payment_mode: '',
        bank_account_id: null,
        remark: '',
      };
      (c.payments as unknown[]).push(payment);
      return respond(config, 201, { payment });
    }
    const pay = /^\/api\/commissions\/payments\/(\d+)$/.exec(path);
    if (pay && (method === 'PUT' || method === 'DELETE')) {
      for (const c of backend.remarks.commissions) {
        const list = c.payments as Record<string, unknown>[];
        const at = list.findIndex((p) => p.id === Number(pay[1]));
        if (at < 0) continue;
        if (method === 'DELETE') {
          list.splice(at, 1);
          return respond(config, 200, { success: true });
        }
        const b = body as Record<string, unknown>;
        if ('amount' in b && !(Number(b.amount) >= 0)) {
          return fail(config, 400, { error: 'Amount must be zero or more.' });
        }
        list[at] = { ...list[at], ...b };
        return respond(config, 200, { payment: list[at] });
      }
      return fail(config, 404, { error: 'Payment entry not found.' });
    }
    const cfile = /^\/api\/commissions\/(\d+)\/file$/.exec(path);
    if (cfile && (method === 'POST' || method === 'DELETE')) {
      const c = backend.remarks.commissions.find((x) => x.id === Number(cfile[1]));
      if (!c) return fail(config, 404, { error: 'Commission entry not found.' });
      if (method === 'POST') {
        if (!(config.data as FormData).has('file')) {
          return fail(config, 400, { error: 'No file uploaded.' });
        }
        c.file_name = 'invoice-upload.pdf';
      } else c.file_name = null;
      return respond(config, 200, { commission: c });
    }

    if (method === 'GET' && path === '/api/banking/accounts')
      return respond(config, 200, { accounts: backend.banking.accounts });
    if (method === 'GET' && path === '/api/banking/account-holders')
      return respond(config, 200, { accountHolders: backend.banking.holders });
    if (method === 'POST' && path === '/api/banking/account-holders') {
      const name = String((body as { name?: string }).name ?? '').trim();
      if (!name) return fail(config, 400, { error: 'Account Holder Name is required.' });
      const found = backend.banking.holders.find(
        (h) => h.name.toLowerCase() === name.toLowerCase(),
      );
      const holder = found ?? { id: ++created, name };
      if (!found) backend.banking.holders.push(holder);
      return respond(config, 201, { accountHolder: holder });
    }
    if (method === 'POST' && path === '/api/banking/accounts') {
      const b = body as Record<string, string>;
      if (
        backend.banking.accounts.some(
          (a) => a.account_number === b.account_number && a.ifsc_code === b.ifsc_code,
        )
      ) {
        return fail(config, 400, {
          error: 'A bank account with this Account Number and IFSC Code already exists.',
        });
      }
      const account = { id: ++created, ...b, monthly_statuses: {} };
      backend.banking.accounts.push(account);
      return respond(config, 201, { account });
    }
    const upload = /^\/api\/banking\/accounts\/(\d+)\/upload-statement$/.exec(path);
    if (method === 'POST' && upload) {
      const form = config.data as FormData;
      if (!form.has('statement'))
        return fail(config, 400, { error: 'No statement PDF file uploaded.' });
      const { status, body: out } = backend.banking.statement;
      if (status >= 400) return fail(config, status, out);
      return respond(config, status, out);
    }
    const txns = /^\/api\/banking\/accounts\/(\d+)\/transactions$/.exec(path);
    if (method === 'GET' && txns) {
      const month = (config.params as { month?: string } | undefined)?.month;
      const mine = backend.banking.transactions.filter((t) => t.account_id === Number(txns[1]));
      const available = Array.from(new Set(mine.map((t) => String(t.transaction_date).slice(0, 7))))
        .sort()
        .reverse();
      return respond(config, 200, {
        transactions: mine.filter((t) => !month || String(t.transaction_date).startsWith(month)),
        available_months: available,
        selected_month: month ?? null,
      });
    }
    const txn =
      /^\/api\/banking\/transactions\/(\d+)\/(remarks|ledger-head|invoice|invoice-suggestions)$/.exec(
        path,
      );
    if (txn) {
      const t = backend.banking.transactions.find((x) => x.id === Number(txn[1]));
      if (!t) return fail(config, 404, { error: 'Transaction not found.' });
      const b = body as Record<string, unknown> | undefined;
      if (method === 'GET' && txn[2] === 'invoice-suggestions')
        return respond(config, 200, { applies: true, suggestions: backend.banking.suggestions });
      if (method === 'PUT' && txn[2] === 'remarks') {
        t.remarks = b?.remarks;
        return respond(config, 200, { success: true });
      }
      if (method === 'PUT' && txn[2] === 'ledger-head') {
        const node = backend.banking.ledger.find((n) => n.id === b?.ledger_head_id);
        if (b?.ledger_head_id !== null && (!node || node.node_type !== 'head'))
          return fail(config, 400, { error: 'Select a valid ledger head (not a folder).' });
        t.ledger_head_id = node?.id ?? null;
        t.ledger_head_name = node?.name ?? null;
        t.ledger_head_path = node?.name ?? null;
        return respond(config, 200, { success: true });
      }
      if (method === 'PUT' && txn[2] === 'invoice') {
        if (
          b?.invoice_number !== null &&
          !backend.invoices.some((i) => i.invoice_number === b?.invoice_number)
        )
          return fail(config, 400, { error: 'Invoice number does not exist.' });
        t.invoice_number = b?.invoice_number;
        return respond(config, 200, { success: true });
      }
    }
    if (method === 'GET' && path === '/api/ledger') {
      return respond(config, 200, {
        nodes: backend.banking.ledger.map((n) => ({
          ...n,
          usage_count: backend.banking.transactions.filter((t) => t.ledger_head_id === n.id).length,
        })),
      });
    }
    if (method === 'POST' && path === '/api/ledger') {
      const b = body as { parent_id: number | null; node_type: string; name: string };
      if (!b.name?.trim())
        return fail(config, 400, { error: 'Name is required (max 100 characters).' });
      if (
        backend.banking.ledger.some(
          (n) => n.parent_id === b.parent_id && n.name.toLowerCase() === b.name.toLowerCase(),
        )
      ) {
        return fail(config, 409, { error: `"${b.name}" already exists in this folder.` });
      }
      const node = { id: ++created, parent_id: b.parent_id, node_type: b.node_type, name: b.name };
      backend.banking.ledger.push(node);
      return respond(config, 201, { node: { ...node, usage_count: 0 } });
    }
    const lnode = /^\/api\/ledger\/(\d+)$/.exec(path);
    if (lnode && (method === 'PUT' || method === 'DELETE')) {
      const id = Number(lnode[1]);
      const n = backend.banking.ledger.find((x) => x.id === id);
      if (!n) return fail(config, 404, { error: 'Not found.' });
      if (method === 'PUT') n.name = (body as { name: string }).name;
      else {
        const gone = new Set<number>([id]);
        let grew = true;
        while (grew) {
          grew = false;
          for (const x of backend.banking.ledger)
            if (x.parent_id !== null && gone.has(x.parent_id) && !gone.has(x.id)) {
              gone.add(x.id);
              grew = true;
            }
        }
        backend.banking.ledger = backend.banking.ledger.filter((x) => !gone.has(x.id));
      }
      return respond(config, 200, { success: true });
    }
    if (method === 'GET' && path === '/api/accounts')
      return respond(config, 200, { accounts: backend.accounts });

    if (method === 'GET' && path === '/api/files/preview-id') {
      const p = config.params as { productId: string; count: number };
      return respond(config, 200, { fileId: `26-HL-${String(200 + Number(p.count))}` });
    }

    if (method === 'GET' && path === '/api/files') {
      const p = (config.params ?? {}) as Record<string, string | number>;
      const limit = Number(p.limit ?? 10);
      const page = Number(p.page ?? 1);
      const term = String(p.search ?? '').toLowerCase();
      let rows = backend.files;
      if (p.status && p.status !== 'All') {
        const wanted = String(p.status).split(',');
        rows = rows.filter((f) => wanted.includes(f.status));
      }
      if (term) {
        rows = rows.filter((f) =>
          [f.id, f.company_name, f.client_name].some((v) => String(v).toLowerCase().includes(term)),
        );
      }
      if (p.firm_id && p.firm_id !== 'All')
        rows = rows.filter((f) => String(f.firm_id) === String(p.firm_id));
      if (p.bank_id && p.bank_id !== 'All')
        rows = rows.filter((f) => String(f.bank_id) === String(p.bank_id));
      const slice = rows.slice((page - 1) * limit, page * limit);
      return respond(config, 200, {
        files: slice,
        pagination: { total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / limit)) },
      });
    }

    const one = /^\/api\/files\/([^/]+)$/.exec(path);
    if (one) {
      const id = decodeURIComponent(one[1] ?? '');
      const found = backend.files.find((f) => f.id === id);
      if (!found) return fail(config, 404, { error: 'File not found' });
      if (method === 'GET') return respond(config, 200, { file: found });
      if (method === 'PUT') {
        const updated = { ...found, ...(body as object) } as FakeFile;
        backend.files = backend.files.map((f) => (f.id === id ? updated : f));
        return respond(config, 200, { file: updated });
      }
      if (method === 'DELETE') {
        backend.files = backend.files.filter((f) => f.id !== id);
        return respond(config, 200, { success: true, message: `File ${id} deleted` });
      }
    }

    if (method === 'POST' && path === '/api/files') {
      const payload = body as { banks: unknown[] };
      const made = payload.banks.map(() => makeFile(++created, body as Partial<FakeFile>));
      backend.files = [...made, ...backend.files];
      return respond(config, 201, { file: made[0], files: made, count: made.length });
    }

    return fail(config, 404, { error: `No route ${key}` });
  };

  backend.client = createApiClient({
    baseURL: 'https://api.example.test',
    env: 'staging',
    adapter,
  });
  backend.callsTo = (method, prefix) =>
    backend.calls.filter((c) => c.method === method && c.path.startsWith(prefix));
  return backend;
}
