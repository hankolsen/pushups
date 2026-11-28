<script lang="ts">
  import type { Prognosis } from '#lib/domain/prognosis.js';
  import { formatDate, formatDecimal, formatNumber } from '#lib/format.js';

  let { prognosis, goal }: { prognosis: Prognosis; goal: number } = $props();
</script>

<div class="prognosis">
  {#if prognosis.kind === 'upcoming'}
    <p class="headline">The year hasn't started yet.</p>
  {:else if prognosis.kind === 'complete'}
    <p class="headline">You did it: {formatNumber(prognosis.total)} pushups.</p>
    {#if prognosis.completedOn}
      <p class="detail">
        Goal of {formatNumber(goal)} reached on {formatDate(prognosis.completedOn)}.
      </p>
    {/if}
  {:else if prognosis.kind === 'missed'}
    <p class="headline">The year ended at {formatNumber(prognosis.total)} pushups.</p>
    <p class="detail">{formatNumber(prognosis.shortfall)} short of the goal.</p>
  {:else if prognosis.kind === 'no-data'}
    <p class="headline">Log a session to see your forecast.</p>
    <p class="detail">You'll need about {formatNumber(prognosis.dailyTarget)} a day.</p>
  {:else if prognosis.kind === 'on-pace'}
    <p class="headline good">On pace for {formatNumber(prognosis.finalTotal)} by year end.</p>
    <p class="detail">
      {#if prognosis.completionDate}
        At {formatDecimal(prognosis.pace)} a day you'd reach {formatNumber(goal)} around
        {formatDate(prognosis.completionDate)}.
      {:else}
        At {formatDecimal(prognosis.pace)} a day, that's {formatNumber(prognosis.surplus)} over the goal.
      {/if}
    </p>
  {:else}
    <p class="headline warn">On pace for {formatNumber(prognosis.finalTotal)} by year end.</p>
    <p class="detail">
      That's {formatNumber(prognosis.shortfall)} short of the goal. You're averaging
      {formatDecimal(prognosis.pace)} a day; aim for {formatNumber(prognosis.requiredPace)} a day to make
      it.
    </p>
  {/if}
</div>

<style>
  .prognosis {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .headline {
    font-size: var(--t-h2);
    font-weight: 800;
    line-height: 1.2;
    letter-spacing: -0.01em;
  }

  .detail {
    color: var(--muted);
    font-size: var(--t-body);
  }

  .good {
    color: var(--good);
  }

  .warn {
    color: var(--warn);
  }
</style>
