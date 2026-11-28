import { consoleReporter, reporter, scrub, setReporter } from '@/lib/reporting';

describe('scrub', () => {
  it('redacts sensitive keys at any depth', () => {
    const out = scrub({
      user: 'a',
      accessToken: 'abc',
      nested: { password: 'p', headers: { Authorization: 'Bearer xyz', ok: 1 } },
      list: [{ refresh_token: 't' }],
    });
    expect(out).toEqual({
      user: 'a',
      accessToken: '[REDACTED]',
      nested: { password: '[REDACTED]', headers: { Authorization: '[REDACTED]', ok: 1 } },
      list: [{ refresh_token: '[REDACTED]' }],
    });
  });

  it('redacts phone numbers by key name (Telecalling leads must never reach reports)', () => {
    expect(
      scrub({
        name: 'Test Lead',
        rawPhone: '9876543210',
        mobile: '9123456789',
        msisdn: '1',
        ok: 1,
      }),
    ).toEqual({
      name: 'Test Lead',
      rawPhone: '[REDACTED]',
      mobile: '[REDACTED]',
      msisdn: '[REDACTED]',
      ok: 1,
    });
  });

  it('redacts bearer tokens inside strings', () => {
    expect(scrub('failed with Bearer abc.def-123 header')).toBe(
      'failed with Bearer [REDACTED] header',
    );
  });

  it('reduces errors to name and scrubbed message', () => {
    expect(scrub(new Error('Bearer secret.token boom'))).toEqual({
      name: 'Error',
      message: 'Bearer [REDACTED] boom',
    });
  });
});

describe('reporter', () => {
  afterEach(() => setReporter(consoleReporter));

  it('passes only scrubbed data to the active reporter', () => {
    const captured: unknown[] = [];
    setReporter({
      captureException: (e, ctx) => captured.push([e, ctx]),
      captureMessage: (m, ctx) => captured.push([m, ctx]),
    });
    reporter.captureException(new Error('x'), { token: 'abc', source: 'test' });
    reporter.captureMessage('Bearer abc.def', { password: 'p' });
    expect(captured).toEqual([
      [
        { name: 'Error', message: 'x' },
        { token: '[REDACTED]', source: 'test' },
      ],
      ['Bearer [REDACTED]', { password: '[REDACTED]' }],
    ]);
  });
});
