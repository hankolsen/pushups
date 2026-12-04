<script lang="ts">
  import '../app.css';
  import { storeState } from '@evolu/svelte';
  import { captureException } from '@sentry/svelte';
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import { updated } from '$app/state';
  import type { LayoutProps } from './$types';
  import AppGate from '#lib/components/AppGate.svelte';
  import Splash from '#lib/components/Splash.svelte';
  import { CHUNK_RELOAD_KEY } from '#lib/chunk-reload.js';
  import { appPromise, evoluError, evoluErrorToMessage } from '#lib/evolu.js';
  import {
    isSqliteWasmLoadFailure,
    missingEvoluCapabilities,
    unknownErrorNames,
    unknownErrorToError,
  } from '#lib/evolu-errors.js';
  import { trackKeyboard } from '#lib/keyboard.js';
  import { pwa } from '#lib/pwa.svelte.js';
  import { registerServiceWorker } from '#lib/service-worker-registration.js';

  let { children }: LayoutProps = $props();

  const error = storeState(evoluError);

  const STARTUP_RELOAD_KEY = 'pushups:startup-reload';

  onMount(() => {
    void pwa.keepData();

    // Like SvelteKit's own registration, wait for the page to load so it doesn't compete with it.
    const register = () => void registerServiceWorker(`${resolve('/')}service-worker.js`);
    if (document.readyState === 'complete') register();
    else addEventListener('load', register, { once: true });

    const untrackKeyboard = trackKeyboard();

    // A failed load of the SQLite wasm is usually a dropped connection, and Evolu keeps
    // the failed load until the page reloads. Reload once, when back online.
    let reloadWhenOnline: (() => void) | undefined;
    appPromise.then(
      () => {
        sessionStorage.removeItem(STARTUP_RELOAD_KEY);
        // Started fine, so a later failed chunk load (e.g. after the next deploy) may reload again.
        sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      },
      (startupError: unknown) => {
        if (!isSqliteWasmLoadFailure(startupError)) return;
        if (sessionStorage.getItem(STARTUP_RELOAD_KEY)) return;
        reloadWhenOnline = () => {
          sessionStorage.setItem(STARTUP_RELOAD_KEY, '1');
          location.reload();
        };
        if (navigator.onLine) reloadWhenOnline();
        else addEventListener('online', reloadWhenOnline, { once: true });
      },
    );

    return () => {
      removeEventListener('load', register);
      if (reloadWhenOnline) removeEventListener('online', reloadWhenOnline);
      untrackKeyboard();
    };
  });

  // Browsers such as some in-app WebViews lack what Evolu's local database needs.
  const missingCapabilities = missingEvoluCapabilities();

  // The other Evolu errors mean another tab or an old version, not a bug.
  // Evolu errors are plain objects, so report a real Error with the original attached.
  $effect(() => {
    const current = error.current;
    if (current?.type !== 'UnknownError') return;
    const names = unknownErrorNames(current);
    captureException(unknownErrorToError(current), {
      tags: {
        'evolu.error_type': current.type,
        'evolu.error_name': names.name,
        'evolu.inner_error_name': names.innerName,
        'evolu.missing_capabilities': missingCapabilities.join(',') || 'none',
        'evolu.startup_failure': isSqliteWasmLoadFailure(current) ? 'sqlite_wasm_load' : 'other',
      },
      extra: { evoluError: current, missingCapabilities, online: navigator.onLine },
    });
  });
</script>

<svelte:head>
  <title>Pushups</title>
</svelte:head>

{#if error.current}
  <p class="evolu-error" role="alert">
    {#if missingCapabilities.length > 0}
      This browser can't store your data. Open this page in Safari or another full browser.
    {:else}
      {evoluErrorToMessage(error.current)}
    {/if}
  </p>
{/if}

{#await appPromise}
  <Splash />
{:then app}
  <AppGate {app}>
    {@render children()}
  </AppGate>
{:catch startupError}
  <main class="splash">
    {#if isSqliteWasmLoadFailure(startupError)}
      <p>The app couldn't load. Check your connection, then reload.</p>
    {:else}
      <p>The app couldn't start. See the console for details.</p>
    {/if}
    <button class="btn primary" onclick={() => location.reload()}>Reload</button>
  </main>
{/await}

{#if updated.current}
  <div class="update" role="status">
    <span>New version available</span>
    <button onclick={() => location.reload()}>Reload</button>
  </div>
{/if}

<style>
  .update {
    position: fixed;
    inset: auto 0 calc(var(--tabbar) + env(safe-area-inset-bottom) + var(--s3)) 0;
    z-index: 30;
    width: calc(100% - 2 * var(--s4));
    max-width: calc(var(--content-w) - 2 * var(--s4));
    margin-inline: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s4);
    padding: var(--s3) var(--s3) var(--s3) var(--s5);
    border-radius: var(--r-pill);
    background: var(--ink);
    color: var(--bg);
    font-weight: 600;
  }

  .update button {
    min-height: var(--tap);
    padding: 0 var(--s4);
    border-radius: var(--r-pill);
    color: inherit;
    font-weight: 700;
    text-decoration: underline;
  }

  .update button:focus-visible {
    box-shadow:
      0 0 0 2px var(--ink),
      0 0 0 4px var(--bg);
  }

  .evolu-error {
    margin: 0;
    padding: 0.75rem 1rem;
    background: color-mix(in srgb, var(--bad) 18%, var(--card));
    color: var(--bad);
    font-size: 0.9rem;
  }

  .splash {
    min-height: 100dvh;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 1rem;
    color: var(--mut);
  }
</style>
