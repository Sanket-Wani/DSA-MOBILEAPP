import { useRoleStore } from '@/state/roleStore';

// Global Jest setup. Mocks native modules that have no JS implementation in tests.
jest.mock('@react-native-community/netinfo', () =>
  jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

// Looping animations (the file journey's pulsing nodes, the call screen) must not run in unit
// tests: they keep timers busy and slow every other test. Tests that need motion override this.
import { AccessibilityInfo } from 'react-native';

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

// The app starts with real contacts (src/features/telecalling/seed.ts); the tests keep using the
// fixed demo queue so their expectations do not depend on whose numbers are in the app.
jest.mock('@/features/telecalling/seed', () => {
  const actual = jest.requireActual('@/features/telecalling/seed');
  return {
    ...actual,
    INITIAL_LEADS: actual.DEMO_LEADS,
    seedCallLogs: () => actual.seedCallLogs(actual.DEMO_LEADS),
  };
});

// Tests start signed in with full access (the `all` role); the login and role tests sign out first.

beforeEach(() => {
  useRoleStore.setState({ role: 'all' });
});
