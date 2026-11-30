import { maskPhoneNumber } from './phone';
import type { CallLog, LeadContact } from './types';

/**
 * Fictitious demonstration leads, identical to the web screen's built-in data. No real person's
 * data. The app does not start with these any more (see `INITIAL_LEADS`); the tests do, so that
 * they keep a fixed, known queue (jest.setup.ts points `INITIAL_LEADS` here).
 */
export const DEMO_LEADS: readonly LeadContact[] = [
  {
    id: 'lead-dummy-1',
    name: 'Rahul Sharma',
    rawPhone: '9820112345',
    maskedPhone: '98******45',
    status: 'pending',
  },
  {
    id: 'lead-dummy-2',
    name: 'Priya Deshmukh',
    rawPhone: '9819234567',
    maskedPhone: '98******67',
    status: 'completed',
    callDuration: 142,
    disposition: 'Interested - Follow Up Scheduled',
    notes: 'Interested in business loan of 25 Lakhs. Follow up on Monday.',
  },
  {
    id: 'lead-dummy-3',
    name: 'Amit Kulkarni',
    rawPhone: '9867345678',
    maskedPhone: '98******78',
    status: 'pending',
  },
  {
    id: 'lead-dummy-4',
    name: 'Neha Joshi',
    rawPhone: '9833456789',
    maskedPhone: '98******89',
    status: 'pending',
  },
  {
    id: 'lead-dummy-5',
    name: 'Vikram Patil',
    rawPhone: '9822567890',
    maskedPhone: '98******90',
    status: 'completed',
    callDuration: 85,
    disposition: 'Documents Required',
    notes: 'Requested checklist of ITR and bank statement documents via WhatsApp.',
  },
  {
    id: 'lead-dummy-6',
    name: 'Ananya Verma',
    rawPhone: '9845671234',
    maskedPhone: '98******34',
    status: 'pending',
  },
  {
    id: 'lead-dummy-7',
    name: 'Suresh Bhosale',
    rawPhone: '9890123456',
    maskedPhone: '98******56',
    status: 'pending',
  },
  {
    id: 'lead-dummy-8',
    name: 'Pooja Mehta',
    rawPhone: '9870987654',
    maskedPhone: '98******54',
    status: 'pending',
  },
];

const lead = (id: string, name: string, rawPhone: string, sort: number): LeadContact => ({
  id,
  name,
  rawPhone,
  maskedPhone: maskPhoneNumber(rawPhone),
  status: 'pending',
  sort,
});

/**
 * The queue the app starts with, and what the reset button restores (owner, 2026-11-29): three
 * real contacts, so Call really dials them through the SIM, then dummy ones. The dummy numbers
 * start with 5, which no Indian mobile does, so they can never ring a real person.
 */
export const INITIAL_LEADS: readonly LeadContact[] = [
  lead('lead-1', 'Pavan Shimpi', '9322051181', 1),
  lead('lead-2', 'Vipul Wakalkar', '9881133662', 2),
  lead('lead-3', 'Pavan Shimpi 2', '7823051181', 3),
  lead('lead-dummy-1', 'Rahul Sharma', '5550100001', 4),
  lead('lead-dummy-2', 'Priya Deshmukh', '5550100002', 5),
  lead('lead-dummy-3', 'Amit Kulkarni', '5550100003', 6),
  lead('lead-dummy-4', 'Neha Joshi', '5550100004', 7),
  lead('lead-dummy-5', 'Vikram Patil', '5550100005', 8),
];

/** One "Earlier" log per already-completed seed lead, as on the web. */
export function seedCallLogs(
  leads: readonly LeadContact[] = INITIAL_LEADS,
): Record<string, CallLog[]> {
  const seed: Record<string, CallLog[]> = {};
  for (const c of leads) {
    if (c.status === 'completed') {
      seed[c.id] = [
        {
          id: `seed-${c.id}`,
          timestamp: 'Earlier',
          duration: c.callDuration ?? 0,
          disposition: c.disposition ?? 'Completed',
          notes: c.notes ?? '',
        },
      ];
    }
  }
  return seed;
}
