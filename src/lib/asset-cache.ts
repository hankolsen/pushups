/**
 * How the service worker caches the app's built assets, such as the SQLite wasm Evolu
 * needs to start. Kept out of the worker so it can be tested with fakes.
 */

export interface AssetCacheDeps {
  /** This version's cache. */
  readonly cache: Pick<Cache, 'match' | 'put'>;
  /** Looks the path up in every cache, including older versions'. */
  readonly matchAnyCache: (pathname: string) => Promise<Response | undefined>;
  readonly fetch: (request: Request) => Promise<Response>;
  /** Keeps the worker alive for background work, like `FetchEvent.waitUntil`. */
  readonly waitUntil: (promise: Promise<unknown>) => void;
  /** Waits before retrying a failed download. Defaults to a timer. */
  readonly wait?: (ms: number) => Promise<void>;
}

/** How long to wait before retrying a download that got no response, such as Safari's `Load failed`. */
export const RETRY_DELAY_MS = 500;

const defaultWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// A dropped mobile connection is often back a moment later, so retry once.
const retryOnce = async <T>(
  run: () => Promise<T>,
  wait: (ms: number) => Promise<void>,
): Promise<T> => {
  try {
    return await run();
  } catch {
    await wait(RETRY_DELAY_MS);
    return run();
  }
};

/**
 * Caches each asset on its own, so one failed download doesn't throw away the rest
 * (which `cache.addAll` does) and the SQLite wasm is cached even when another asset
 * fails. Returns the paths that couldn't be cached, which are fetched and cached on
 * first use instead.
 */
export const precacheAssets = async (
  cache: Pick<Cache, 'add'>,
  pathnames: Iterable<string>,
  { wait = defaultWait }: { wait?: (ms: number) => Promise<void> } = {},
): Promise<string[]> => {
  const list = [...pathnames];
  const results = await Promise.allSettled(
    list.map((pathname) => retryOnce(() => cache.add(pathname), wait)),
  );
  return list.filter((_, index) => results[index].status === 'rejected');
};

/**
 * Copies assets that couldn't be downloaded from an older version's cache. Built asset
 * names are content-hashed, so an unchanged file, such as the SQLite wasm across most
 * releases, has the same path in both. Unhashed files, such as the icons, are never
 * copied: an older copy may be stale. Must run during install: activating deletes the
 * older caches. Returns the paths no cache had.
 */
export const fillFromOlderCaches = async (
  cache: Pick<Cache, 'put'>,
  pathnames: Iterable<string>,
  matchAnyCache: (pathname: string) => Promise<Response | undefined>,
): Promise<string[]> => {
  const missing: string[] = [];
  for (const pathname of pathnames) {
    const older = isImmutable(pathname) ? await matchAnyCache(pathname) : undefined;
    if (older?.ok) {
      try {
        await cache.put(pathname, older);
        continue;
      } catch {
        // Fall through: report it as missing, it's cached on first use instead.
      }
    }
    missing.push(pathname);
  }
  return missing;
};

const WASM_EXTENSION = '.wasm';

/** Whether the path is the SQLite wasm (the only wasm the app builds), which Evolu needs to start. */
const isWasmAsset = (pathname: string) => pathname.endsWith(WASM_EXTENSION);

/** Where the build emits its content-hashed files, which never change at a given path. */
const IMMUTABLE_PREFIX = '/_app/immutable/';

const isImmutable = (pathname: string) => pathname.includes(IMMUTABLE_PREFIX);

/**
 * Whether the path is a content-hashed wasm the build emitted, such as the DbWorker's
 * own copy of the SQLite wasm. Even when it has no listed counterpart to map to, it's
 * safe to serve from the cache, so Evolu's start doesn't depend on the network.
 */
export const isImmutableWasm = (pathname: string) => isImmutable(pathname) && isWasmAsset(pathname);

/**
 * Whether activating the new worker is safe. Without the SQLite wasm cached, taking over
 * would delete the only cached copies the app can start from.
 */
export const shouldSkipWaiting = (missing: Iterable<string>) => ![...missing].some(isWasmAsset);

/**
 * The asset path a request is cached under. Vite builds the DbWorker separately and
 * emits its own copy of the SQLite wasm as `workers/assets/<name>-<hash>.wasm`, which
 * the manifest doesn't list. The DbWorker fetches that copy, so map it to the listed
 * `assets/<name>.<hash>.wasm` with the same content hash; otherwise the wasm Evolu
 * needs to start would always come from the network. Returns the path unchanged when
 * it's listed or has no listed counterpart.
 */
export const resolveAssetPath = (pathname: string, assets: Iterable<string>): string => {
  const list = [...assets];
  if (list.includes(pathname)) return pathname;
  if (!isWasmAsset(pathname) || !pathname.includes('/workers/')) return pathname;
  const file = pathname.slice(pathname.lastIndexOf('/') + 1);
  for (const asset of list) {
    if (!isWasmAsset(asset)) continue;
    // `<name>.<hash>.wasm`: the hash can contain `-` but not `.`, so split at the last dot.
    const base = asset.slice(asset.lastIndexOf('/') + 1, -WASM_EXTENSION.length);
    const dot = base.lastIndexOf('.');
    if (dot <= 0) continue;
    if (`${base.slice(0, dot)}-${base.slice(dot + 1)}${WASM_EXTENSION}` === file) return asset;
  }
  return pathname;
};

/**
 * Serves a built asset from this version's cache, otherwise from the network (caching
 * it for the next start), otherwise from any older version's cache. Rethrows the
 * network error only when no cache has it.
 */
export const respondWithAsset = async (
  request: Request,
  pathname: string,
  deps: AssetCacheDeps,
): Promise<Response> => {
  const cached = await deps.cache.match(pathname);
  if (cached) return cached;
  // Only content-hashed files may come from an older version's cache; others may be stale.
  const fromOlder = async () => (isImmutable(pathname) ? deps.matchAnyCache(pathname) : undefined);
  let response: Response;
  try {
    // No response, such as Safari's `Load failed` on a dropped connection: retry once.
    response = await retryOnce(() => deps.fetch(request), deps.wait ?? defaultWait);
  } catch (error) {
    // Offline or a dropped connection: an older version's cache may still have it.
    const older = await fromOlder();
    if (older) return older;
    throw error;
  }
  if (response.ok && !response.redirected) {
    deps.waitUntil(deps.cache.put(pathname, response.clone()).catch(() => {}));
    return response;
  }
  // An error response (e.g. a 5xx from the edge) can't compile either; prefer a cached copy.
  return (await fromOlder()) ?? response;
};
