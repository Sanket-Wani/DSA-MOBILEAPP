import { shownFileName } from '@/features/telecalling/useTelecalling';
import { leadInitials } from '@/features/telecalling/filter';
import { maskPhoneNumber } from '@/features/telecalling/phone';
import { formatDuration } from '@/features/telecalling/time';
import { formatDateTime } from '@/lib/format';

describe('maskPhoneNumber (web rules)', () => {
  it.each([
    ['9820112345', '98******45'],
    ['98201 12345', '98******45'],
    ['(982) 011-2345', '98******45'],
    ['98201-12345', '98******45'],
    ['+919820112345', '+91 98******45'],
    ['+91 98201 12345', '+91 98******45'],
    ['919820112345', '+91 98******45'],
    ['9876543', '9*****3'],
    ['12345', '12****'],
    ['', '—'],
  ])('%s -> %s', (input, expected) => {
    expect(maskPhoneNumber(input)).toBe(expected);
  });

  it('keeps only the first and last two digits of a 10 digit number', () => {
    const masked = maskPhoneNumber('9123456789');
    expect(masked).toBe('91******89');
    expect(masked).not.toContain('2345');
  });

  it('masks longer numbers with at least four stars', () => {
    expect(maskPhoneNumber('12345678901234')).toMatch(/^12\*{4,}34$/);
  });
});

describe('formatDuration', () => {
  it.each([
    [0, '00:00'],
    [5, '00:05'],
    [85, '01:25'],
    [142, '02:22'],
    [3599, '59:59'],
    [3600, '60:00'],
  ])('%i s -> %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('formatDateTime (web format)', () => {
  it('formats local time as "DD Mon YYYY, hh:mm AM/PM"', () => {
    expect(formatDateTime(new Date(2026, 0, 4, 10, 30))).toBe('04 Jan 2026, 10:30 AM');
    expect(formatDateTime(new Date(2026, 11, 25, 0, 5))).toBe('25 Dec 2026, 12:05 AM');
    expect(formatDateTime(new Date(2026, 5, 9, 12, 0))).toBe('09 Jun 2026, 12:00 PM');
    expect(formatDateTime(new Date(2026, 5, 9, 23, 59))).toBe('09 Jun 2026, 11:59 PM');
  });

  it('handles empty and unparseable input like the web helper', () => {
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime(undefined)).toBe('');
    expect(formatDateTime('not a date')).toBe('not a date');
  });
});

describe('leadInitials', () => {
  it.each([
    ['Rahul Sharma', 'RS'],
    ['priya', 'P'],
    ['Amit  Kumar Kulkarni', 'AK'],
    ['  ', ''],
  ])('%s -> %s', (name, expected) => {
    expect(leadInitials(name)).toBe(expected);
  });
});

describe('shownFileName', () => {
  it('shows a real file name and hides provider ids', () => {
    expect(shownFileName('leads.csv')).toBe('leads.csv');
    expect(shownFileName('Leads 2026.XLSX')).toBe('Leads 2026.XLSX');
    expect(shownFileName('acc=3;doc=encoded=tznfRTXg')).toBe('the selected file');
    expect(shownFileName('msf:1234')).toBe('the selected file');
  });
});

describe('the app starting contacts', () => {
  const { INITIAL_LEADS } = jest.requireActual('@/features/telecalling/seed') as {
    INITIAL_LEADS: readonly { name: string; rawPhone: string; status: string }[];
  };
  it('starts with the three real contacts, then dummy numbers that cannot ring anyone', () => {
    expect(INITIAL_LEADS.slice(0, 3).map((c) => [c.name, c.rawPhone])).toEqual([
      ['Pavan Shimpi', '9322051181'],
      ['Vipul Wakalkar', '9881133662'],
      ['Pavan Shimpi 2', '7823051181'],
    ]);
    for (const c of INITIAL_LEADS.slice(3)) expect(c.rawPhone.startsWith('5')).toBe(true);
    expect(INITIAL_LEADS.every((c) => c.status === 'pending')).toBe(true);
  });
});
