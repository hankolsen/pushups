/**
 * Recovery from a JS chunk that failed to load, such as Safari's "Importing a module
 * script failed." on a dropped mobile connection right after a deploy. A new release's
 * content-hashed chunks can't be in an older version's cache, so the service worker has
 * no fallback and the import rejects. Reloading once fetches a consistent set of files.
 *
 * A chunk removed by a deploy isn't a 404 either: Cloudflare's single-page-application
 * fallback serves `index.html` in its place, which the browser rejects as a module script
 * with the wrong (`text/html`) MIME type.
 */

/** Set while a reload for a failed chunk is pending, so a persistent failure doesn't loop. */
export const CHUNK_RELOAD_KEY = 'pushups:chunk-reload';

// Safari, Chrome and Firefox wordings for a failed dynamic import, the WebKit and Chrome
// WebKit, Chrome and Firefox wordings for a chunk served as HTML (the SPA fallback), plus
// Vite's CSS preload.
const CHUNK_LOAD_PATTERNS = [
  /Importing a module script failed/i,
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /is not a valid JavaScript MIME type/i,
  /Expected a JavaScript(-or-Wasm)? module script/i,
  /blocked because of a disallowed MIME type/i,
  /Unable to preload CSS/i,
];

export const isChunkLoadError = (error: unknown) =>
  error instanceof Error && CHUNK_LOAD_PATTERNS.some((pattern) => pattern.test(error.message));

export interface ChunkReloadDeps {
  readonly storage: Pick<Storage, 'getItem' | 'setItem'>;
  readonly isOnline: () => boolean;
  /** Runs the callback once the device is back online. */
  readonly onOnline: (callback: () => void) => void;
  readonly reload: () => void;
}

/**
 * `sessionStorage` throws on access in some browsers (e.g. with cookies blocked). A throw
 * reads as "already reloaded", so a reload never loops.
 */
export const safeSessionStorage = {
  getItem: (key: string) => {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return '1';
    }
  },
  setItem: (key: string, value: string) => {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Nothing to do: the next read answers "already reloaded".
    }
  },
  removeItem: (key: string) => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Nothing to clear.
    }
  },
};

export const browserReloadDeps: ChunkReloadDeps = {
  storage: safeSessionStorage,
  isOnline: () => navigator.onLine,
  onOnline: (callback) => addEventListener('online', callback, { once: true }),
  reload: () => location.reload(),
};

/**
 * Schedules a single reload: now when online, otherwise when back online. Returns
 * whether it did; false when a reload was already tried this session, so a persistent
 * failure is left to surface and be reported.
 */
export const scheduleReloadOnce = (deps: ChunkReloadDeps): boolean => {
  if (deps.storage.getItem(CHUNK_RELOAD_KEY)) return false;
  const reload = () => {
    deps.storage.setItem(CHUNK_RELOAD_KEY, '1');
    deps.reload();
  };
  if (deps.isOnline()) reload();
  else deps.onOnline(reload);
  return true;
};

/** Reloads once for a failed chunk load. False for other errors or a reload already tried. */
export const scheduleChunkReload = (error: unknown, deps: ChunkReloadDeps): boolean =>
  isChunkLoadError(error) && scheduleReloadOnce(deps);
