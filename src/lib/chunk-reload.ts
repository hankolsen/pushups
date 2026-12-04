/**
 * Recovery from a JS chunk that failed to load, such as Safari's "Importing a module
 * script failed." on a dropped mobile connection right after a deploy. A new release's
 * content-hashed chunks can't be in an older version's cache, so the service worker has
 * no fallback and the import rejects. Reloading once fetches a consistent set of files.
 */

/** Set while a reload for a failed chunk is pending, so a persistent failure doesn't loop. */
export const CHUNK_RELOAD_KEY = 'pushups:chunk-reload';

// Safari, Chrome and Firefox wordings for a failed dynamic import, plus Vite's CSS preload.
const CHUNK_LOAD_PATTERNS = [
  /Importing a module script failed/i,
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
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
 * Schedules a single reload for a failed chunk load: now when online, otherwise when back
 * online. Returns whether it did; false for other errors or when a reload was already
 * tried this session, so a persistent failure is left to surface and be reported.
 */
export const scheduleChunkReload = (error: unknown, deps: ChunkReloadDeps): boolean => {
  if (!isChunkLoadError(error)) return false;
  if (deps.storage.getItem(CHUNK_RELOAD_KEY)) return false;
  const reload = () => {
    deps.storage.setItem(CHUNK_RELOAD_KEY, '1');
    deps.reload();
  };
  if (deps.isOnline()) reload();
  else deps.onOnline(reload);
  return true;
};
