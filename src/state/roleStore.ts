import { create } from 'zustand';

/**
 * Who is signed in. For now there is no username or password: the login screen offers two boxes,
 * one per role, and tapping one signs in as that role (owner decision, 2026-11-29). Real
 * authentication (unit S1) replaces the boxes later; the roles and what each may see stay.
 *
 * The role is kept for the session only, so every start shows the login screen.
 */
export type Role = 'telecaller' | 'management';

/** `all` is not a login: it is full access for the automated tests. */
export type AccessRole = Role | 'all';

export type RoleInfo = {
  label: string;
  /** What the role can open, in words (shown on its login box). */
  sees: string;
  /** Where it lands after signing in. */
  home: '/' | '/telecalling';
  /** Module ids it may use (the ids of `withModule` and the tab bar). */
  modules: readonly string[];
};

export const ROLES: Record<Role, RoleInfo> = {
  telecaller: {
    label: 'Telecaller',
    sees: 'Telecalling',
    home: '/telecalling',
    modules: ['telecalling'],
  },
  management: {
    label: 'Management team',
    sees: 'File Logged-in',
    home: '/',
    modules: ['home'],
  },
};

/** May `role` use module `id`? Nobody signed in may use nothing. */
export const canAccess = (role: AccessRole | null, id: string): boolean =>
  role === 'all' || (role !== null && ROLES[role].modules.includes(id));

/** Where a role starts (and where it is sent when it opens something it may not see). */
export const roleHome = (role: AccessRole | null): '/' | '/telecalling' | '/login' =>
  role === null ? '/login' : role === 'all' ? '/' : ROLES[role].home;

export type RoleState = {
  role: AccessRole | null;
  signIn: (role: Role) => void;
  signOut: () => void;
};

export const useRoleStore = create<RoleState>((set) => ({
  role: null,
  signIn: (role) => set({ role }),
  signOut: () => set({ role: null }),
}));
