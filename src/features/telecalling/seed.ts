import type { CallLog, LeadContact } from './types';

/**
 * Fictitious demonstration leads, identical to the web screen's built-in data. They are the
 * starting queue and what the reset button restores. No real person's data.
 */
export const INITIAL_LEADS: readonly LeadContact[] = [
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

/** One "Earlier" log per already-completed seed lead, as on the web. */
export function seedCallLogs(): Record<string, CallLog[]> {
  const seed: Record<string, CallLog[]> = {};
  for (const c of INITIAL_LEADS) {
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
