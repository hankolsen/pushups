import { describe, expect, it, vi } from 'vitest';
import { precacheAssets, respondWithAsset, type AssetCacheDeps } from './asset-cache';

const WASM = '/_app/immutable/assets/sqlite3.wasm';
const request = () => new Request(`https://pushups.win${WASM}`);

const makeDeps = (overrides: Partial<AssetCacheDeps> = {}): AssetCacheDeps => ({
  cache: { match: vi.fn().mockResolvedValue(undefined), put: vi.fn().mockResolvedValue(undefined) },
  matchAnyCache: vi.fn().mockResolvedValue(undefined),
  fetch: vi.fn().mockResolvedValue(new Response('network')),
  waitUntil: vi.fn(),
  ...overrides,
});

describe('precacheAssets', () => {
  it('caches the other assets when one fails and returns the failed paths', async () => {
    const add = vi.fn((path: string) =>
      path === '/broken.png' ? Promise.reject(new TypeError('Load failed')) : Promise.resolve(),
    );
    await expect(precacheAssets({ add }, [WASM, '/broken.png', '/app.js'])).resolves.toEqual([
      '/broken.png',
    ]);
    expect(add).toHaveBeenCalledTimes(3);
  });
});

describe('respondWithAsset', () => {
  it("serves this version's cached copy without the network", async () => {
    const cached = new Response('cached');
    const deps = makeDeps({
      cache: { match: vi.fn().mockResolvedValue(cached), put: vi.fn() },
    });
    await expect(respondWithAsset(request(), WASM, deps)).resolves.toBe(cached);
    expect(deps.fetch).not.toHaveBeenCalled();
  });

  it('fetches a missing asset and caches it for the next start', async () => {
    const deps = makeDeps();
    const response = await respondWithAsset(request(), WASM, deps);
    expect(await response.text()).toBe('network');
    expect(deps.cache.put).toHaveBeenCalledWith(WASM, expect.any(Response));
    expect(deps.waitUntil).toHaveBeenCalledTimes(1);
  });

  it("falls back to an older version's cache when the network fails", async () => {
    const older = new Response('older');
    const deps = makeDeps({
      fetch: vi.fn().mockRejectedValue(new TypeError('Load failed')),
      matchAnyCache: vi.fn().mockResolvedValue(older),
    });
    await expect(respondWithAsset(request(), WASM, deps)).resolves.toBe(older);
  });

  it('prefers a cached copy over an error response', async () => {
    const older = new Response('older');
    const deps = makeDeps({
      fetch: vi.fn().mockResolvedValue(new Response('down', { status: 503 })),
      matchAnyCache: vi.fn().mockResolvedValue(older),
    });
    await expect(respondWithAsset(request(), WASM, deps)).resolves.toBe(older);
    expect(deps.cache.put).not.toHaveBeenCalled();
  });

  it('returns the error response when no cache has the asset', async () => {
    const deps = makeDeps({
      fetch: vi.fn().mockResolvedValue(new Response('down', { status: 503 })),
    });
    const response = await respondWithAsset(request(), WASM, deps);
    expect(response.status).toBe(503);
  });

  it('rethrows the network error when no cache has the asset', async () => {
    const error = new TypeError('Load failed');
    const deps = makeDeps({ fetch: vi.fn().mockRejectedValue(error) });
    await expect(respondWithAsset(request(), WASM, deps)).rejects.toBe(error);
  });
});
