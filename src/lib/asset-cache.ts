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
}

/**
 * Caches each asset on its own, so one failed download doesn't throw away the rest
 * (which `cache.addAll` does) and the SQLite wasm is cached even when another asset
 * fails. Returns the paths that couldn't be cached, which are fetched and cached on
 * first use instead.
 */
export const precacheAssets = async (
  cache: Pick<Cache, 'add'>,
  pathnames: Iterable<string>,
): Promise<string[]> => {
  const list = [...pathnames];
  const results = await Promise.allSettled(list.map((pathname) => cache.add(pathname)));
  return list.filter((_, index) => results[index].status === 'rejected');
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
  let response: Response;
  try {
    response = await deps.fetch(request);
  } catch (error) {
    // Offline or a dropped connection: an older version's cache may still have it.
    const older = await deps.matchAnyCache(pathname);
    if (older) return older;
    throw error;
  }
  if (response.ok) {
    deps.waitUntil(deps.cache.put(pathname, response.clone()).catch(() => {}));
    return response;
  }
  // An error response (e.g. a 5xx from the edge) can't compile either; prefer a cached copy.
  return (await deps.matchAnyCache(pathname)) ?? response;
};
