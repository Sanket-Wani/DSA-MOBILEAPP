import { AxiosError, type AxiosResponse } from 'axios';

import {
  AppError,
  GENERIC_SERVER_MESSAGE,
  NETWORK_MESSAGE,
  TIMEOUT_MESSAGE,
  toAppError,
} from '@/api/errors';

function httpError(status: number, data: unknown): AxiosError {
  const response = { status, data, statusText: '', headers: {}, config: {} } as AxiosResponse;
  return new AxiosError('failed', 'ERR_BAD_RESPONSE', undefined, undefined, response);
}

describe('toAppError', () => {
  it('returns AppError instances unchanged', () => {
    const e = new AppError({ kind: 'config', message: 'm' });
    expect(toAppError(e)).toBe(e);
  });

  it('maps network failures and timeouts', () => {
    expect(toAppError(new AxiosError('x', 'ERR_NETWORK'))).toMatchObject({
      kind: 'network',
      message: NETWORK_MESSAGE,
      retryable: true,
    });
    expect(toAppError(new AxiosError('x', 'ECONNABORTED'))).toMatchObject({
      kind: 'timeout',
      message: TIMEOUT_MESSAGE,
      retryable: true,
    });
  });

  it('maps cancellation', () => {
    expect(toAppError(new AxiosError('x', 'ERR_CANCELED')).kind).toBe('cancelled');
  });

  it('never exposes raw server text for 5xx', () => {
    const e = toAppError(httpError(500, { error: 'SQLITE_ERROR: no such table users' }));
    expect(e).toMatchObject({ kind: 'server', status: 500, message: GENERIC_SERVER_MESSAGE });
    expect(e.message).not.toMatch(/SQLITE/);
    expect(e.retryable).toBe(true);
  });

  it.each([
    [401, 'auth'],
    [403, 'forbidden'],
    [404, 'notFound'],
  ])('maps %i to %s using the server message', (status, kind) => {
    const e = toAppError(httpError(status, { error: 'Server said no' }));
    expect(e).toMatchObject({ kind, status, message: 'Server said no', retryable: false });
  });

  it('preserves 409 bodies and details', () => {
    const body = { error: 'Duplicate', errors: ['a', 'b', 3], extra: true };
    const e = toAppError(httpError(409, body));
    expect(e).toMatchObject({ kind: 'conflict', status: 409, details: ['a', 'b'], body });
  });

  it('preserves 422 bodies as validation errors', () => {
    const body = { warning: 'gap', error: 'Bad statement' };
    const e = toAppError(httpError(422, body));
    expect(e).toMatchObject({ kind: 'validation', status: 422, message: 'Bad statement', body });
  });

  it('reads errors[] for 400 validation', () => {
    const e = toAppError(httpError(400, { error: 'Invalid', errors: ['Name is required'] }));
    expect(e).toMatchObject({ kind: 'validation', details: ['Name is required'] });
    expect(e.body).toBeUndefined();
  });

  it('falls back to a default message when the body has none', () => {
    expect(toAppError(httpError(400, '<html>')).message).toBe(
      'The request could not be processed.',
    );
  });

  it('wraps unknown values without leaking their text', () => {
    expect(toAppError(new Error('internal secret'))).toMatchObject({
      kind: 'unknown',
      message: 'Something went wrong.',
    });
    expect(toAppError('weird').kind).toBe('unknown');
  });
});
