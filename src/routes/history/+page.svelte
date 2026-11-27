<script lang="ts">
  import { isDateString, type DateString } from '#lib/domain/dates.js';
  import { formatDayLabel, formatNumber, formatPeriod } from '#lib/format.js';
  import type { SessionRow } from '#lib/evolu.js';
  import { getStore } from '#lib/store.svelte.js';
  import SessionList from '#lib/components/SessionList.svelte';

  const store = getStore();

  const min = $derived(store.period.start);
  const max = $derived(store.period.end);

  let date = $state<string>('');
  let count = $state('');

  // Default the form to today, or the nearest day inside the tracked year.
  const fallbackDate = $derived(store.today < min ? min : store.today > max ? max : store.today);
  const formDate = $derived(date === '' ? fallbackDate : date);

  const parsed = $derived(Number(count));
  const dateValid = $derived(isDateString(formDate) && formDate >= min && formDate <= max);
  const countValid = $derived(Number.isInteger(parsed) && parsed >= 1 && parsed <= 5000);

  const add = (event: SubmitEvent) => {
    event.preventDefault();
    if (!dateValid || !countValid) return;
    store.add(formDate, parsed);
    count = '';
  };

  const formDateIsRest = $derived(store.isRestDate(formDate));

  interface Group {
    date: DateString;
    sessions: SessionRow[];
    total: number;
    rest: boolean;
  }

  const groups = $derived.by<Group[]>(() => {
    const byDate = new Map<DateString, SessionRow[]>();
    for (const session of store.sessions) {
      if (session.date < min || session.date > max) continue;
      const list = byDate.get(session.date) ?? [];
      list.push(session);
      byDate.set(session.date, list);
    }
    for (const restDate of store.restDates) {
      if (restDate >= min && restDate <= max && !byDate.has(restDate)) byDate.set(restDate, []);
    }
    return [...byDate.entries()]
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([groupDate, sessions]) => ({
        date: groupDate,
        sessions,
        total: sessions.reduce((sum, session) => sum + session.count, 0),
        rest: store.isRestDate(groupDate),
      }));
  });
</script>

<h1>History</h1>

<section class="card" aria-label="Add a session">
  <h2>Add a session</h2>
  <form onsubmit={add}>
    <label class="field">
      Date
      <input
        type="date"
        {min}
        {max}
        value={formDate}
        oninput={(e) => (date = e.currentTarget.value)}
      />
    </label>
    <label class="field">
      Pushups
      <input
        type="number"
        inputmode="numeric"
        min="1"
        max="5000"
        bind:value={count}
        placeholder="e.g. 25"
      />
    </label>
    <div class="actions">
      <button class="btn primary" type="submit" disabled={!dateValid || !countValid}>
        Add session
      </button>
      <button
        class="btn"
        type="button"
        disabled={!dateValid}
        onclick={() => store.setRest(formDate, !formDateIsRest)}
      >
        {formDateIsRest ? 'Unmark rest day' : 'Mark as rest day'}
      </button>
    </div>
  </form>
</section>

{#each groups as group (group.date)}
  <section class="card" aria-label={formatDayLabel(group.date, store.today)}>
    <div class="group-head">
      <h2>{formatDayLabel(group.date, store.today)}</h2>
      <div class="group-meta">
        {#if group.rest}<span class="chip">Rest day</span>{/if}
        {#if group.total > 0}<strong class="num">{formatNumber(group.total)}</strong>{/if}
      </div>
    </div>
    <SessionList sessions={group.sessions} empty="Rest day, nothing logged." />
    {#if group.rest}
      <button class="btn small" onclick={() => store.setRest(group.date, false)}>
        Unmark rest day
      </button>
    {/if}
  </section>
{:else}
  <p class="muted empty">No sessions in {formatPeriod(store.period)} yet.</p>
{/each}

<style>
  form {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }

  .actions {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .actions .primary {
    flex: 1;
  }

  .group-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .group-meta {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .chip {
    padding: 0.15rem 0.6rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 700;
    background: var(--surface-2);
    color: var(--muted);
  }

  .empty {
    text-align: center;
    padding: 2rem 0;
  }
</style>
