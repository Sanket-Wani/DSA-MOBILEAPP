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
