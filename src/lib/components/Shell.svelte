<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { App, AppEvolu } from '#lib/evolu.js';
  import { GroupsStore, setGroups } from '#lib/groups.svelte.js';
  import { PushupStore, setStore } from '#lib/store.svelte.js';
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

  // Evolu doesn't log a failed query, so make it visible.
  $effect(() => {
    Promise.all([store.loaded, groups.loaded]).catch((error: unknown) => {
      console.error("The account's data failed to load:", error);
    });
  });
</script>

<SyncStatus evolu={store.evolu} />

<div class="page">
  {#await Promise.all([store.loaded, groups.loaded])}
    <p class="status">Loading…</p>
  {:then}
    {@render props.children()}
  {:catch}
    <p class="status" role="alert">
      Your data couldn't load. See the console for details, or restore from the Settings tab on
      another device.
    </p>
  {/await}
</div>

<TabBar />

<style>
  .page {
    max-width: 40rem;
    margin: 0 auto;
    padding: calc(1rem + env(safe-area-inset-top)) 1rem
      calc(var(--tabbar-height) + env(safe-area-inset-bottom) + 1.5rem);
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .status {
    padding: 3rem 0;
    text-align: center;
    color: var(--muted);
  }
</style>
