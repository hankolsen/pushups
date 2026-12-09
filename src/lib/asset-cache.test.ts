import { describe, expect, it, vi } from 'vitest';
import {
  fillFromOlderCaches,
  isImmutableWasm,
  precacheAssets,
  resolveAssetPath,
  respondWithAsset,
  shouldSkipWaiting,
  type AssetCacheDeps,
} from './asset-cache';

const WASM = '/_app/immutable/assets/sqlite3.wasm';
const request = () => new Request(`https://pushups.win${WASM}`);

const makeDeps = (overrides: Partial<AssetCacheDeps> = {}): AssetCacheDeps => ({
  cache: { match: vi.fn().mockResolvedValue(undefined), put: vi.fn().mockResolvedValue(undefined) },
  matchAnyCache: vi.fn().mockResolvedValue(undefined),
  fetch: vi.fn().mockResolvedValue(new Response('network')),
  waitUntil: vi.fn(),
  wait: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe('precacheAssets', () => {
  it('caches the other assets when one fails and returns the failed paths', async () => {
    const add = vi.fn((path: string) =>
      path === '/broken.png' ? Promise.reject(new TypeError('Load failed')) : Promise.resolve(),
    );
    const wait = vi.fn().mockResolvedValue(undefined);
    await expect(
      precacheAssets({ add }, [WASM, '/broken.png', '/app.js'], { wait }),
    ).resolves.toEqual(['/broken.png']);
    // Three first tries, then one retry of the failed asset.
    expect(add).toHaveBeenCalledTimes(4);
    expect(wait).toHaveBeenCalledTimes(1);
  });

  it('caches an asset whose first download failed when a retry succeeds', async () => {
    const add = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Load failed'))
      .mockResolvedValue(undefined);
    const wait = vi.fn().mockResolvedValue(undefined);
    await expect(precacheAssets({ add }, [WASM], { wait })).resolves.toEqual([]);
    expect(add).toHaveBeenCalledTimes(2);
  });
});

describe('fillFromOlderCaches', () => {
  it("copies failed assets from an older version's cache and returns the rest", async () => {
    const older = new Response('older wasm');
    const put = vi.fn().mockResolvedValue(undefined);
    const matchAnyCache = vi.fn((path: string) =>
      Promise.resolve(path === WASM ? older : undefined),
    );
    await expect(fillFromOlderCaches({ put }, [WASM, '/app.js'], matchAnyCache)).resolves.toEqual([
      '/app.js',
    ]);
    expect(put).toHaveBeenCalledWith(WASM, older);
  });

  it('never copies an unhashed file, which may be stale', async () => {
    const put = vi.fn();
    const matchAnyCache = vi.fn().mockResolvedValue(new Response('older'));
    await expect(fillFromOlderCaches({ put }, ['/favicon.svg'], matchAnyCache)).resolves.toEqual([
      '/favicon.svg',
    ]);
    expect(put).not.toHaveBeenCalled();
  });

  it('reports an asset as missing when copying it fails', async () => {
    const put = vi.fn().mockRejectedValue(new Error('QuotaExceededError'));
    const matchAnyCache = vi.fn().mockResolvedValue(new Response('older'));
    await expect(fillFromOlderCaches({ put }, [WASM], matchAnyCache)).resolves.toEqual([WASM]);
  });
});

describe('shouldSkipWaiting', () => {
  it('waits to activate only when the SQLite wasm is missing', () => {
    expect(shouldSkipWaiting([])).toBe(true);
    expect(shouldSkipWaiting(['/app.js'])).toBe(true);
    expect(shouldSkipWaiting(['/app.js', WASM])).toBe(false);
  });
});

describe('isImmutableWasm', () => {
  it("recognizes the build's wasm, including the DbWorker's own copy", () => {
    expect(isImmutableWasm(WASM)).toBe(true);
    expect(isImmutableWasm('/_app/immutable/workers/assets/sqlite3-Other123.wasm')).toBe(true);
  });

  it('rejects other files and wasm outside the build output', () => {
    expect(isImmutableWasm('/_app/immutable/workers/Db.worker-DFUNM2P_.js')).toBe(false);
    expect(isImmutableWasm('/static/sqlite3.wasm')).toBe(false);
  });
});

describe('resolveAssetPath', () => {
  const listed = '/_app/immutable/assets/sqlite3.Cd6-Pjb9.wasm';
  const assets = new Set([listed, '/_app/immutable/workers/Db.worker-DFUNM2P_.js']);

  it("maps the DbWorker's copy of the wasm to the listed one with the same hash", () => {
    expect(resolveAssetPath('/_app/immutable/workers/assets/sqlite3-Cd6-Pjb9.wasm', assets)).toBe(
      listed,
    );
  });

  it('keeps listed and other paths unchanged', () => {
    expect(resolveAssetPath(listed, assets)).toBe(listed);
    expect(resolveAssetPath('/_app/immutable/workers/Db.worker-DFUNM2P_.js', assets)).toBe(
      '/_app/immutable/workers/Db.worker-DFUNM2P_.js',
    );
    expect(resolveAssetPath('/favicon.svg', assets)).toBe('/favicon.svg');
  });

  it('keeps a worker wasm whose hash matches no listed asset unchanged', () => {
    const other = '/_app/immutable/workers/assets/sqlite3-Other123.wasm';
    expect(resolveAssetPath(other, assets)).toBe(other);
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

  it('does not fall back to an older cache for an unhashed file', async () => {
    const deps = makeDeps({
      fetch: vi.fn().mockRejectedValue(new TypeError('Load failed')),
      matchAnyCache: vi.fn().mockResolvedValue(new Response('older')),
    });
    await expect(
      respondWithAsset(new Request('https://pushups.win/favicon.svg'), '/favicon.svg', deps),
    ).rejects.toThrow('Load failed');
    expect(deps.matchAnyCache).not.toHaveBeenCalled();
  });

  it('returns the error response when no cache has the asset', async () => {
    const deps = makeDeps({
      fetch: vi.fn().mockResolvedValue(new Response('down', { status: 503 })),
    });
    const response = await respondWithAsset(request(), WASM, deps);
    expect(response.status).toBe(503);
  });

  it('retries a download that got no response before falling back', async () => {
    const deps = makeDeps({
      fetch: vi
        .fn()
        .mockRejectedValueOnce(new TypeError('Load failed'))
        .mockResolvedValue(new Response('network')),
    });
    const response = await respondWithAsset(request(), WASM, deps);
    expect(await response.text()).toBe('network');
    expect(deps.fetch).toHaveBeenCalledTimes(2);
    expect(deps.wait).toHaveBeenCalledTimes(1);
    expect(deps.matchAnyCache).not.toHaveBeenCalled();
    expect(deps.cache.put).toHaveBeenCalledWith(WASM, expect.any(Response));
  });

  it('caches an unlisted worker wasm under its own path and serves it offline', async () => {
    const workerWasm = '/_app/immutable/workers/assets/sqlite3-Other123.wasm';
    const workerRequest = new Request(`https://pushups.win${workerWasm}`);
    const store = new Map<string, Response>();
    const cache = {
      match: vi.fn((path: string) => Promise.resolve(store.get(path)?.clone())),
      put: vi.fn((path: string, response: Response) => {
        store.set(path, response);
        return Promise.resolve();
      }),
    };
    const online = makeDeps({ cache: cache as unknown as AssetCacheDeps['cache'] });
    await respondWithAsset(workerRequest, workerWasm, online);
    expect(cache.put).toHaveBeenCalledWith(workerWasm, expect.any(Response));

    const offline = makeDeps({
      cache: cache as unknown as AssetCacheDeps['cache'],
      fetch: vi.fn().mockRejectedValue(new TypeError('Load failed')),
    });
    const response = await respondWithAsset(workerRequest, workerWasm, offline);
    expect(await response.text()).toBe('network');
    expect(offline.fetch).not.toHaveBeenCalled();
  });

  it('rethrows the network error when no cache has the asset', async () => {
    const error = new TypeError('Load failed');
    const deps = makeDeps({ fetch: vi.fn().mockRejectedValue(error) });
    await expect(respondWithAsset(request(), WASM, deps)).rejects.toBe(error);
  });
});
