<script lang="ts">
  import { ownerSyncStatusState } from '@evolu/svelte';
  import { untrack } from 'svelte';
  import { syncState, type AppEvolu } from '#lib/evolu.js';

  const props: { evolu: AppEvolu } = $props();
  const evolu = untrack(() => props.evolu);

  const sync = ownerSyncStatusState(evolu, syncState);

  // Quiet unless changes can't leave this device.
  const message = $derived.by(() => {
    const { status } = sync;
    if (status.type === 'Disconnected') {
      return "Offline. Your pushups are saved here and will sync when you're back online.";
    }
    if (status.type === 'Error') {
      return status.error.type === 'ProtocolQuotaError'
        ? 'Sync is paused because the sync server is full.'
        : `Sync error: ${status.error.type}.`;
    }
    return null;
  });
</script>

<div role="status">
  {#if message}
    <p class="sync-note">{message}</p>
  {/if}
</div>

<style>
  .sync-note {
    margin: 0;
    padding: 0.5rem 1rem;
    font-size: 0.8rem;
    text-align: center;
    color: var(--warn);
    background: color-mix(in srgb, var(--warn) 12%, var(--surface));
  }
</style>
