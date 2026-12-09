import { describe, expect, it, vi } from 'vitest';
import {
  CHUNK_RELOAD_KEY,
  isChunkLoadError,
  safeSessionStorage,
  scheduleChunkReload,
  scheduleReloadOnce,
} from './chunk-reload';

const makeDeps = ({ online = true, stored = null as string | null } = {}) => {
  const values = new Map<string, string>();
  if (stored) values.set(CHUNK_RELOAD_KEY, stored);
  let onlineCallback: (() => void) | undefined;
  return {
    values,
    goOnline: () => onlineCallback?.(),
    deps: {
      storage: {
        getItem: vi.fn((key: string) => values.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => void values.set(key, value)),
      },
      isOnline: () => online,
      onOnline: vi.fn((callback: () => void) => {
        onlineCallback = callback;
      }),
      reload: vi.fn(),
    },
  };
};

describe('isChunkLoadError', () => {
  it('recognizes failed dynamic imports in Safari, Chrome and Firefox', () => {
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(
      isChunkLoadError(
        new TypeError('Failed to fetch dynamically imported module: https://pushups.win/a.js'),
      ),
    ).toBe(true);
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true);
  });

  it('recognizes a removed chunk served as HTML by the SPA fallback', () => {
    expect(
      isChunkLoadError(
        new TypeError(
          "'text/html' is not a valid JavaScript MIME type for module script 'https://pushups.win/_app/immutable/nodes/1.CH4Uql6e.js'.",
        ),
      ),
    ).toBe(true);
    expect(
      isChunkLoadError(
        new TypeError(
          'Failed to load module script: Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of "text/html".',
        ),
      ),
    ).toBe(true);
    expect(
      isChunkLoadError(
        new TypeError(
          'Loading module from "https://pushups.win/_app/immutable/nodes/1.CH4Uql6e.js" was blocked because of a disallowed MIME type ("text/html").',
        ),
      ),
    ).toBe(true);
  });

  it('reloads once for a chunk served as HTML', () => {
    const { deps } = makeDeps();
    const error = new TypeError(
      "'text/html' is not a valid JavaScript MIME type for module script 'https://pushups.win/_app/immutable/nodes/1.CH4Uql6e.js'.",
    );
    expect(scheduleChunkReload(error, deps)).toBe(true);
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it('ignores other errors', () => {
    expect(isChunkLoadError(new TypeError('Load failed'))).toBe(false);
    expect(isChunkLoadError('Importing a module script failed.')).toBe(false);
  });
});

describe('scheduleChunkReload', () => {
  const error = new TypeError('Importing a module script failed.');

  it('reloads once when online', () => {
    const { deps, values } = makeDeps();
    expect(scheduleChunkReload(error, deps)).toBe(true);
    expect(deps.reload).toHaveBeenCalledTimes(1);
    expect(values.get(CHUNK_RELOAD_KEY)).toBe('1');
  });

  it('waits until back online before reloading', () => {
    const { deps, goOnline } = makeDeps({ online: false });
    expect(scheduleChunkReload(error, deps)).toBe(true);
    expect(deps.reload).not.toHaveBeenCalled();
    goOnline();
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload again after a reload this session', () => {
    const { deps } = makeDeps({ stored: '1' });
    expect(scheduleChunkReload(error, deps)).toBe(false);
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('ignores errors that are not chunk loads', () => {
    const { deps } = makeDeps();
    expect(scheduleChunkReload(new Error('boom'), deps)).toBe(false);
    expect(deps.reload).not.toHaveBeenCalled();
  });
});

describe('scheduleReloadOnce', () => {
  it('reloads once, then refuses', () => {
    const { deps } = makeDeps();
    expect(scheduleReloadOnce(deps)).toBe(true);
    expect(scheduleReloadOnce(deps)).toBe(false);
    expect(deps.reload).toHaveBeenCalledTimes(1);
  });
});

describe('safeSessionStorage', () => {
  it('reads as "already reloaded" when storage throws', () => {
    const blocked = new Error('SecurityError');
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw blocked;
      },
      setItem: () => {
        throw blocked;
      },
      removeItem: () => {
        throw blocked;
      },
    });
    expect(safeSessionStorage.getItem(CHUNK_RELOAD_KEY)).toBe('1');
    expect(() => safeSessionStorage.setItem(CHUNK_RELOAD_KEY, '1')).not.toThrow();
    expect(() => safeSessionStorage.removeItem(CHUNK_RELOAD_KEY)).not.toThrow();
    vi.unstubAllGlobals();
  });
});
