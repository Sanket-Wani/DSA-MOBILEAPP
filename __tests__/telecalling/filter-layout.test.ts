import { filterContacts } from '@/features/telecalling/filter';
import { ROW_HEIGHT, visibleRange, visibleRangeExpanded } from '@/features/telecalling/layout';
import { createInitialState } from '@/features/telecalling/callState';
import type { LeadContact } from '@/features/telecalling/types';

const contacts = (): LeadContact[] => createInitialState().contacts;
const names = (list: LeadContact[]) => list.map((c) => c.name);

describe('filterContacts', () => {
  it('returns everything for All with an empty search', () => {
    expect(filterContacts(contacts(), '', 'all')).toHaveLength(8);
    expect(filterContacts(contacts(), '   ', 'all')).toHaveLength(8);
  });

  it('Done shows only completed leads', () => {
    expect(names(filterContacts(contacts(), '', 'completed'))).toEqual([
      'Priya Deshmukh',
      'Vikram Patil',
    ]);
  });

  it('Pending is everything not completed, including a lead in a call', () => {
    const list = contacts().map((c) =>
      c.id === 'lead-dummy-1' ? { ...c, status: 'in-call' as const } : c,
    );
    const pending = filterContacts(list, '', 'pending');
    expect(pending).toHaveLength(6);
    expect(names(pending)).toContain('Rahul Sharma');
    expect(names(pending)).not.toContain('Priya Deshmukh');
  });

  it('searches names case-insensitively and ignores surrounding spaces', () => {
    expect(names(filterContacts(contacts(), '  RAHUL ', 'all'))).toEqual(['Rahul Sharma']);
    expect(names(filterContacts(contacts(), 'ver', 'all'))).toEqual(['Ananya Verma']);
  });

  it('searches the masked number', () => {
    expect(names(filterContacts(contacts(), '98******45', 'all'))).toEqual(['Rahul Sharma']);
  });

  it('also searches the raw digits (as the web does)', () => {
    expect(names(filterContacts(contacts(), '9867', 'all'))).toEqual(['Amit Kulkarni']);
  });

  it('combines search and tab', () => {
    expect(filterContacts(contacts(), 'priya', 'pending')).toEqual([]);
    expect(names(filterContacts(contacts(), 'priya', 'completed'))).toEqual(['Priya Deshmukh']);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterContacts(contacts(), 'zzz', 'all')).toEqual([]);
  });
});

describe('visibleRange (list windowing)', () => {
  const H = ROW_HEIGHT;

  it('is empty for an empty list', () => {
    expect(visibleRange(0, 480, H, 0, 6)).toEqual({ start: 0, end: 0 });
  });

  it('shows the first rows plus overscan at the top', () => {
    const { start, end } = visibleRange(0, 480, H, 1000, 6);
    expect(start).toBe(0);
    expect(end).toBe(Math.ceil(480 / H) + 6);
  });

  it('moves with the scroll offset and keeps overscan on both sides', () => {
    const offset = H * 100;
    const { start, end } = visibleRange(offset, 480, H, 1000, 6);
    expect(start).toBe(100 - 6);
    expect(end).toBe(100 + Math.ceil(480 / H) + 6);
  });

  it('never goes past the end or before the start', () => {
    expect(visibleRange(H * 9990, 480, H, 10, 6)).toEqual({ start: 0, end: 10 });
    expect(visibleRange(H * 9990, 480, H, 1000, 6).end).toBe(1000);
    expect(visibleRange(-50, 480, H, 3, 6)).toEqual({ start: 0, end: 3 });
  });

  it('renders a small, bounded number of rows even for a huge list', () => {
    const { start, end } = visibleRange(H * 40000, 480, H, 100000, 6);
    expect(end - start).toBeLessThan(30);
  });
});

describe('visibleRangeExpanded (one lead open with its details)', () => {
  const H = ROW_HEIGHT;
  it('is the plain window when nothing is open', () => {
    expect(visibleRangeExpanded(0, 480, H, 100, 6, -1, 0)).toEqual(visibleRange(0, 480, H, 100, 6));
  });
  it('keeps the open row in range even when it is scrolled far away', () => {
    const r = visibleRangeExpanded(H * 50, 480, H, 100, 2, 3, 300);
    expect(r.start).toBeLessThanOrEqual(3);
    expect(r.end).toBeGreaterThan(50);
  });
  it('places the rows after the open one below its details', () => {
    // Scrolled to just under the open row and its 300 px of details: the next row is first.
    const r = visibleRangeExpanded(H * 4 + 300, 480, H, 100, 0, 3, 300);
    expect(r.start).toBeLessThanOrEqual(3);
    expect(r.end).toBeGreaterThanOrEqual(4);
  });
  it('shows the whole list when it is short', () => {
    expect(visibleRangeExpanded(0, 2000, H, 5, 6, 2, 300)).toEqual({ start: 0, end: 5 });
  });
});
