<script lang="ts">
  import { toDateString } from '#lib/domain/dates.js';
  import { formatDateLong, formatNumber, formatPeriod } from '#lib/format.js';
  import { getStore } from '#lib/store.svelte.js';
  import Icon from '#lib/components/Icon.svelte';
  import PrognosisText from '#lib/components/PrognosisText.svelte';
  import ProgressRing from '#lib/components/ProgressRing.svelte';
  import QuickAdd from '#lib/components/QuickAdd.svelte';
  import SessionList from '#lib/components/SessionList.svelte';
  import StatusPill from '#lib/components/StatusPill.svelte';
  import YearBanner from '#lib/components/YearBanner.svelte';

  const store = getStore();
  const stats = $derived(store.stats);

  const todaySessions = $derived(store.sessions.filter((session) => session.date === store.today));
  const targetMet = $derived(stats.dailyTarget > 0 && stats.doneToday >= stats.dailyTarget);

  let undo = $state<{ id: (typeof store.sessions)[number]['id']; count: number } | null>(null);
  let undoTimer: ReturnType<typeof setTimeout> | undefined;

  const add = (count: number) => {
    const id = store.add(toDateString(), count);
    undo = { id, count };
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => (undo = null), 6000);
  };

  const undoAdd = () => {
    if (undo) store.remove({ id: undo.id });
    undo = null;
    clearTimeout(undoTimer);
  };

  $effect(() => () => clearTimeout(undoTimer));
</script>

<header>
  <div>
    <h1>Today</h1>
    <p class="muted">{formatDateLong(store.today)}</p>
  </div>
  {#if stats.streaks.current > 0}
    <span class="streak" title="Current streak">
      <Icon name="flame" size={18} />
      {stats.streaks.current}
      {stats.streaks.current === 1 ? 'day' : 'days'}
    </span>
  {/if}
</header>

<YearBanner />

<section class="card hero" aria-label="Today's progress">
  <ProgressRing value={stats.doneToday} max={stats.dailyTarget} size={200} done={targetMet}>
    <span class="big num">{formatNumber(stats.doneToday)}</span>
    <span class="muted small-text">
      {#if stats.todayIsRest}
        rest day
      {:else if stats.dailyTarget > 0}
        of {formatNumber(stats.dailyTarget)}
      {:else}
        pushups today
      {/if}
    </span>
  </ProgressRing>
  <p class="hero-note">
    {#if stats.phase !== 'running'}
      {stats.phase === 'upcoming' ? "This year hasn't started." : 'This year is over.'}
    {:else if stats.status === 'complete'}
      Goal reached. Everything from here is bonus.
    {:else if stats.todayIsRest}
      Rest day. Anything you do still counts.
    {:else if targetMet}
      Daily target hit
      {#if stats.nextDayTarget !== null}
        · tomorrow's target is {formatNumber(stats.nextDayTarget)}
      {/if}
    {:else}
      <strong>{formatNumber(stats.leftToday)}</strong> to go to stay on plan
    {/if}
  </p>
</section>

<section class="card" aria-label="Add pushups">
  <h2>Add a session</h2>
  <QuickAdd onadd={add} />
</section>

<section class="card" aria-label="Goal">
  <div class="goal-head">
    <h2>{formatPeriod(store.period)} goal</h2>
    <StatusPill {stats} />
  </div>
  <div class="goal-numbers">
    <span class="big num">{formatNumber(stats.total)}</span>
    <span class="muted num">/ {formatNumber(stats.goal)}</span>
  </div>
  <div
    class="bar"
    role="progressbar"
    aria-valuemin="0"
    aria-valuemax={stats.goal}
    aria-valuenow={stats.total}
  >
    <div class="fill" style:width="{stats.percent}%"></div>
    <div
      class="marker"
      style:left="{Math.min(100, (stats.expectedToday / stats.goal) * 100)}%"
      title="Where the plan says you should be"
    ></div>
  </div>
  <PrognosisText prognosis={store.prognosis} goal={stats.goal} />
</section>

<section class="card" aria-label="Today's sessions">
  <h2>Today's sessions</h2>
  <SessionList
    sessions={todaySessions}
    empty="No sessions yet. Tap a button above after your first set."
  />
</section>

{#if undo}
  <div class="toast" role="status">
    <span>Added {undo.count}</span>
    <button onclick={undoAdd}>Undo</button>
  </div>
{/if}

<style>
  header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .streak {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.3rem 0.7rem;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 700;
    font-size: 0.85rem;
  }

  .hero {
    align-items: center;
    text-align: center;
  }

  .big {
    font-size: 2.6rem;
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1;
  }

  .hero-note {
    font-size: 0.95rem;
  }

  .goal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .goal-numbers {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
  }

  .goal-numbers .big {
    font-size: 2rem;
  }

  .bar {
    position: relative;
    height: 12px;
    border-radius: 999px;
    background: var(--surface-2);
  }

  .fill {
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
    transition: width 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  .marker {
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 2px;
    background: var(--text);
    opacity: 0.55;
    border-radius: 1px;
  }

  .toast {
    position: fixed;
    left: 50%;
    bottom: calc(var(--tabbar-height) + env(safe-area-inset-bottom) + 0.75rem);
    transform: translateX(-50%);
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.6rem 0.6rem 0.6rem 1rem;
    border-radius: 999px;
    background: var(--text);
    color: var(--bg);
    box-shadow: var(--shadow);
    font-weight: 600;
  }

  .toast button {
    padding: 0.35rem 0.9rem;
    border-radius: 999px;
    background: var(--accent);
    color: var(--accent-contrast);
    font-weight: 700;
  }
</style>
