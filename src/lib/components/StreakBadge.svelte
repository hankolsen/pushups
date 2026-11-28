<script lang="ts">
  import { streakMilestone } from '#lib/domain/milestones.js';
  import Icon from './Icon.svelte';

  let { days }: { days: number } = $props();

  const RADIUS = 8;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  const milestone = $derived(streakMilestone(days));
</script>

<span class="streak">
  <Icon name={milestone.hit ? 'check' : 'flame'} size={18} />
  {days}-day streak
  <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
    <circle class="track" cx="11" cy="11" r={RADIUS} />
    <circle
      class="arc"
      cx="11"
      cy="11"
      r={RADIUS}
      stroke-dasharray={CIRCUMFERENCE}
      stroke-dashoffset={CIRCUMFERENCE * (1 - milestone.fraction)}
      transform="rotate(-90 11 11)"
    />
  </svg>
  <span class="sr-only">
    {#if milestone.hit}
      {milestone.target}-day milestone reached
    {:else if days < milestone.target}
      {milestone.target - days} to the {milestone.target}-day milestone
    {/if}
  </span>
</span>

<style>
  .streak {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 var(--s3);
    border: 1.5px solid var(--acc);
    border-radius: var(--r-pill);
    background: var(--soft);
    color: var(--acc-text);
    font-size: var(--t-small);
    font-weight: 700;
    white-space: nowrap;
  }

  circle {
    fill: none;
    stroke-width: 3;
  }

  .track {
    stroke: color-mix(in srgb, var(--acc) 25%, transparent);
  }

  .arc {
    stroke: var(--acc);
    stroke-linecap: round;
    transition: stroke-dashoffset var(--dur-ring) var(--ease);
  }
</style>
