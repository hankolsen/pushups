<script lang="ts">
  import { ownerSyncStatusState } from '@evolu/svelte';
  import { untrack } from 'svelte';
  import { online } from 'svelte/reactivity/window';
  import { syncState, type AppEvolu } from '#lib/evolu.js';
  import Icon from './Icon.svelte';

  const props: { evolu: AppEvolu } = $props();
  const evolu = untrack(() => props.evolu);

  const sync = ownerSyncStatusState(evolu, syncState);

  // Quiet unless changes can't leave this device. The browser knows it is offline at once,
  // while the sync connection can take a while to notice.
  const banner = $derived.by(() => {
    const { status } = sync;
    if (online.current === false || status.type === 'Disconnected') {
      return {
        tone: 'warn',
        icon: 'offline',
        lead: "You're offline.",
        text: 'Pushups are saved on this device and will sync later.',
        retry: false,
      } as const;
    }
    if (status.type === 'Error') {
      return {
        tone: 'bad',
        icon: 'warning',
        lead: "Couldn't sync.",
        text:
          status.error.type === 'ProtocolQuotaError'
            ? 'The sync server is full, so sync is paused. Nothing is lost; your data is still on this device.'
            : `Nothing is lost; your data is still on this device. (${status.error.type})`,
        retry: true,
      } as const;
    }
    return null;
  });
</script>

<!-- The wrapper stays so the live region exists before a banner appears; it adds no box of its own. -->
<div role="status" class="live">
  {#if banner}
    <div class={['banner', banner.tone]}>
      <Icon name={banner.icon} size={24} />
      <p><strong>{banner.lead}</strong> {banner.text}</p>
      {#if banner.retry}
        <button class="btn" type="button" onclick={() => evolu.requestSync(evolu.appOwner.id)}>
          Retry
        </button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .live {
    display: contents;
  }

  .banner {
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s3) var(--s4);
    border: 2px solid currentColor;
    border-radius: var(--r-card);
    background: var(--card);
  }

  .banner.warn {
    color: var(--warn);
  }

  .banner.bad {
    color: var(--bad);
  }

  .banner p {
    flex: 1;
    color: var(--ink);
  }
</style>
