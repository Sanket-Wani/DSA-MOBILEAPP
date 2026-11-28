# MOD-ADM — Users and Settings — Analysis, Requirements, Plan, Acceptance, Completion (2026-11-27)

Built on the owner's word ("yes build remaining settings and users also"), reversing the earlier "wait for login" decision. Sources: DSA-Web `Users.tsx`, `Settings.tsx`, `server/routes/users.ts`, `server/routes/settings.ts`.

## Web behaviour

**Settings > Banks**: the one list of bank accounts for the app (Banking and Amount Credited > Bank). A table: Shown as, Bank, Branch, Type, Account no., IFSC, Account holder, and Edit / Delete. Add Bank and Edit Bank use one form (Shown as, Bank name with suggestions, Branch, Account type, Account holder with suggestions, Account number, IFSC). Editing the account number or IFSC of a bank that has imported transactions shows a warning. Delete is disabled while the bank is used by transactions, payments, Accounts entries or sub-commission records, and asks first.

**Users**: Name (shield for a Superadmin), Email, Role, Status, Created At, and Deactivate / Activate and Delete. Create Team Login: full name, email (always put on `@vinayakassociates.in`), role Team or Superadmin. Deactivate, Activate and Delete ask first, with the web's warnings.

## Backend (no change needed)

`/api/settings/banks` (list, add, edit, delete) and `/api/users` (list, create, `PUT .../:id/status`, delete). The server refuses deleting a bank in use (409), deactivating or deleting the only Superadmin, and an existing email (400); the app shows these messages.

## Decisions and conflicts for the owner

1. **No role check.** The web hides these screens from non-superadmins, and the server restricts them to a Superadmin. The app has no login, and the live server has none either, so they are listed on the More tab for everyone. When login exists, hide them by role like the web.
2. **Writes are real.** Create, deactivate and delete users, and add, edit and delete banks, go to the live server. A deactivated user cannot sign in to the web.
3. **Self-protection** (cannot deactivate or delete your own account) depends on a signed-in user the server knows; without login the server cannot tell who "you" are, so only the Superadmin-count rules apply.
4. The email rule (company domain) is copied from the web and the server; both apply it, and a test pins it.
5. The modals are bottom sheets; the web's text suggestions (`datalist`) are an inline suggestion list under the field.

## Build (DRY)

`src/api/{settings,users}.ts`, `src/features/{settings,users}`, and two new shared pieces in `src/design/compact`: `ConfirmSheet` (the confirmation sheet used by Settings and Users) and `SuggestField` (free text with suggestions). Bank names reuse the Banking lists. More entries and routes `more/users`, `more/settings`.

## Acceptance and evidence

| Criterion | Evidence |
| --- | --- |
| Settings heading and wording, table rows, type labels, empty state | automated |
| Add bank (body, notice), server message, suggestions for bank and holder | automated |
| Edit bank, identity-change warning only when it applies, notice | automated |
| Delete disabled with the reason when in use; confirm then delete; server 409 message | automated |
| Users heading, rows, role and status, empty state | automated |
| Create: required fields, company-domain email, role choice, server message for a duplicate | automated |
| Deactivate and activate with confirmation and the web warning; delete with the permanent warning; Superadmin-protection messages | automated |
| 5xx generic message with retry; More entries open the screens | automated |
| Keyboard behaviour in the sheets on a phone, real data, visual match | **Owner only, Not verified** |
