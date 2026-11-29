<script lang="ts">
  import { captureException } from '@sentry/svelte';
  import { untrack, type Snippet } from 'svelte';
  import { celebration } from '#lib/celebration.svelte.js';
  import type { App, AppEvolu } from '#lib/evolu.js';
  import { GroupsStore, setGroups } from '#lib/groups.svelte.js';
  import { onboarding } from '#lib/onboarding.svelte.js';
  import { PushupStore, setStore } from '#lib/store.svelte.js';
  import GoalReached from './GoalReached.svelte';
  import Onboarding from './Onboarding.svelte';
  import SyncStatus from './SyncStatus.svelte';
  import TabBar from './TabBar.svelte';

  const props: { app: App; evolu: AppEvolu; children: Snippet } = $props();

  // The parent remounts this component for another account, so these are read once.
  const store = new PushupStore(
    untrack(() => props.app),
    untrack(() => props.evolu),
  );
  setStore(store);
  const groups = new GroupsStore(
    untrack(() => props.evolu),
    store,
  );
  setGroups(groups);

  // The first time the goal is reached on this device, celebrate. The intro goes first.
  $effect(() => {
    if (store.stats.status !== 'complete' || onboarding.open) return;
    const key = `${store.evolu.appOwner.id}:${store.period.start}:${store.settings.goal}`;
    if (celebration.firstTime(key)) celebration.show(true);
  });

  // Evolu doesn't log a failed query, so make it visible.
  $effect(() => {
    Promise.all([store.loaded, groups.loaded]).catch((error: unknown) => {
      console.error("The account's data failed to load:", error);
      captureException(error);
    });
  });
</script>

<main class="page">
  <SyncStatus evolu={store.evolu} />
  {#await Promise.all([store.loaded, groups.loaded])}
    <p class="status">Loading…</p>
  {:then}
    {@render props.children()}
    <Onboarding />
    <GoalReached />
  {:catch}
    <p class="status" role="alert">
      Your data couldn't load. See the console for details, or restore from the Settings tab on
      another device.
    </p>
  {/await}
</main>

<TabBar />

<style>
  .page {
    min-height: 100dvh;
    max-width: var(--content-w);
    margin: 0 auto;
    padding: calc(var(--s4) + env(safe-area-inset-top)) max(var(--s4), env(safe-area-inset-right))
      calc(var(--tabbar) + env(safe-area-inset-bottom) + var(--s6))
      max(var(--s4), env(safe-area-inset-left));
    display: flex;
    flex-direction: column;
    gap: var(--s4);
  }

  .status {
    padding: var(--s8) 0;
    text-align: center;
    color: var(--mut);
  }
</style>
