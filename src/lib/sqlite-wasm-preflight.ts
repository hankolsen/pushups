/**
 * Makes sure the SQLite wasm Evolu needs can be loaded before Evolu starts.
 *
 * Evolu's DbWorker fetches the wasm exactly once and keeps a failed load (such as
 * Safari's `TypeError: Load failed` on a dropped connection) until the page reloads.
 * That fetch only comes from the service worker's cache when the page is already
 * controlled, which isn't the case on a first visit or before a new worker takes over.
 * So, before Evolu starts: register the service worker and wait (briefly) for it to
 * control the page, then download the wasm with retries, which caches it.
 */

export interface SqliteWasmPreflightDeps {
  /** The SQLite wasm URL, the same file the DbWorker fetches. */
  readonly wasmUrl: URL | string;
  readonly fetch: (url: URL | string, init?: { signal?: AbortSignal }) => Promise<Response>;
  /** Waits the given milliseconds. */
  readonly wait: (ms: number) => Promise<void>;
  /** Registers the service worker; resolves `undefined` when unsupported or failed. */
  readonly registerServiceWorker: () => Promise<unknown>;
  /** The page's service worker container, if supported. */
  readonly serviceWorker?:
    | Pick<ServiceWorkerContainer, 'controller' | 'addEventListener' | 'removeEventListener'>
    | undefined;
}

export interface SqliteWasmPreflightResult {
  /** Whether a download of the wasm succeeded. */
  readonly ok: boolean;
  /** How many downloads were tried. */
  readonly attempts: number;
  /** Whether a service worker controlled the page when the wasm was fetched. */
  readonly controlled: boolean;
  /** The last failure, such as `TypeError: Load failed` or an HTTP status. */
  readonly lastError?: string | undefined;
}

/** How long to wait for a newly registered service worker to take control. */
export const CONTROLLER_TIMEOUT_MS = 3000;
/** Downloads of the wasm to try before letting Evolu try on its own. */
export const WASM_ATTEMPTS = 4;
/** Gives up on one download, body included, so a stalled connection can't block the start. */
export const WASM_TIMEOUT_MS = 10_000;
/** The delay before the n-th retry is this times n. */
export const WASM_RETRY_DELAY_MS = 500;

const describeError = (error: unknown): string =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

const waitForController = async (deps: SqliteWasmPreflightDeps): Promise<boolean> => {
  const container = deps.serviceWorker;
  if (!container) return false;
  if (container.controller) return true;
  let onChange: (() => void) | undefined;
  const changed = new Promise<true>((resolve) => {
    onChange = () => resolve(true);
    container.addEventListener('controllerchange', onChange);
  });
  try {
    await Promise.race([changed, deps.wait(CONTROLLER_TIMEOUT_MS)]);
  } finally {
    if (onChange) container.removeEventListener('controllerchange', onChange);
  }
  return Boolean(container.controller);
};

/**
 * Prepares the SQLite wasm for Evolu's start. Never rejects: if the wasm still can't be
 * downloaded, Evolu starts anyway and its failure is reported as before, with this
 * result attached.
 */
export const prepareSqliteWasm = async (
  deps: SqliteWasmPreflightDeps,
): Promise<SqliteWasmPreflightResult> => {
  let controlled = false;
  try {
    const registration = await deps.registerServiceWorker();
    controlled = registration
      ? await waitForController(deps)
      : Boolean(deps.serviceWorker?.controller);
  } catch {
    // Registration reports its own failures; the wasm download below doesn't need it.
  }
  let lastError: string | undefined;
  for (let attempt = 1; attempt <= WASM_ATTEMPTS; attempt++) {
    if (attempt > 1) await deps.wait(WASM_RETRY_DELAY_MS * (attempt - 1));
    try {
      const response = await deps.fetch(deps.wasmUrl, {
        signal: AbortSignal.timeout(WASM_TIMEOUT_MS),
      });
      // Drain the body so the service worker finishes caching the whole file.
      if (response.ok) {
        await response.arrayBuffer();
        return { ok: true, attempts: attempt, controlled };
      }
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = describeError(error);
    }
  }
  return { ok: false, attempts: WASM_ATTEMPTS, controlled, lastError };
};
