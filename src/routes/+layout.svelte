<script lang="ts">
  import '../app.css';
  import { storeState } from '@evolu/svelte';
  import type { LayoutProps } from './$types';
  import AppGate from '#lib/components/AppGate.svelte';
  import { appPromise, evoluError, evoluErrorToMessage } from '#lib/evolu.js';

  let { children }: LayoutProps = $props();

  const error = storeState(evoluError);
</script>

<svelte:head>
  <title>Pushups</title>
</svelte:head>

{#if error.current}
  <p class="evolu-error" role="alert">{evoluErrorToMessage(error.current)}</p>
{/if}

{#await appPromise}
  <p class="splash">Opening…</p>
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

<style>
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
