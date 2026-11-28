<script lang="ts">
  import type { Stats } from '#lib/domain/stats.js';
  import { formatNumber } from '#lib/format.js';
  import Icon from './Icon.svelte';

  let { stats }: { stats: Stats } = $props();

  const view = $derived.by(() => {
    const delta = Math.round(Math.abs(stats.delta));
    switch (stats.status) {
      case 'complete':
        return { tone: 'good', icon: 'flag', text: 'Goal reached' } as const;
      case 'missed':
        return { tone: 'bad', icon: 'x', text: 'Goal missed' } as const;
      case 'upcoming':
        return { tone: 'muted', icon: 'today', text: 'Not started' } as const;
      case 'ahead':
        return {
          tone: 'good',
          icon: 'arrow-up',
          text: `${formatNumber(delta)} ahead of plan`,
        } as const;
      case 'on-track':
        return { tone: 'good', icon: 'check', text: 'On track' } as const;
      case 'behind':
        return {
          tone: 'warn',
          icon: 'arrow-down',
          text: `${formatNumber(delta)} behind plan`,
        } as const;
    }
  });
</script>

<span class={['pill', view.tone]}>
  <Icon name={view.icon} size={16} />
  {view.text}
</span>

<style>
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 var(--s3);
    border: 1.5px solid currentColor;
    border-radius: var(--r-pill);
    font-size: var(--t-small);
    font-weight: 700;
    white-space: nowrap;
  }

  .muted {
    color: var(--mut);
  }

  .good {
    color: var(--good);
  }

  .warn {
    color: var(--warn);
  }

  .bad {
    color: var(--bad);
  }
</style>
