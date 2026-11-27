<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    value,
    max,
    size = 200,
    stroke = 16,
    done = false,
    children,
  }: {
    value: number;
    max: number;
    size?: number;
    stroke?: number;
    done?: boolean;
    children?: Snippet;
  } = $props();

  const radius = $derived((size - stroke) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const fraction = $derived(max > 0 ? Math.min(1, value / max) : value > 0 ? 1 : 0);
</script>

<div class="ring" style:width="{size}px" style:height="{size}px">
  <svg width={size} height={size} viewBox="0 0 {size} {size}" aria-hidden="true">
    <circle class="track" cx={size / 2} cy={size / 2} r={radius} stroke-width={stroke} />
    <circle
      class={['bar', { done }]}
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke-width={stroke}
      stroke-dasharray={circumference}
      stroke-dashoffset={circumference * (1 - fraction)}
      transform="rotate(-90 {size / 2} {size / 2})"
    />
  </svg>
  <div class="center">{@render children?.()}</div>
</div>

<style>
  .ring {
    position: relative;
  }

  svg {
    display: block;
  }

  circle {
    fill: none;
  }

  .track {
    stroke: var(--surface-2);
  }

  .bar {
    stroke: var(--accent);
    stroke-linecap: round;
    transition:
      stroke-dashoffset 0.5s cubic-bezier(0.2, 0.8, 0.2, 1),
      stroke 0.3s;
  }

  .bar.done {
    stroke: var(--good);
  }

  .center {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }
</style>
