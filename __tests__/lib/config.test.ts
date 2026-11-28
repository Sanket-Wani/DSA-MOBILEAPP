import { DEFAULT_DEV_API_URL, devHostFromHostUri, parseConfig } from '@/lib/config';

describe('parseConfig', () => {
  it('defaults to development with the local backend in a dev runtime', () => {
    const result = parseConfig({ isDevRuntime: true });
    expect(result).toEqual({
      ok: true,
      config: {
        env: 'development',
        apiUrl: DEFAULT_DEV_API_URL,
        isProduction: false,
        showEnvLabel: true,
      },
    });
  });

  it('requires EXPO_PUBLIC_ENV outside a dev runtime', () => {
    expect(parseConfig({ apiUrl: 'https://api.example.test' }).ok).toBe(false);
  });

  it('rejects an unknown environment', () => {
    expect(parseConfig({ env: 'qa', apiUrl: 'https://api.example.test' }).ok).toBe(false);
  });

  it('accepts http in development', () => {
    const result = parseConfig({ env: 'development', apiUrl: 'http://10.0.2.2:5001/' });
    expect(result).toMatchObject({ ok: true, config: { apiUrl: 'http://10.0.2.2:5001' } });
  });

  it.each(['staging', 'production'])('rejects http in %s', (env) => {
    expect(parseConfig({ env, apiUrl: 'http://api.example.test' }).ok).toBe(false);
  });

  it('requires an API URL for staging and production (no default)', () => {
    expect(parseConfig({ env: 'staging' }).ok).toBe(false);
    expect(parseConfig({ env: 'production' }).ok).toBe(false);
  });

  it('accepts https and strips trailing slashes; hides the label in production', () => {
    const result = parseConfig({ env: 'production', apiUrl: 'https://api.example.test//' });
    expect(result).toEqual({
      ok: true,
      config: {
        env: 'production',
        apiUrl: 'https://api.example.test',
        isProduction: true,
        showEnvLabel: false,
      },
    });
  });

  it.each([
    'https://user:pass@api.example.test',
    'https://api.example.test?token=1',
    'https://api.example.test#frag',
    'ftp://api.example.test',
    'not a url',
  ])('rejects the malformed URL %s', (apiUrl) => {
    expect(parseConfig({ env: 'staging', apiUrl }).ok).toBe(false);
  });
});

describe('development backend address on a phone', () => {
  it('uses the Metro host (the computer) instead of localhost', () => {
    expect(devHostFromHostUri('172.16.16.107:8081')).toBe('172.16.16.107');
    expect(devHostFromHostUri('my-pc.local:8081/--/x')).toBe('my-pc.local');
    const result = parseConfig({ isDevRuntime: true, devHost: '172.16.16.107' });
    expect(result.ok && result.config.apiUrl).toBe('http://172.16.16.107:5001');
  });

  it('ignores a missing or loopback host', () => {
    for (const uri of [undefined, null, '', 'localhost:8081', '127.0.0.1:8081']) {
      expect(devHostFromHostUri(uri)).toBeUndefined();
    }
  });

  it('never overrides an explicit EXPO_PUBLIC_API_URL, and only applies in development', () => {
    const explicit = parseConfig({
      isDevRuntime: true,
      devHost: '10.0.0.5',
      apiUrl: 'http://192.168.1.9:5001',
    });
    expect(explicit.ok && explicit.config.apiUrl).toBe('http://192.168.1.9:5001');
    expect(parseConfig({ env: 'staging', devHost: '10.0.0.5' }).ok).toBe(false);
  });
});
