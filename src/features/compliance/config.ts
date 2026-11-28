// Compliance document matrix: copied from DSA-Web src/utils/complianceConfig.ts (shared there by server and client); parity-tested.

export type ComplianceCategory = 'TDS' | 'GST' | 'INCOME_TAX';
export type DocScope = 'monthly' | 'annual';

export interface ComplianceDocType {
  key: string;
  label: string;
  short: string;
  scope: DocScope;
  /** One-to-many slot: every upload is kept (e.g. advance-tax challans). */
  multiple?: boolean;
}

export const COMPLIANCE_CATEGORIES: { key: ComplianceCategory; label: string; folder: string }[] = [
  { key: 'TDS', label: 'TDS', folder: 'tds' },
  { key: 'GST', label: 'GST', folder: 'gst' },
  { key: 'INCOME_TAX', label: 'ITR', folder: 'income_tax' },
];

export const COMPLIANCE_DOC_TYPES: Record<ComplianceCategory, ComplianceDocType[]> = {
  TDS: [
    { key: 'tds_return', label: 'TDS returns', short: 'TDS returns', scope: 'monthly' },
    { key: 'tds_challan', label: 'TDS challan', short: 'TDS challan', scope: 'monthly' },
    { key: 'tds_working', label: 'TDS working', short: 'TDS working', scope: 'monthly' },
  ],
  GST: [
    { key: 'gstr1', label: 'GSTR-1', short: 'GSTR-1', scope: 'monthly' },
    { key: 'gstr3b', label: 'GSTR-3B', short: 'GSTR-3B', scope: 'monthly' },
    { key: 'gstr2ab', label: 'GSTR-2A, 2B', short: 'GSTR-2A, 2B', scope: 'monthly' },
    { key: 'gst_working', label: 'GST working', short: 'GST working', scope: 'monthly' },
    { key: 'gstr9', label: 'GSTR-9 (Annual Return)', short: 'GSTR-9', scope: 'annual' },
    {
      key: 'gstr9c',
      label: 'GSTR-9C (Reconciliation Statement)',
      short: 'GSTR-9C',
      scope: 'annual',
    },
  ],
  INCOME_TAX: [
    { key: 'itr_v', label: 'ITR-V / Acknowledgement', short: 'ITR-V', scope: 'annual' },
    { key: 'computation', label: 'Computation of Income', short: 'Computation', scope: 'annual' },
    { key: 'pl_bs', label: 'P&L and Balance (with schedules)', short: 'P&L / BS', scope: 'annual' },
    { key: 'tax_audit', label: 'Audit Report', short: 'Audit Report', scope: 'annual' },
    { key: 'form_26as', label: 'Form 26AS', short: '26AS', scope: 'annual' },
    { key: 'ais_tis', label: 'AIS & TIS Statements', short: 'AIS & TIS', scope: 'annual' },
    // Always last: one-to-many, the row grows as challans are added.
    {
      key: 'tax_challan',
      label: 'Tax Payment Challan',
      short: 'Challan',
      scope: 'annual',
      multiple: true,
    },
  ],
};

export const ANNUAL_PERIOD = 'annual';

export function isValidFy(fy: string): boolean {
  const m = /^(\d{4})-(\d{2})$/.exec(fy);
  if (!m) return false;
  return (Number(m[1]) + 1) % 100 === Number(m[2]);
}

/** Financial year containing the given date, e.g. Nov 2026 -> "2026-27". */
export function currentFy(date = new Date()): string {
  const start = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export function fyLabel(fy: string): string {
  const [start, end] = fy.split('-');
  return `FY ${start}–${end}`;
}

/** Assessment year for a financial year, e.g. FY "2025-26" -> AY "2026-27". */
export function fyToAy(fy: string): string {
  const start = Number(fy.split('-')[0]) + 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** Financial year for an assessment year, e.g. AY "2026-27" -> FY "2025-26". */
export function ayToFy(ay: string): string {
  const start = Number(ay.split('-')[0]) - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export function ayLabel(ay: string): string {
  const [start, end] = ay.split('-');
  return `AY ${start}–${end}`;
}

/** Month label, e.g. "2026-05" -> "2026 May". */
export function periodLabel(period: string): string {
  const [y, m] = period.split('-');
  return `${y} ${(MONTH_NAMES[Number(m) - 1] ?? '').slice(0, 3)}`;
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** April..March rows for a FY with period keys "YYYY-MM". */
export function fyMonths(fy: string): { period: string; label: string; short: string }[] {
  const start = Number(fy.split('-')[0]);
  const out: { period: string; label: string; short: string }[] = [];
  for (let i = 0; i < 12; i++) {
    const monthIdx = (3 + i) % 12; // Apr = 3
    const name = MONTH_NAMES[monthIdx] ?? '';
    const year = monthIdx >= 3 ? start : start + 1;
    out.push({
      period: `${year}-${String(monthIdx + 1).padStart(2, '0')}`,
      label: `${name} ${year}`,
      short: `${name.slice(0, 3)} ${year}`,
    });
  }
  return out;
}

export function findDocType(category: string, docType: string): ComplianceDocType | undefined {
  return COMPLIANCE_DOC_TYPES[category as ComplianceCategory]?.find((d) => d.key === docType);
}

/** Returns an error message, or null when the (category, type, period) slot is valid. */
export function validateSlot(
  fy: string,
  category: string,
  docType: string,
  period: string,
): string | null {
  if (!isValidFy(fy)) return 'Invalid financial year.';
  const def = findDocType(category, docType);
  if (!def) return 'Unknown document type for this category.';
  if (def.scope === 'annual') {
    return period === ANNUAL_PERIOD ? null : 'This document is filed annually.';
  }
  return fyMonths(fy).some((m) => m.period === period)
    ? null
    : 'Period is outside the selected financial year.';
}

/** /{dsa_id}/{fy}/{category}/{document_type}_{period}[_{seq}].pdf (relative to the storage root) */
export function buildStoragePath(
  firmId: number,
  fy: string,
  category: string,
  docType: string,
  period: string,
  seq = 1,
): string {
  const folder =
    COMPLIANCE_CATEGORIES.find((c) => c.key === category)?.folder ?? category.toLowerCase();
  return `${firmId}/${fy}/${folder}/${docType}_${period}${seq > 1 ? `_${seq}` : ''}.pdf`;
}
