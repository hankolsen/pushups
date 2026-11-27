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

  const W = 640;
  const H = 170;
  const margin = { top: 10, right: 8, bottom: 22, left: 40 };
  const innerW = W - margin.left - margin.right;
  const innerH = H - margin.top - margin.bottom;

  const recent = $derived.by(() => {
    const end = days.findIndex((day) => day.date === today);
    const stop = end === -1 ? days.length : end + 1;
    return days.slice(Math.max(0, stop - length), stop);
  });

  const axis = $derived(niceAxis(Math.max(planned * 1.2, ...recent.map((day) => day.count)), 3));
  const y = (value: number) => margin.top + innerH - (value / axis.max) * innerH;
  const slot = $derived(innerW / Math.max(1, recent.length));
  const barW = $derived(Math.max(2, slot - 3));
</script>

<svg
  viewBox="0 0 {W} {H}"
  role="img"
  aria-label="Pushups per day over the last {recent.length} days"
>
  {#each axis.ticks as tick (tick)}
    <line class="grid" x1={margin.left} x2={W - margin.right} y1={y(tick)} y2={y(tick)} />
    <text class="axis" x={margin.left - 6} y={y(tick) + 4} text-anchor="end">{tick}</text>
  {/each}

  {#each recent as day, i (day.date)}
    {@const bx = margin.left + i * slot + (slot - barW) / 2}
    <rect
      class={['bar', { today: day.date === today, rest: day.rest && day.count === 0 }]}
      x={bx}
      y={y(day.count)}
      width={barW}
      height={Math.max(0, y(0) - y(day.count))}
      rx="2"
    >
      <title>{formatDate(day.date)}: {formatNumber(day.count)}</title>
    </rect>
    {#if i % 7 === recent.length % 7 || i === recent.length - 1}
      <text class="axis" x={bx + barW / 2} y={H - 6} text-anchor="middle">
        {formatDate(day.date, { day: 'numeric', month: 'numeric' })}
      </text>
    {/if}
  {/each}

  <line class="plan" x1={margin.left} x2={W - margin.right} y1={y(planned)} y2={y(planned)} />
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
  }

  .grid {
    stroke: var(--border);
  }

  .axis {
    fill: var(--muted);
    font-size: 10px;
  }

  .bar {
    fill: color-mix(in srgb, var(--accent) 55%, var(--surface-2));
  }

  .bar.today {
    fill: var(--accent);
  }

  .plan {
    stroke: var(--text);
    stroke-width: 1.5;
    stroke-dasharray: 5 4;
    opacity: 0.5;
  }
</style>
