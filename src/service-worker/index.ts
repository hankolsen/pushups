/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { self } from '$app/service-worker';
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';

const CACHE = `pushups-${version}`;

// Manifest paths are relative to where the app is served from.
const toPathname = (path: string) => new URL(path, self.registration.scope).pathname;

// Every page of this SPA is the same HTML shell, and the root URL returns it on any host.
const SHELL = toPathname('./');

// The built JS, CSS and wasm, plus everything in `static`. All of it can be served
// from the cache without asking the network.
// `_headers` configures Cloudflare and isn't served, so caching it would fail the install.
const ASSETS = new Set(
  [...immutable, ...assets]
    .map((asset) => toPathname(asset.path))
    .filter((pathname) => !pathname.endsWith('/_headers')),
);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll([...ASSETS]);
      const shell = await fetch(SHELL);
      if (shell.ok && !shell.redirected) await cache.put(SHELL, shell);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);

      if (ASSETS.has(url.pathname)) {
        const cached = await cache.match(url.pathname);
        if (cached) return cached;
        // Not cached (a failed install or an evicted entry): cache it now, so the next
        // start, such as of the SQLite wasm, doesn't depend on the network.
        try {
          const response = await fetch(request);
          if (response.ok) {
            event.waitUntil(cache.put(url.pathname, response.clone()).catch(() => {}));
          }
          return response;
        } catch (error) {
          // Offline: an older version's cache may still have it.
          const older = await caches.match(url.pathname);
          if (older) return older;
          throw error;
        }
      }

      try {
        return await fetch(request);
      } catch (error) {
        // Offline: any page of the app is the shell.
        if (request.mode === 'navigate') {
          const shell = await cache.match(SHELL);
          if (shell) return shell;
        }
        const cached = await cache.match(request);
        if (cached) return cached;
        throw error;
      }
    })(),
  );
});
