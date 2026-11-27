<script lang="ts">
  import { diffDays, type DateString } from '#lib/domain/dates.js';
  import { niceAxis } from '#lib/domain/chart.js';
  import type { DayPoint } from '#lib/domain/stats.js';
  import { formatMonth, formatNumber, formatPeriod } from '#lib/format.js';

  let {
    days,
    projection,
    goal,
    today,
  }: {
    days: readonly DayPoint[];
    projection: readonly { date: DateString; value: number }[];
    goal: number;
    today: DateString;
  } = $props();

  const W = 640;
  const H = 300;
  const margin = { top: 14, right: 14, bottom: 28, left: 48 };
  const innerW = W - margin.left - margin.right;
  const innerH = H - margin.top - margin.bottom;

  const first = $derived(days[0].date);
  const span = $derived(Math.max(1, days.length - 1));
  const x = (date: DateString) => margin.left + (diffDays(first, date) / span) * innerW;

  const axis = $derived(
    niceAxis(Math.max(goal, days.at(-1)?.cumulative ?? 0, projection.at(-1)?.value ?? 0) * 1.04),
  );
  const y = (value: number) => margin.top + innerH - (value / axis.max) * innerH;

  const line = (points: readonly { date: DateString; value: number }[]) =>
    points
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`)
      .join(' ');

  const past = $derived(days.filter((day) => !day.future));
  const actualPoints = $derived(past.map((day) => ({ date: day.date, value: day.cumulative })));
  const actualPath = $derived(line(actualPoints));
  const areaPath = $derived(
    actualPoints.length > 0
      ? `${actualPath} L${x(actualPoints.at(-1)!.date).toFixed(1)},${y(0)} L${x(actualPoints[0].date).toFixed(1)},${y(0)} Z`
      : '',
  );
  const idealPath = $derived(line(days.map((day) => ({ date: day.date, value: day.ideal }))));
  const projectionPath = $derived(line(projection));

  const monthStarts = $derived(days.filter((day) => day.date.endsWith('-01')));
  const todayPoint = $derived(past.at(-1));
  const showToday = $derived(todayPoint !== undefined && todayPoint.date === today);
  const period = $derived(formatPeriod({ start: first, end: days.at(-1)!.date }));
  const summary = $derived(
    `Cumulative pushups in ${period}: ${formatNumber(todayPoint?.cumulative ?? 0)} so far, goal ${formatNumber(goal)}.`,
  );
</script>

<figure>
  <svg viewBox="0 0 {W} {H}" role="img" aria-label={summary}>
    {#each axis.ticks as tick (tick)}
      <line class="grid" x1={margin.left} x2={W - margin.right} y1={y(tick)} y2={y(tick)} />
      <text class="axis" x={margin.left - 8} y={y(tick) + 4} text-anchor="end">
        {tick >= 1000 ? `${tick / 1000}k` : tick}
      </text>
    {/each}

    {#each monthStarts as day (day.date)}
      <text
        class="axis"
        x={x(day.date)}
        y={H - 8}
        text-anchor={x(day.date) > W - margin.right - 24 ? 'end' : 'start'}
      >
        {formatMonth(day.date)}
      </text>
    {/each}

    <line class="goal" x1={margin.left} x2={W - margin.right} y1={y(goal)} y2={y(goal)} />
    <text class="goal-label" x={margin.left + 4} y={y(goal) - 6}>Goal {formatNumber(goal)}</text>

    <path class="ideal" d={idealPath} />
    <path class="area" d={areaPath} />
    <path class="projection" d={projectionPath} />
    <path class="actual" d={actualPath} />

    {#if showToday && todayPoint}
      <circle class="dot" cx={x(todayPoint.date)} cy={y(todayPoint.cumulative)} r="5" />
    {/if}
  </svg>
  <figcaption>
    <span class="key actual-key">Actual</span>
    <span class="key ideal-key">Plan</span>
    <span class="key projection-key">Forecast</span>
  </figcaption>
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
    stroke: var(--border);
    stroke-width: 1;
  }

  .axis {
    fill: var(--muted);
    font-size: 11px;
  }

  .goal {
    stroke: var(--good);
    stroke-width: 1.5;
    stroke-dasharray: 2 5;
    stroke-linecap: round;
  }

  .goal-label {
    fill: var(--good);
    font-size: 11px;
    font-weight: 700;
  }

  path {
    fill: none;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .ideal {
    stroke: var(--muted);
    stroke-width: 1.5;
    stroke-dasharray: 6 5;
  }

  .area {
    fill: var(--accent);
    opacity: 0.14;
    stroke: none;
  }

  .projection {
    stroke: var(--accent);
    stroke-width: 2;
    stroke-dasharray: 1 5;
    opacity: 0.85;
  }

  .actual {
    stroke: var(--accent);
    stroke-width: 3;
  }

  .dot {
    fill: var(--accent);
    stroke: var(--surface);
    stroke-width: 2.5;
  }

  figcaption {
    display: flex;
    gap: 1rem;
    justify-content: center;
    margin-top: 0.5rem;
    font-size: 0.8rem;
    color: var(--muted);
  }

  .key::before {
    content: '';
    display: inline-block;
    width: 18px;
    margin-right: 6px;
    vertical-align: middle;
    border-top: 3px solid var(--accent);
  }

  .ideal-key::before {
    border-top: 2px dashed var(--muted);
  }

  .projection-key::before {
    border-top: 3px dotted var(--accent);
  }
</style>
