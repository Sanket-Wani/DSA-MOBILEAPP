import { create } from 'zustand';

/**
 * Session store shell (audit A7: minimal Zustand, non-React access for interceptors).
 *
 * The foundation holds ONLY in-memory state. Login, token refresh and `/auth/me` belong to unit
 * S1. Tokens are never put in this store's persisted state; they live in secure storage.
 */

export type Role = 'Superadmin' | 'Team';
export type SessionStatus = 'unknown' | 'signedOut' | 'signedIn';

export type SessionState = {
  status: SessionStatus;
  role: Role | null;
  setSignedIn: (role: Role) => void;
  setSignedOut: () => void;
  reset: () => void;
};

const initial = { status: 'unknown', role: null } as const;

export const useSessionStore = create<SessionState>((set) => ({
  ...initial,
  setSignedIn: (role) => set({ status: 'signedIn', role }),
  setSignedOut: () => set({ status: 'signedOut', role: null }),
  reset: () => set({ ...initial }),
}));
