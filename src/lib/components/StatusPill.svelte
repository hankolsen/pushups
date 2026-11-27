<script lang="ts">
  import type { Stats } from '#lib/domain/stats.js';
  import { formatNumber } from '#lib/format.js';

  let { stats }: { stats: Stats } = $props();

  const view = $derived.by(() => {
    const delta = Math.round(Math.abs(stats.delta));
    switch (stats.status) {
      case 'complete':
        return { tone: 'good', text: 'Goal reached' };
      case 'missed':
        return { tone: 'bad', text: 'Goal missed' };
      case 'upcoming':
        return { tone: 'muted', text: 'Not started' };
      case 'ahead':
        return { tone: 'good', text: `${formatNumber(delta)} ahead of plan` };
      case 'on-track':
        return { tone: 'good', text: 'On track' };
      case 'behind':
        return { tone: 'bad', text: `${formatNumber(delta)} behind plan` };
    }
  });
</script>

<span class={['pill', view.tone]}>{view.text}</span>

<style>
  .pill {
    display: inline-block;
    padding: 0.2rem 0.65rem;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 700;
    background: var(--surface-2);
    color: var(--muted);
  }

  .good {
    background: color-mix(in srgb, var(--good) 16%, transparent);
    color: var(--good);
  }

  .bad {
    background: color-mix(in srgb, var(--bad) 16%, transparent);
    color: var(--bad);
  }
</style>
