<script lang="ts">
  import { diffDays, type DateString } from '#lib/domain/dates.js';
  import { niceAxis } from '#lib/domain/chart.js';
  import type { DayPoint } from '#lib/domain/stats.js';
  import { formatMonth, formatNumber, formatPeriod, formatSigned } from '#lib/format.js';

  let {
    days,
    projection,
    goal,
    today,
    delta,
  }: {
    days: readonly DayPoint[];
    projection: readonly { date: DateString; value: number }[];
    goal: number;
    today: DateString;
    /** Pushups ahead of (positive) or behind (negative) the plan today. */
    delta: number;
  } = $props();

  const W = 360;
  const H = 260;
  const margin = { top: 22, right: 12, bottom: 28, left: 40 };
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
  // The gap between actual and plan. shortcut: one colour for the whole gap, the colour of
  // today's standing, so a year that crossed the plan line shades its early part the same;
  // split the shape at each crossing if that ever matters.
  const gapPath = $derived(
    past.length > 1
      ? `${actualPath} ${[...past]
          .reverse()
          .map((day) => `L${x(day.date).toFixed(1)},${y(day.ideal).toFixed(1)}`)
          .join(' ')} Z`
      : '',
  );
  const idealPath = $derived(line(days.map((day) => ({ date: day.date, value: day.ideal }))));
  const projectionPath = $derived(line(projection));

  // Every third month keeps the labels apart on a phone.
  const monthStarts = $derived(
    days.filter((day) => day.date.endsWith('-01')).filter((_, index) => index % 3 === 0),
  );
  const todayPoint = $derived(past.at(-1));
  const showToday = $derived(todayPoint !== undefined && todayPoint.date === today);
  // Below the dot when behind, unless that would run into the axis labels.
  const labelBelow = $derived(
    delta < 0 && todayPoint !== undefined && y(todayPoint.cumulative) + 24 < margin.top + innerH,
  );
  const labelRight = $derived(todayPoint !== undefined && x(todayPoint.date) > W * 0.6);
  const period = $derived(formatPeriod({ start: first, end: days.at(-1)!.date }));
  const summary = $derived(
    `Cumulative pushups in ${period}: ${formatNumber(todayPoint?.cumulative ?? 0)} so far, goal ${formatNumber(goal)}.` +
      (showToday
        ? ` ${formatNumber(Math.abs(delta))} ${delta < 0 ? 'behind' : 'ahead of'} plan.`
        : ''),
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
    <text class="axis" x={margin.left + 4} y={y(goal) - 6}>Goal {formatNumber(goal)}</text>

    <path class={['gap', delta < 0 ? 'behind' : 'ahead']} d={gapPath} />
    <path class="ideal" d={idealPath} />
    <path class="projection" d={projectionPath} />
    <path class="actual" d={actualPath} />

    {#if showToday && todayPoint}
      <circle class="dot" cx={x(todayPoint.date)} cy={y(todayPoint.cumulative)} r="6" />
      <text
        class={['gap-label', delta < 0 ? 'behind' : 'ahead']}
        x={x(todayPoint.date) + (labelRight ? -8 : 12)}
        y={y(todayPoint.cumulative) + (labelBelow ? 24 : -14)}
        text-anchor={labelRight ? 'end' : 'start'}
      >
        {formatSigned(delta)} vs plan
      </text>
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
    stroke: var(--line);
    stroke-width: 1;
  }

  .axis {
    fill: var(--mut);
    font-size: 12px;
  }

  .goal {
    stroke: var(--mut);
    stroke-width: 1;
    opacity: 0.6;
  }

  path {
    fill: none;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .gap {
    stroke: none;
    opacity: 0.25;
  }

  .gap.behind {
    fill: var(--warn);
  }

  .gap.ahead {
    fill: var(--good);
  }

  .ideal {
    stroke: var(--blue);
    stroke-width: 2;
    stroke-dasharray: 6 5;
  }

  .projection {
    stroke: var(--acc);
    stroke-width: 3;
    stroke-dasharray: 0.1 7;
  }

  .actual {
    stroke: var(--acc);
    stroke-width: 4;
  }

  .dot {
    fill: var(--card);
    stroke: var(--acc);
    stroke-width: 3.5;
  }

  .gap-label {
    font-size: 13px;
    font-weight: 700;
    /* A card-coloured halo keeps it readable when it sits over the shaded gap. */
    stroke: var(--card);
    stroke-width: 3px;
    paint-order: stroke;
  }

  .gap-label.behind {
    fill: var(--warn);
  }

  .gap-label.ahead {
    fill: var(--good);
  }

  figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s4);
    margin-top: var(--s2);
    font-size: var(--t-small);
    color: var(--ink);
  }

  .key::before {
    content: '';
    display: inline-block;
    width: 24px;
    margin-right: 6px;
    vertical-align: middle;
    border-top: 4px solid var(--acc);
  }

  .ideal-key::before {
    border-top: 2px dashed var(--blue);
  }

  .projection-key::before {
    border-top: 3px dotted var(--acc);
  }
</style>
