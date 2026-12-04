import { describe, expect, it } from 'vitest';
import {
  isSqliteWasmLoadFailure,
  missingEvoluCapabilities,
  startupFailureToError,
  unknownErrorNames,
  unknownErrorToError,
} from './evolu-errors';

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

  it('describes both errors of a native SuppressedError', () => {
    const suppressed = Object.assign(new Error('An error was suppressed during disposal.'), {
      name: 'SuppressedError',
      error: new Error('port closed'),
      suppressed: new DOMException('Access handle is closed', 'InvalidStateError'),
    });
    expect(unknownErrorToError({ type: 'UnknownError', error: suppressed }).message).toBe(
      'Evolu UnknownError: disposal failed: port closed; original: Access handle is closed',
    );
  });

  it('describes the plain-object SuppressedError Evolu posts between workers', () => {
    const error = {
      name: 'SuppressedError',
      message: 'An error was suppressed during disposal.',
      error: { name: 'TypeError', message: 'Object not disposable.' },
      suppressed: { name: 'NotFoundError', message: 'A requested file could not be found.' },
    };
    const unknown = { type: 'UnknownError' as const, error };
    expect(unknownErrorToError(unknown).message).toBe(
      'Evolu UnknownError: disposal failed: Object not disposable.; original: A requested file could not be found.',
    );
    expect(unknownErrorNames(unknown)).toEqual({
      name: 'SuppressedError',
      innerName: 'NotFoundError',
    });
  });

  it('describes AggregateError errors and cause chains', () => {
    const aggregate = new AggregateError([new Error('a'), new Error('b')], 'several failed');
    expect(unknownErrorToError({ type: 'UnknownError', error: aggregate }).message).toBe(
      'Evolu UnknownError: several failed: a b',
    );
    const withCause = new Error('open failed', { cause: new Error('quota exceeded') });
    expect(unknownErrorToError({ type: 'UnknownError', error: withCause }).message).toBe(
      'Evolu UnknownError: open failed (cause: quota exceeded)',
    );
  });

  it('survives cycles and caps the message length', () => {
    const cyclic: { message: string; cause?: unknown } = { message: 'loop' };
    cyclic.cause = cyclic;
    expect(unknownErrorToError({ type: 'UnknownError', error: cyclic }).message).toBe(
      'Evolu UnknownError: loop',
    );
    const long = unknownErrorToError({ type: 'UnknownError', error: 'x'.repeat(2000) });
    expect(long.message.length).toBeLessThan(600);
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

describe('isSqliteWasmLoadFailure', () => {
  const compileError = { type: 'SqliteWasmCompileError', cause: new TypeError('Load failed') };

  it('finds the wasm failure inside getOrThrow and UnknownError wrappers', () => {
    expect(isSqliteWasmLoadFailure(compileError)).toBe(true);
    const thrown = new Error('SqliteWasmCompileError', { cause: compileError });
    const unknown = { type: 'UnknownError', error: thrown };
    expect(isSqliteWasmLoadFailure(new Error('getOrThrow', { cause: unknown }))).toBe(true);
  });

  it('is false for other failures', () => {
    expect(
      isSqliteWasmLoadFailure(new Error('getOrThrow', { cause: { type: 'DatabaseHeldError' } })),
    ).toBe(false);
    expect(isSqliteWasmLoadFailure(new Error('boom'))).toBe(false);
    expect(isSqliteWasmLoadFailure('SqliteWasmCompileError')).toBe(false);
    expect(isSqliteWasmLoadFailure(undefined)).toBe(false);
  });

  it("doesn't loop on cycles", () => {
    const cyclic: { cause?: unknown } = {};
    cyclic.cause = cyclic;
    expect(isSqliteWasmLoadFailure(cyclic)).toBe(false);
  });
});

describe('startupFailureToError', () => {
  it("describes the failure hidden in Evolu's getOrThrow wrapper", () => {
    const original = new Error('getOrThrow', {
      cause: {
        type: 'UnknownError',
        error: new Error('SqliteWasmCompileError', { cause: new TypeError('Load failed') }),
      },
    });
    const got = startupFailureToError(original);
    expect(got.name).toBe('EvoluStartupError');
    expect(got.message).toBe('Evolu failed to start: SqliteWasmCompileError (cause: Load failed)');
    expect(got.cause).toBe(original);
  });

  it('describes other values too', () => {
    expect(startupFailureToError(new Error('boom')).message).toBe('Evolu failed to start: boom');
    expect(startupFailureToError(undefined).message).toBe('Evolu failed to start: no details');
  });
});
