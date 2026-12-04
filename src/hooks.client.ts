import type { HandleClientError } from '@sveltejs/kit/hooks';
import * as Sentry from '@sentry/svelte';
import { version } from '$app/env';
import { SENTRY_DSN } from '$app/env/public';
import { scheduleChunkReload, type ChunkReloadDeps } from '#lib/chunk-reload.js';

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    release: version,
    dataCollection: { userInfo: false },
    enhanceFetchErrorMessages: 'report-only',
    // Group invite keys sit in the URL fragment, so no URL may leave the device with its `#`.
    // Breadcrumbs (navigation, clicks, console) are dropped: they carry URLs and on-screen text.
    beforeBreadcrumb: () => null,
    beforeSend(event) {
      if (event.request?.url) event.request.url = event.request.url.split('#')[0];
      return event;
    },
  });
}

export const handleError: HandleClientError = ({ error }) => {
  Sentry.captureException(error);
};

// A JS chunk that fails to load (e.g. a dropped connection right after a deploy) leaves the
// app half-started. Reload once to recover; a repeat failure surfaces and is reported as before.
const chunkReloadDeps: ChunkReloadDeps = {
  storage: sessionStorage,
  isOnline: () => navigator.onLine,
  onOnline: (callback) => addEventListener('online', callback, { once: true }),
  reload: () => location.reload(),
};

// Vite's preload helper: calling preventDefault stops it rethrowing, so report it here instead.
addEventListener('vite:preloadError', (event) => {
  const error = (event as Event & { payload?: unknown }).payload;
  if (!scheduleChunkReload(error, chunkReloadDeps)) return;
  event.preventDefault();
  Sentry.captureException(error, {
    level: 'warning',
    tags: { chunk_load: 'reloading' },
    extra: { online: navigator.onLine },
  });
});

// Other failed imports, such as SvelteKit's bootstrap. Sentry's global handler, registered
// first, has already reported the rejection, so only recover here.
addEventListener('unhandledrejection', (event) => {
  scheduleChunkReload(event.reason, chunkReloadDeps);
});
