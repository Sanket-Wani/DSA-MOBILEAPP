# MOD-AC — Accounts (Dashboard, second card) — Analysis

Owner request 2026-11-27 (with MOD-IN). Sources: DSA-Web `Accounts.tsx`, `utils/receivables.ts`, `server/routes/accounts.ts`, types; owner screenshot of the Accounts card.

## Web behaviour

Dashboard has two cards, **File Logged-in** and **Accounts**. Accounts: search ("Search firm, client, GSTIN, year/month..."), Firm filter, and a table: Firm / Year & Month / Client (company, "Client:", "GSTN:") / Invoice Amount + status badge (PENDING red, PARTIAL yellow, COMPLETE green) / Invoice Date. Each row is tinted and has a coloured left bar by status. Clicking a row expands the invoice's Remarks panel (billing info, amount credited, sub-commission) with "Save Ledger Details" and "Close".

## Backend

`GET /api/accounts` returns one row per invoice (firm, year, month, client snapshot, totals, `invoice_tds_rate`, `credits_received`, ledger fields). The web filters client-side.

## Findings

1. **Record status is computed in the web, not by the server**: `rc = computeReceivables(taxable, gst, tds rate (default 2), credits_received)`; status is Pending when nothing is received, Complete when both value and GST are fully received, otherwise Partial. The server sends no status. CLAUDE.md section 7 says the client must not compute receivable allocation. There is no way to show the pictured badge without it, and changing DSA-Web is out of bounds. **Decision (owner to confirm):** port the web's pure function exactly, with parity tests, and flag it as a known conflict with the thin-client rule.
2. The expanded Remarks panel is a separate, writable feature (credits, TDS rate, sub-commission) and is **not built**; rows are display-only. Not in the screenshot.
3. Accounts is the second card of the same Dashboard, so the Home tab gets the web's two-card switch (File Logged-in / Accounts).
4. Shared with MOD-IN: firm filter, search box, pagination and alert components (moved to `src/design/compact`).
