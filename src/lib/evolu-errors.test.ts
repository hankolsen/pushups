import { describe, expect, it } from 'vitest';
import { missingEvoluCapabilities, unknownErrorToError } from './evolu-errors';

describe('unknownErrorToError', () => {
  it('keeps an Error payload as message and cause', () => {
    const cause = new Error('SharedWorker is not defined');
    const got = unknownErrorToError({ type: 'UnknownError', error: cause });
    expect(got).toBeInstanceOf(Error);
    expect(got.name).toBe('EvoluUnknownError');
    expect(got.message).toBe('Evolu UnknownError: SharedWorker is not defined');
    expect(got.cause).toBe(cause);
  });

  it('describes strings, arrays and plain error objects', () => {
    expect(unknownErrorToError({ type: 'UnknownError', error: 'boom' }).message).toBe(
      'Evolu UnknownError: boom',
    );
    expect(
      unknownErrorToError({ type: 'UnknownError', error: ['failed:', { message: 'disk full' }] })
        .message,
    ).toBe('Evolu UnknownError: failed: disk full');
    expect(unknownErrorToError({ type: 'UnknownError', error: undefined }).message).toBe(
      'Evolu UnknownError: no details',
    );
  });
});

describe('missingEvoluCapabilities', () => {
  it('lists nothing when everything is available', () => {
    const scope = {
      SharedWorker: function SharedWorker() {},
      navigator: { storage: { getDirectory: () => undefined }, locks: {} },
    };
    expect(missingEvoluCapabilities(scope)).toEqual([]);
  });

  it('lists missing features', () => {
    expect(missingEvoluCapabilities({ navigator: {} })).toEqual([
      'SharedWorker',
      'OPFS',
      'WebLocks',
    ]);
  });
});
