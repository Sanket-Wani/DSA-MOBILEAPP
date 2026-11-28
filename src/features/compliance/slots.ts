import type { ComplianceDocument } from '@/api/compliance';

import { currentFy } from './config';

/** Key of one slot (a cell of the compliance tables). Same shape as the web. */
export const slotKey = (category: string, docType: string, period: string, fy: string) =>
  `${fy}|${category}|${docType}|${period}`;

/** Documents grouped by slot, each slot ordered by sequence. */
export function groupBySlot(documents: ComplianceDocument[]): Map<string, ComplianceDocument[]> {
  const map = new Map<string, ComplianceDocument[]>();
  for (const d of documents) {
    const k = slotKey(d.category, d.document_type, d.period, d.fy);
    map.set(
      k,
      [...(map.get(k) ?? []), d].sort((a, b) => a.seq - b.seq),
    );
  }
  return map;
}

const fyOf = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

/** ITR shows these financial years side by side (8, newest first). */
export function itrFyList(date = new Date()): string[] {
  const start = Number(currentFy(date).split('-')[0]);
  return Array.from({ length: 8 }, (_, i) => fyOf(start + 1 - i));
}

/** The financial years offered for TDS and GST: previous, current and next. */
export function fyOptions(date = new Date()): string[] {
  const start = Number(currentFy(date).split('-')[0]);
  return [start - 1, start, start + 1].map(fyOf);
}

export const FOOTNOTE =
  'PDF files only (max 15 MB). Delete a document to upload a new one; Tax Payment Challans keep every upload.';
export const DELETE_CONFIRM = 'Delete this document? This cannot be undone.';
