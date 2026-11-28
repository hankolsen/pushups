<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { diffDays, startOfWeek, weekday, type DateString } from '#lib/domain/dates.js';
  import { heatLevel } from '#lib/domain/chart.js';
  import type { DayPoint } from '#lib/domain/stats.js';
  import { formatDate, formatNumber } from '#lib/format.js';

  let { days, planned, today }: { days: readonly DayPoint[]; planned: number; today: DateString } =
    $props();

  const CELL = 12;
  const GAP = 3;
  const STEP = CELL + GAP;
  const LABEL_W = 22;
  const HEADER_H = 16;

  const gridStart = $derived(startOfWeek(days[0].date));
  const weeks = $derived(Math.ceil((diffDays(gridStart, days.at(-1)!.date) + 1) / 7));
  const width = $derived(LABEL_W + weeks * STEP);
  const height = $derived(HEADER_H + 7 * STEP);

  const cells = $derived(
    days.map((day) => {
      const offset = diffDays(gridStart, day.date);
      return {
        day,
        col: Math.floor(offset / 7),
        row: (weekday(day.date) + 6) % 7,
        level: heatLevel(day.count, planned),
      };
    }),
  );

  const monthLabels = $derived(
    cells
      .filter((cell) => cell.day.date.endsWith('-01') || cell === cells[0])
      .map((cell) => ({ col: cell.col, label: formatDate(cell.day.date, { month: 'short' }) })),
  );

  const todayCol = $derived(Math.floor(diffDays(gridStart, today) / 7));

  // Start scrolled so today sits in view.
  const scrollToToday: Attachment<HTMLElement> = (element) => {
    const target = LABEL_W + todayCol * STEP - element.clientWidth / 2;
    element.scrollLeft = Math.max(0, target);
  };

  const dayNames = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];

  const activeDays = $derived(days.filter((day) => day.count > 0).length);
  const summary = $derived(
    `Pushups per day across the year: ${activeDays} ${activeDays === 1 ? 'day' : 'days'} with pushups so far.`,
  );
</script>

<div class="scroller" {@attach scrollToToday}>
  <svg {width} {height} viewBox="0 0 {width} {height}" role="img" aria-label={summary}>
    {#each monthLabels as month (month.col)}
      <text class="axis" x={LABEL_W + month.col * STEP} y={10}>{month.label}</text>
    {/each}
    {#each dayNames as name, row (row)}
      <text class="axis" x="0" y={HEADER_H + row * STEP + CELL - 2}>{name}</text>
    {/each}
    {#each cells as cell (cell.day.date)}
      <rect
        class={[
          'cell',
          `level-${cell.level}`,
          {
            future: cell.day.future,
            rest: cell.day.rest && cell.day.count === 0,
            today: cell.day.date === today,
          },
        ]}
        x={LABEL_W + cell.col * STEP}
        y={HEADER_H + cell.row * STEP}
        width={CELL}
        height={CELL}
        rx="3"
      >
        <title>
          {formatDate(cell.day.date)}: {cell.day.count > 0
            ? `${formatNumber(cell.day.count)} pushups`
            : cell.day.rest
              ? 'rest day'
              : cell.day.future
                ? ''
                : 'nothing'}
        </title>
      </rect>
    {/each}
  </svg>
</div>
<p class="legend" aria-hidden="true">
  Less
  <span class="swatch level-0"></span>
  <span class="swatch level-1"></span>
  <span class="swatch level-2"></span>
  <span class="swatch level-3"></span>
  <span class="swatch level-4"></span>
  More
</p>

<style>
  .scroller {
    overflow-x: auto;
    overscroll-behavior-x: contain;
    padding-bottom: 4px;
  }

  svg {
    display: block;
  }

  .axis {
    fill: var(--mut);
    font-size: 10px;
  }

  .cell {
    fill: var(--line);
  }

  .level-1 {
    fill: var(--acc);
    fill-opacity: 0.3;
  }

  .level-2 {
    fill: var(--acc);
    fill-opacity: 0.55;
  }

  .level-3 {
    fill: var(--acc);
    fill-opacity: 0.8;
  }

  .level-4 {
    fill: var(--acc);
  }

  .cell.future {
    opacity: 0.45;
  }

  .cell.rest {
    fill: none;
    stroke: var(--mut);
    stroke-width: 1.5;
    stroke-dasharray: 2 2;
  }

  .cell.today {
    stroke: var(--ink);
    stroke-width: 2;
  }

  .legend {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: var(--s2);
    font-size: var(--t-small);
    color: var(--mut);
  }

  .swatch {
    width: 14px;
    height: 14px;
    border-radius: 4px;
    background: var(--acc);
  }

  .swatch.level-0 {
    background: var(--line);
  }

  .swatch.level-1 {
    opacity: 0.3;
  }

  .swatch.level-2 {
    opacity: 0.55;
  }

  .swatch.level-3 {
    opacity: 0.8;
  }
</style>
