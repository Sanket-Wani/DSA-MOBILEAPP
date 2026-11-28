import type { ConfigContext } from 'expo/config';

import createConfig from '../../app.config';

const context = { config: {} } as ConfigContext;

describe('app config platform scope', () => {
  it('targets Android and iOS only (Expo Web is not an approved target)', () => {
    const { platforms } = createConfig(context);
    expect(platforms).toEqual(['ios', 'android']);
    // Regression: with 'web' enabled `expo start` serves a web bundle that fails because
    // react-native-web is intentionally not installed.
    expect(platforms).not.toContain('web');
  });
});
