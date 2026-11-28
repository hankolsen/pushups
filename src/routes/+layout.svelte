<script lang="ts">
  import '../app.css';
  import { storeState } from '@evolu/svelte';
  import { onMount } from 'svelte';
  import { updated } from '$app/state';
  import type { LayoutProps } from './$types';
  import AppGate from '#lib/components/AppGate.svelte';
  import Splash from '#lib/components/Splash.svelte';
  import { appPromise, evoluError, evoluErrorToMessage } from '#lib/evolu.js';
  import { pwa } from '#lib/pwa.svelte.js';

  let { children }: LayoutProps = $props();

  const error = storeState(evoluError);

  onMount(() => {
    void pwa.keepData();
  });
</script>

<svelte:head>
  <title>Pushups</title>
</svelte:head>

{#if error.current}
  <p class="evolu-error" role="alert">{evoluErrorToMessage(error.current)}</p>
{/if}

{#await appPromise}
  <Splash />
{:then app}
  <AppGate {app}>
    {@render children()}
  </AppGate>
{:catch}
  <div class="splash">
    <p>The app couldn't start. See the console for details.</p>
    <button class="btn primary" onclick={() => location.reload()}>Reload</button>
  </div>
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
    left: 50%;
    bottom: calc(var(--tabbar-height) + env(safe-area-inset-bottom) + 0.75rem);
    transform: translateX(-50%);
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.6rem 0.6rem 0.6rem 1rem;
    border-radius: 999px;
    background: var(--text);
    color: var(--bg);
    box-shadow: var(--shadow);
    font-weight: 600;
    white-space: nowrap;
  }

  .update button {
    padding: 0.35rem 0.9rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--accent-contrast);
    font-weight: 700;
  }

  .evolu-error {
    margin: 0;
    padding: 0.75rem 1rem;
    background: color-mix(in srgb, var(--bad) 18%, var(--surface));
    color: var(--bad);
    font-size: 0.9rem;
  }

  .splash {
    min-height: 100dvh;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 1rem;
    color: var(--muted);
  }
</style>
