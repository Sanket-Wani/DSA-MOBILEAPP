/**
 * Sizes of the File Logged-in screen. One place, so the whole screen scales together. Controls are
 * compact; small ones get a larger hit slop where they are pressed (touch area stays 44/48).
 */
export { SIZE } from '@/design/compact/size';

/** Column widths of a record: the web table's columns (File, Client, Firm, Bank), a little tighter than its 120 / 200 / 225 / 150. */
export const COLUMN = { file: 108, client: 170, firm: 150, bank: 130 } as const;

/** The entry / edit form uses the same columns, a little wider for the fields, plus the buttons. */
export const FORM_COLUMN = { file: 150, client: 180, firm: 200, bank: 180, actions: 120 } as const;
