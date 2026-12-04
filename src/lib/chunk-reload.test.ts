import { describe, expect, it, vi } from 'vitest';
import { CHUNK_RELOAD_KEY, isChunkLoadError, scheduleChunkReload } from './chunk-reload';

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
