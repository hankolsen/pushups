<script lang="ts">
  import { niceAxis } from '#lib/domain/chart.js';
  import type { DayPoint } from '#lib/domain/stats.js';
  import { formatDate, formatNumber } from '#lib/format.js';

  let {
    days,
    planned,
    today,
    length = 30,
  }: { days: readonly DayPoint[]; planned: number; today: string; length?: number } = $props();

  const W = 360;
  const H = 190;
  const margin = { top: 14, right: 8, bottom: 26, left: 32 };
  const innerW = W - margin.left - margin.right;
  const innerH = H - margin.top - margin.bottom;

  const recent = $derived.by(() => {
    const end = days.findIndex((day) => day.date === today);
    const stop = end === -1 ? days.length : end + 1;
    return days.slice(Math.max(0, stop - length), stop);
  });

  // A day is a rest day, met the plan, or missed it. Rest days with pushups count like any other.
  const kind = (day: DayPoint) =>
    day.rest && day.count === 0 ? 'rest' : day.count >= planned ? 'met' : 'missed';

  const axis = $derived(niceAxis(Math.max(planned * 1.2, ...recent.map((day) => day.count)), 3));
  const y = (value: number) => margin.top + innerH - (value / axis.max) * innerH;
  const slot = $derived(innerW / Math.max(1, recent.length));
  const barW = $derived(Math.max(2, slot - 3));

  const tally = $derived.by(() => {
    const counts = { met: 0, missed: 0, rest: 0 };
    for (const day of recent) counts[kind(day)]++;
    return counts;
  });
  const summary = $derived(
    `Pushups per day over the last ${recent.length} days. Plan of ${formatNumber(planned)} met on ${tally.met} days, missed on ${tally.missed}, rest on ${tally.rest}.`,
  );
</script>

<figure>
  <svg viewBox="0 0 {W} {H}" role="img" aria-label={summary}>
    {#each axis.ticks as tick (tick)}
      <line class="grid" x1={margin.left} x2={W - margin.right} y1={y(tick)} y2={y(tick)} />
      <text class="axis" x={margin.left - 6} y={y(tick) + 4} text-anchor="end">{tick}</text>
    {/each}

    {#each recent as day, i (day.date)}
      {@const bx = margin.left + i * slot + (slot - barW) / 2}
      {@const dayKind = kind(day)}
      {#if dayKind === 'rest'}
        <circle class="rest" cx={bx + barW / 2} cy={y(0) - 4} r="2.5">
          <title>{formatDate(day.date)}: rest day</title>
        </circle>
      {:else}
        <rect
          class={['bar', dayKind]}
          x={bx}
          y={day.count === 0 ? y(0) - 3 : y(day.count)}
          width={barW}
          height={day.count === 0 ? 3 : Math.max(0, y(0) - y(day.count))}
          rx="2"
        >
          <title>{formatDate(day.date)}: {formatNumber(day.count)}</title>
        </rect>
      {/if}
      {#if i % 7 === recent.length % 7 || i === recent.length - 1}
        <text class="axis" x={bx + barW / 2} y={H - 8} text-anchor="middle">
          {formatDate(day.date, { day: 'numeric', month: 'numeric' })}
        </text>
      {/if}
    {/each}

    <line class="plan" x1={margin.left} x2={W - margin.right} y1={y(planned)} y2={y(planned)} />
    <text class="plan-label" x={W - margin.right} y={y(planned) - 6} text-anchor="end">
      Plan {formatNumber(planned)}
    </text>
  </svg>
  <figcaption>Filled: plan met · Outlined: missed · Dot: rest day</figcaption>
</figure>

<style>
  figure {
    margin: 0;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
  }

  .grid {
    stroke: var(--line);
  }

  .axis {
    fill: var(--mut);
    font-size: 12px;
  }

  .bar.met {
    fill: var(--acc);
  }

  .bar.missed {
    fill: var(--soft);
    stroke: var(--acc);
    stroke-width: 1.5;
  }

  .rest {
    fill: var(--mut);
  }

  .plan {
    stroke: var(--ink);
    stroke-width: 1.5;
    stroke-dasharray: 5 4;
    opacity: 0.7;
  }

  .plan-label {
    fill: var(--ink);
    font-size: 12px;
    font-weight: 700;
    /* A card-coloured halo keeps the label readable over bars. */
    stroke: var(--card);
    stroke-width: 3px;
    paint-order: stroke;
  }

  figcaption {
    margin-top: var(--s2);
    font-size: var(--t-small);
    color: var(--mut);
  }
</style>
