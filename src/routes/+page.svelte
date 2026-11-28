<script lang="ts">
  import { toDateString } from '#lib/domain/dates.js';
  import { PUSHUP_PRESETS } from '#lib/domain/presets.js';
  import { formatDateLong, formatNumber, formatPeriod } from '#lib/format.js';
  import { getStore } from '#lib/store.svelte.js';
  import ProgressRing from '#lib/components/ProgressRing.svelte';
  import QuickAdd from '#lib/components/QuickAdd.svelte';
  import StatusPill from '#lib/components/StatusPill.svelte';
  import StreakBadge from '#lib/components/StreakBadge.svelte';
  import YearBanner from '#lib/components/YearBanner.svelte';

  const store = getStore();
  const stats = $derived(store.stats);

  const todaySessions = $derived(store.sessions.filter((session) => session.date === store.today));
  const targetMet = $derived(stats.dailyTarget > 0 && stats.doneToday >= stats.dailyTarget);
  // Nothing has ever been logged: say where to start instead of how many are left.
  const firstLaunch = $derived(
    store.sessions.length === 0 && stats.phase === 'running' && !stats.todayIsRest,
  );
  const ringLabel = $derived(
    stats.dailyTarget > 0
      ? `${stats.doneToday} of ${stats.dailyTarget} pushups today${targetMet ? ', target hit' : ''}`
      : `${stats.doneToday} pushups today`,
  );

  let undo = $state<{ id: (typeof store.sessions)[number]['id']; count: number } | null>(null);
  let undoTimer: ReturnType<typeof setTimeout> | undefined;

  // The toast waits while its Undo button has focus.
  const startUndoTimer = () => {
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => (undo = null), 6000);
  };

  const add = (count: number) => {
    const id = store.add(toDateString(), count);
    undo = { id, count };
    startUndoTimer();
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
    <StreakBadge days={stats.streaks.current} />
  {/if}
</header>

<YearBanner />

<section class="hero" aria-label="Today's progress">
  <ProgressRing value={stats.doneToday} max={stats.dailyTarget} done={targetMet} label={ringLabel}>
    <span class="big num">{formatNumber(stats.doneToday)}</span>
    <span class="sub">
      {#if stats.todayIsRest}
        rest day
      {:else if stats.dailyTarget > 0}
        of {formatNumber(stats.dailyTarget)}{targetMet ? ' · target hit' : ''}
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
    {:else if firstLaunch}
      <span class="first-title">Your first set starts here</span>
      <span class="muted">
        Tap +{PUSHUP_PRESETS[0]} below after your first set. Today's target is {formatNumber(
          stats.dailyTarget,
        )}.
      </span>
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
    aria-label="Pushups toward the goal"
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
  <p class="muted small-text">Marker shows where the plan says you should be.</p>
</section>

<div class="dock-space"></div>

{#if undo}
  <div class="toast" role="status">
    <span>
      Added {undo.count} · {todaySessions.length}
      {todaySessions.length === 1 ? 'session' : 'sessions'} today
    </span>
    <button onclick={undoAdd} onfocus={() => clearTimeout(undoTimer)} onblur={startUndoTimer}>
      Undo
    </button>
  </div>
{/if}

<QuickAdd onadd={add} />

<style>
  header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .hero {
    display: flex;
    flex-direction: column;
    gap: var(--s4);
    text-align: center;
  }

  .big {
    font-size: var(--t-hero);
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1;
  }

  .sub {
    font-size: var(--t-body);
    color: var(--mut);
  }

  .hero-note {
    font-size: 1.125rem;
  }

  .first-title {
    display: block;
    font-size: 1.25rem;
    font-weight: 800;
  }

  .dock-space {
    height: var(--dock-h);
  }

  .goal-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--s2);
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
    border-radius: var(--r-pill);
    background: var(--line);
  }

  .fill {
    height: 100%;
    border-radius: inherit;
    background: var(--acc);
    transition: width var(--dur-ring) var(--ease);
  }

  .marker {
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 2px;
    background: var(--ink);
    opacity: 0.55;
    border-radius: 1px;
  }

  .toast {
    position: fixed;
    inset: auto 0 0 0;
    bottom: calc(
      max(var(--kb, 0px), var(--tabbar) + env(safe-area-inset-bottom)) + var(--dock-h) + var(--s3)
    );
    z-index: 20;
    width: calc(100% - 2 * var(--s4));
    max-width: calc(var(--content-w) - 2 * var(--s4));
    margin-inline: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s4);
    padding: var(--s3) var(--s3) var(--s3) var(--s5);
    border-radius: var(--r-pill);
    background: var(--ink);
    color: var(--bg);
    font-weight: 600;
  }

  .toast button {
    min-height: var(--tap);
    padding: 0 var(--s4);
    border-radius: var(--r-pill);
    color: inherit;
    font-weight: 700;
    text-decoration: underline;
  }

  .toast button:focus-visible {
    box-shadow:
      0 0 0 2px var(--ink),
      0 0 0 4px var(--bg);
  }
</style>
