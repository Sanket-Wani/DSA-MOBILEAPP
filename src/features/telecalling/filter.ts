import type { FilterTab, LeadContact } from './types';

/**
 * Search + tab filter, as on the web. Pending means "not completed" (so it includes a lead that
 * is in a call). The search matches the name, the masked phone and the raw phone digits.
 */
export function filterContacts(
  contacts: readonly LeadContact[],
  query: string,
  tab: FilterTab,
): LeadContact[] {
  const q = query.toLowerCase().trim();
  return contacts.filter((contact) => {
    if (tab === 'pending' && contact.status === 'completed') return false;
    if (tab === 'completed' && contact.status !== 'completed') return false;
    if (!q) return true;
    return (
      contact.name.toLowerCase().includes(q) ||
      contact.maskedPhone.toLowerCase().includes(q) ||
      contact.rawPhone.includes(q)
    );
  });
}

/** Up to two initials, upper-case ("Rahul Sharma" -> "RS"). */
export function leadInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
