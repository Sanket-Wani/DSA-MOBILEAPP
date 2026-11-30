import type { BadgeVariant } from '@/design/components/Badge';

/**
 * The three lead tabs of File Logged-in and the statuses behind them. One table drives the tab
 * bar, the heading, the Lost chips and the server query; nothing is computed on the phone.
 *
 * Owner decision 2026-11-29: the tab comes from the file's STATUS as the server stores it.
 * - In-Process: from document stage up to sanction.
 * - Completed: the file reached disbursement (`Disburse`; `Disbursement` and `Approved` are older
 *   names of the same step).
 * - Lost: Rejected from Bank, Cancelled, Qualification Issue (Rejected by Firm) and Hold.
 * The amount rule ("disbursed amount equals sanction amount") is not used: the Disbursement note
 * is session-only on the phone, so the server cannot say it.
 */

export type FileTab = 'inProcess' | 'completed' | 'lost';
export type LostChip = 'all' | 'bankRejected' | 'clientCancelled' | 'dropped';

export const FILE_TABS: { key: FileTab; label: string; heading: string; statuses: string[] }[] = [
  {
    key: 'inProcess',
    label: 'In-Process',
    heading: 'In-Process leads',
    statuses: [
      'WIP (Work in Progress)',
      'Document Pending',
      'IP Pending',
      'Valuation',
      'Legal',
      'Query',
      'Sanction',
      'Eligible',
      'In Progress',
    ],
  },
  {
    key: 'completed',
    label: 'Completed',
    heading: 'Completed leads',
    statuses: ['Disburse', 'Disbursement', 'Approved'],
  },
  {
    key: 'lost',
    label: 'Lost',
    heading: 'Lost leads',
    statuses: ['Rejected from Bank', 'Cancelled', 'Qualification Issue (Rejected by Firm)', 'Hold'],
  },
];

export const LOST_CHIPS: { key: LostChip; label: string; statuses: string[] | null }[] = [
  { key: 'all', label: 'All', statuses: null },
  { key: 'bankRejected', label: 'Bank Rejected', statuses: ['Rejected from Bank'] },
  { key: 'clientCancelled', label: 'Client Cancelled', statuses: ['Cancelled'] },
  {
    key: 'dropped',
    label: 'Dropped',
    statuses: ['Qualification Issue (Rejected by Firm)', 'Hold'],
  },
];

const tabOf = (tab: FileTab) => FILE_TABS.find((t) => t.key === tab) ?? FILE_TABS[0]!;

export const tabHeading = (tab: FileTab) => tabOf(tab).heading;

/** The statuses to ask the server for. The Lost chip narrows the Lost tab only. */
export function statusesFor(tab: FileTab, chip: LostChip): string[] {
  if (tab === 'lost') {
    const narrowed = LOST_CHIPS.find((c) => c.key === chip)?.statuses;
    if (narrowed) return narrowed;
  }
  return tabOf(tab).statuses;
}

/** Status pill colour: the web's `getFileStatusVariant` (`Badge.tsx`). */
export function fileStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'Disburse':
    case 'Disbursement':
    case 'Approved':
      return 'success';
    case 'Sanction':
      return 'info';
    case 'Valuation':
    case 'Legal':
    case 'Query':
    case 'Eligible':
    case 'Document Pending':
    case 'IP Pending':
    case 'Hold':
      return 'warning';
    case 'Rejected from Bank':
    case 'Cancelled':
    case 'Qualification Issue (Rejected by Firm)':
    case 'Rejected':
      return 'danger';
    default:
      return 'neutral';
  }
}

export type StageLabel = 'Login' | 'Sanction' | 'Disbursement';

/**
 * Owner decision 2026-11-29: a lead shows one of three stages, whatever finer status the server
 * holds. Document / Legal / Valuation / PD (and a new file) are Login; In-principle and final
 * sanction are Sanction; disbursement is Disbursement. A fully disbursed file is already moved to
 * the Completed tab by its status. Lost reasons (Rejected from Bank, ...) keep their own wording.
 * Display only: the server value is never changed.
 */
export function stageLabel(status: string): string {
  switch (status) {
    case 'WIP (Work in Progress)':
    case 'In Progress':
    case 'Document Pending':
    case 'Documents':
    case 'Legal':
    case 'Valuation':
    case 'PD':
    case 'Query':
    case 'Eligible':
      return 'Login';
    case 'IP Pending':
    case 'Sanction':
    case 'In-principle Sanction':
    case 'Final Sanction':
      return 'Sanction';
    case 'Disburse':
    case 'Disbursement':
    case 'Approved':
    case 'Partially Disbursed':
      return 'Disbursement';
    default:
      return status;
  }
}

/** Pill colour for a stage label: Login amber, Sanction blue, Disbursement green. */
export const stageVariant = (status: string): BadgeVariant =>
  fileStatusVariant(
    (
      { Login: 'Valuation', Sanction: 'Sanction', Disbursement: 'Disburse' } as Record<
        string,
        string
      >
    )[stageLabel(status)] ?? status,
  );
