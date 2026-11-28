import { useSessionStore } from '@/auth/sessionStore';
import { usePrefsStore } from '@/state/prefsStore';

describe('session store', () => {
  beforeEach(() => useSessionStore.getState().reset());

  it('starts unknown and tracks sign-in/out', () => {
    expect(useSessionStore.getState()).toMatchObject({ status: 'unknown', role: null });
    useSessionStore.getState().setSignedIn('Team');
    expect(useSessionStore.getState()).toMatchObject({ status: 'signedIn', role: 'Team' });
    useSessionStore.getState().setSignedOut();
    expect(useSessionStore.getState()).toMatchObject({ status: 'signedOut', role: null });
  });

  it('holds no token fields', () => {
    expect(Object.keys(useSessionStore.getState()).join(',')).not.toMatch(/token/i);
  });
});

describe('prefs store', () => {
  it('stores the selected firm and resets', () => {
    usePrefsStore.getState().setSelectedFirmId(3);
    expect(usePrefsStore.getState().selectedFirmId).toBe(3);
    usePrefsStore.getState().reset();
    expect(usePrefsStore.getState().selectedFirmId).toBeNull();
  });
});
