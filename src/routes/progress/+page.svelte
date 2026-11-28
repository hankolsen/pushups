<script lang="ts">
  import { celebration } from '#lib/celebration.svelte.js';
  import { formatDate, formatDecimal, formatNumber, formatSigned } from '#lib/format.js';
  import { getStore } from '#lib/store.svelte.js';
  import BarChart from '#lib/components/BarChart.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Heatmap from '#lib/components/Heatmap.svelte';
  import LineChart from '#lib/components/LineChart.svelte';
  import PrognosisText from '#lib/components/PrognosisText.svelte';
  import StatusPill from '#lib/components/StatusPill.svelte';
  import YearBanner from '#lib/components/YearBanner.svelte';
  import type { Projection } from '#lib/domain/stats.js';

  const store = getStore();
  const stats = $derived(store.stats);

  const tiles = $derived([
    {
      label: 'Done',
      value: formatNumber(stats.total),
      sub: `${formatDecimal(stats.percent)}% of ${formatNumber(stats.goal)}`,
    },
    {
      label: 'Remaining',
      value: formatNumber(stats.remaining),
      sub: `${formatNumber(stats.activeDaysLeft)} active days left`,
    },
    {
      label: 'Daily target',
      value: formatNumber(stats.dailyTarget),
      sub: `plan: ${formatDecimal(stats.plannedPerDay)} a day`,
    },
    {
      label: 'vs. plan',
      value: formatSigned(stats.delta),
      sub: stats.delta >= 0 ? 'ahead' : 'behind',
    },
    {
      label: 'Average pace',
      value: stats.averagePace === null ? '–' : formatDecimal(stats.averagePace),
      sub: 'per active day, this year',
    },
    {
      label: 'Recent pace',
      value: stats.recentPace === null ? '–' : formatDecimal(stats.recentPace),
      sub: 'per active day, last 14 days',
    },
    {
      label: 'Streak',
      value: `${stats.streaks.current}`,
      sub: `best ${stats.streaks.best} ${stats.streaks.best === 1 ? 'day' : 'days'}`,
    },
    {
      label: 'Best day',
      value: stats.bestDay ? formatNumber(stats.bestDay.count) : '–',
      sub: stats.bestDay ? formatDate(stats.bestDay.date) : `${stats.sessionCount} sessions`,
    },
  ]);

  const scenarios = $derived<{ label: string; projection: Projection }[]>([
    { label: 'At your recent pace', projection: stats.projectionRecent },
    { label: 'At your average pace', projection: stats.projectionAverage },
  ]);
</script>

<header>
  <h1>Progress</h1>
  <StatusPill {stats} />
</header>

<YearBanner />

{#if stats.status === 'complete'}
  <button class="btn" type="button" onclick={() => celebration.show()}>
    <Icon name="flag" size={20} /> View your goal celebration
  </button>
{/if}

<section class="card" aria-label="Forecast">
  <h2>Forecast</h2>
  <PrognosisText prognosis={store.prognosis} goal={stats.goal} />
  <LineChart
    days={stats.days}
    projection={stats.projectionSeries}
    goal={stats.goal}
    today={stats.today}
    delta={stats.delta}
  />
</section>

{#if stats.status !== 'complete' && stats.phase === 'running'}
  <section class="card" aria-label="Scenarios">
    <h2>Scenarios</h2>
    <ul class="scenarios">
      {#each scenarios as { label, projection } (label)}
        <li>
          <div>
            <p>{label}</p>
            <p class="muted small-text">
              {projection.pace === null ? 'No data yet' : `${formatDecimal(projection.pace)} a day`}
            </p>
          </div>
          <div class="result">
            {#if projection.finalTotal === null}
              <p class="muted">–</p>
            {:else}
              <p class={['num', projection.reachesGoal ? 'good' : 'bad']}>
                {formatNumber(projection.finalTotal)}
              </p>
              <p class="muted small-text">
                {projection.completionDate
                  ? `goal on ${formatDate(projection.completionDate)}`
                  : `${formatNumber(stats.goal - projection.finalTotal)} short`}
              </p>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<section class="tiles" aria-label="Numbers">
  {#each tiles as tile (tile.label)}
    <div class="card tile">
      <h2>{tile.label}</h2>
      <p class="value num">{tile.value}</p>
      <p class="muted small-text">{tile.sub}</p>
    </div>
  {/each}
</section>

<section class="card" aria-label="Daily pushups">
  <h2>Last 30 days</h2>
  <BarChart days={stats.days} planned={stats.plannedPerDay} today={stats.today} />
</section>

<section class="card" aria-label="Year at a glance">
  <h2>Year at a glance</h2>
  <Heatmap days={stats.days} planned={stats.plannedPerDay} today={stats.today} />
</section>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem;
  }

  .tile {
    gap: 0.25rem;
    padding: 0.85rem 1rem;
  }

  .value {
    font-size: 1.6rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .scenarios {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .scenarios li {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.6rem 0;
  }

  .scenarios li + li {
    border-top: 1px solid var(--line);
  }

  .result {
    text-align: right;
  }

  .result .num {
    font-size: 1.2rem;
    font-weight: 800;
  }

  .good {
    color: var(--good);
  }

  .bad {
    color: var(--bad);
  }
</style>
