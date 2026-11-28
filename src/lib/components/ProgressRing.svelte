<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    value,
    max,
    size = 240,
    stroke = 20,
    done = false,
    label,
    children,
  }: {
    value: number;
    max: number;
    size?: number;
    stroke?: number;
    done?: boolean;
    /** Spoken in place of the ring's contents. */
    label?: string;
    children?: Snippet;
  } = $props();

  const radius = $derived((size - stroke) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const fraction = $derived(max > 0 ? Math.min(1, value / max) : value > 0 ? 1 : 0);
</script>

<div
  class="ring"
  role="img"
  aria-label={label ?? `${value} of ${max}${done ? ', target hit' : ''}`}
  style:width="{size}px"
  style:height="{size}px"
>
  <svg width={size} height={size} viewBox="0 0 {size} {size}" aria-hidden="true">
    <circle
      class={['track', { empty: value === 0 }]}
      cx={size / 2}
      cy={size / 2}
      r={radius}
      stroke-width={stroke}
    />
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
    {#if done}
      <g transform="translate({size * 0.85} {size * 0.15}) scale({size / 240})">
        <circle class="badge" r="20" />
        <path class="tick" d="M-9 0l6 6 12-13" />
      </g>
    {/if}
  </svg>
  <div class="center">{@render children?.()}</div>
</div>

<style>
  .ring {
    position: relative;
    margin-inline: auto;
  }

  svg {
    display: block;
  }

  circle {
    fill: none;
  }

  .track {
    stroke: var(--line);
  }

  .track.empty {
    stroke-dasharray: 6 8;
  }

  .bar {
    stroke: var(--acc);
    stroke-linecap: round;
    transition:
      stroke-dashoffset var(--dur-ring) var(--ease),
      stroke var(--dur);
  }

  .bar.done {
    stroke: var(--good);
  }

  .badge {
    fill: var(--good);
    stroke: none;
  }

  .tick {
    fill: none;
    stroke: var(--bg);
    stroke-width: 4;
    stroke-linecap: round;
    stroke-linejoin: round;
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
