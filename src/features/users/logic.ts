import type { AppUser } from '@/api/users';

/** Presentation logic of the web's Users module. */

export const EMAIL_DOMAIN = '@vinayakassociates.in';

/**
 * The login email as the web and the server build it: lower case, and always on the company
 * domain (a username alone, or another domain, becomes `username@vinayakassociates.in`).
 */
export function normaliseEmail(input: string): string {
  const email = input.trim().toLowerCase();
  if (!email) return '';
  if (!email.includes('@')) return `${email}${EMAIL_DOMAIN}`;
  if (!email.endsWith(EMAIL_DOMAIN)) return `${email.split('@')[0]}${EMAIL_DOMAIN}`;
  return email;
}

export type CreateForm = { full_name: string; email: string; role: 'Team' | 'Superadmin' };
export const EMPTY_CREATE: CreateForm = { full_name: '', email: '', role: 'Team' };

/** The web's checks; returns the field messages (empty when the form is valid). */
export function createErrors(f: CreateForm): Partial<Record<'full_name' | 'email', string>> {
  const errors: Partial<Record<'full_name' | 'email', string>> = {};
  if (!f.full_name.trim()) errors.full_name = 'Full name is required';
  if (!f.email.trim()) errors.email = 'Email address is required';
  return errors;
}

export const isActive = (u: AppUser) => u.is_active !== 0 && u.is_active !== false;
export const isSuperadmin = (u: AppUser) => u.role === 'Superadmin';

export const createdNotice = (name: string) => `Team login created successfully for ${name}.`;
export const statusNotice = (name: string, nextActive: boolean) =>
  `User ${name} is now ${nextActive ? 'Active' : 'Deactivated'}.`;
export const deletedNotice = (name: string) => `User ${name} deleted successfully.`;
