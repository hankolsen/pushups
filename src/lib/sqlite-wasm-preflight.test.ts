import { describe, expect, it, vi } from 'vitest';
import {
  CONTROLLER_TIMEOUT_MS,
  prepareSqliteWasm,
  WASM_ATTEMPTS,
  WASM_TIMEOUT_MS,
  type SqliteWasmPreflightDeps,
} from './sqlite-wasm-preflight';

const WASM = 'https://pushups.win/_app/immutable/assets/sqlite3.abc.wasm';

const container = (controller: unknown = null) => {
  const listeners = new Set<() => void>();
  return {
    controller,
    addEventListener: vi.fn((_type: string, listener: () => void) => listeners.add(listener)),
    removeEventListener: vi.fn((_type: string, listener: () => void) => listeners.delete(listener)),
    takeControl(this: { controller: unknown }) {
      this.controller = {};
      for (const listener of listeners) listener();
    },
  };
};

const makeDeps = (overrides: Partial<SqliteWasmPreflightDeps> = {}): SqliteWasmPreflightDeps => ({
  wasmUrl: WASM,
  fetch: vi.fn().mockResolvedValue(new Response('wasm')),
  wait: vi.fn().mockResolvedValue(undefined),
  registerServiceWorker: vi.fn().mockResolvedValue({}),
  serviceWorker: container({}) as unknown as SqliteWasmPreflightDeps['serviceWorker'],
  ...overrides,
});

describe('prepareSqliteWasm', () => {
  it('downloads the wasm once when the first try succeeds', async () => {
    const deps = makeDeps();
    await expect(prepareSqliteWasm(deps)).resolves.toEqual({
      ok: true,
      attempts: 1,
      controlled: true,
    });
    expect(deps.registerServiceWorker).toHaveBeenCalledOnce();
    expect(vi.mocked(deps.fetch).mock.calls[0]?.[0]).toBe(WASM);
  });

  it("retries after Safari's Load failed", async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Load failed'))
      .mockResolvedValue(new Response('wasm'));
    const deps = makeDeps({ fetch });
    await expect(prepareSqliteWasm(deps)).resolves.toMatchObject({ ok: true, attempts: 2 });
    expect(deps.wait).toHaveBeenCalledWith(500);
  });

  it('retries an error response', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('oops', { status: 503 }))
      .mockResolvedValue(new Response('wasm'));
    await expect(prepareSqliteWasm(makeDeps({ fetch }))).resolves.toMatchObject({
      ok: true,
      attempts: 2,
    });
  });

  it('waits for a new service worker to take control before fetching', async () => {
    const sw = container(null);
    const order: string[] = [];
    const deps = makeDeps({
      serviceWorker: sw as unknown as SqliteWasmPreflightDeps['serviceWorker'],
      wait: vi.fn((ms: number) => {
        if (ms === CONTROLLER_TIMEOUT_MS) {
          order.push('waiting');
          sw.takeControl();
        }
        return new Promise<void>(() => {});
      }),
      fetch: vi.fn(() => {
        order.push('fetch');
        return Promise.resolve(new Response('wasm'));
      }),
    });
    await expect(prepareSqliteWasm(deps)).resolves.toMatchObject({ ok: true, controlled: true });
    expect(order).toEqual(['waiting', 'fetch']);
    expect(sw.removeEventListener).toHaveBeenCalled();
  });

  it('fetches anyway when the service worker never takes control', async () => {
    const deps = makeDeps({
      serviceWorker: container(null) as unknown as SqliteWasmPreflightDeps['serviceWorker'],
    });
    await expect(prepareSqliteWasm(deps)).resolves.toMatchObject({ ok: true, controlled: false });
    expect(deps.wait).toHaveBeenCalledWith(CONTROLLER_TIMEOUT_MS);
  });

  it('still fetches when registration is unsupported or fails', async () => {
    const deps = makeDeps({
      registerServiceWorker: vi.fn().mockRejectedValue(new Error('nope')),
      serviceWorker: undefined,
    });
    await expect(prepareSqliteWasm(deps)).resolves.toMatchObject({ ok: true, controlled: false });
  });

  it('resolves with the last error when every download fails', async () => {
    const deps = makeDeps({ fetch: vi.fn().mockRejectedValue(new TypeError('Load failed')) });
    await expect(prepareSqliteWasm(deps)).resolves.toEqual({
      ok: false,
      attempts: WASM_ATTEMPTS,
      controlled: true,
      lastError: 'TypeError: Load failed',
    });
    expect(deps.fetch).toHaveBeenCalledTimes(WASM_ATTEMPTS);
  });

  it('gives up on a stalled download instead of hanging', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => AbortSignal.abort());
    const fetch = vi.fn((_url: unknown, init?: { signal?: AbortSignal }) =>
      init?.signal?.aborted
        ? Promise.reject(new Error('timed out'))
        : new Promise<Response>(() => {}),
    );
    try {
      await expect(prepareSqliteWasm(makeDeps({ fetch }))).resolves.toMatchObject({
        ok: false,
        attempts: WASM_ATTEMPTS,
      });
      expect(timeout).toHaveBeenCalledWith(WASM_TIMEOUT_MS);
    } finally {
      timeout.mockRestore();
    }
  });
});
