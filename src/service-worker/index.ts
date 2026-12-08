/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { self } from '$app/service-worker';
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import {
  fillFromOlderCaches,
  isImmutableWasm,
  isWasmAsset,
  precacheAssets,
  resolveAssetPath,
  respondWithAsset,
} from '../lib/asset-cache';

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
      // One failed download mustn't abort the install and leave the SQLite wasm uncached.
      const failed = await precacheAssets(cache, ASSETS);
      // Activating deletes older versions' caches, so copy what they have first.
      const missing = await fillFromOlderCaches(cache, failed, (pathname) =>
        caches.match(pathname),
      );
      const copied = failed.filter((pathname) => !missing.includes(pathname));
      if (copied.length > 0) console.warn('Assets copied from an older cache:', copied);
      if (missing.length > 0) console.warn('Assets not precached, caching on first use:', missing);
      const shell = await fetch(SHELL);
      if (shell.ok && !shell.redirected) await cache.put(SHELL, shell);
      // Without the SQLite wasm, taking over now would delete the only cached copies the
      // app can start from. Wait instead, until every tab of the old version is closed.
      if (missing.some(isWasmAsset)) {
        console.warn('SQLite wasm not cached, waiting to activate:', missing.filter(isWasmAsset));
        return;
      }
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

      // The DbWorker fetches its own copy of the SQLite wasm, the same file as a listed one.
      const pathname = resolveAssetPath(url.pathname, ASSETS);
      // A wasm the manifest doesn't list (and that maps to no listed one) is still
      // content-hashed, so cache it under its own path on first use.
      if (ASSETS.has(pathname) || isImmutableWasm(pathname)) {
        // Not cached (a failed download at install or an evicted entry): cache it now, so
        // the next start, such as of the SQLite wasm, doesn't depend on the network.
        return respondWithAsset(request, pathname, {
          cache,
          matchAnyCache: (pathname) => caches.match(pathname),
          fetch: (req) => fetch(req),
          waitUntil: (promise) => event.waitUntil(promise),
        });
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
