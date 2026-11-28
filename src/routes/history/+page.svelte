<script lang="ts">
  import { isDateString, type DateString } from '#lib/domain/dates.js';
  import { formatDayLabel, formatNumber, formatPeriod } from '#lib/format.js';
  import type { SessionRow } from '#lib/evolu.js';
  import { getStore } from '#lib/store.svelte.js';
  import Icon from '#lib/components/Icon.svelte';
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

<section class="card" aria-label="Backfill a day">
  <h2>Backfill a day</h2>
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
        class={['btn', 'rest-toggle', { on: formDateIsRest }]}
        type="button"
        aria-pressed={formDateIsRest}
        disabled={!dateValid}
        onclick={() => store.setRest(formDate, !formDateIsRest)}
      >
        <Icon name={formDateIsRest ? 'check' : 'moon'} size={20} />
        Rest day
      </button>
    </div>
  </form>
</section>

{#each groups as group (group.date)}
  {#if group.rest && group.sessions.length === 0}
    <section class="rest-row" aria-label="{formatDayLabel(group.date, store.today)}, rest day">
      <Icon name="moon" size={24} />
      <div class="rest-text">
        <strong>{formatDayLabel(group.date, store.today)} · Rest day</strong>
        <span class="muted small-text">Doesn't break your streak</span>
      </div>
      <button class="btn" onclick={() => store.setRest(group.date, false)}>Undo</button>
    </section>
  {:else}
    <section class="card" aria-label={formatDayLabel(group.date, store.today)}>
      <div class="group-head">
        <h2>{formatDayLabel(group.date, store.today)}</h2>
        <div class="group-meta">
          {#if group.rest}<span class="chip"><Icon name="moon" size={14} /> Rest day</span>{/if}
          {#if group.total > 0}<strong class="total num">{formatNumber(group.total)}</strong>{/if}
        </div>
      </div>
      <SessionList sessions={group.sessions} />
      {#if group.rest}
        <button class="btn" onclick={() => store.setRest(group.date, false)}>
          Unmark rest day
        </button>
      {/if}
    </section>
  {/if}
{:else}
  <p class="muted empty">No sessions in {formatPeriod(store.period)} yet.</p>
{/each}

<style>
  form {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--s3);
  }

  /* Both buttons share half the card, so neither may wrap on a narrow phone. */
  .actions .btn {
    white-space: nowrap;
    padding-inline: var(--s2);
  }

  .rest-toggle.on {
    background: var(--soft);
    border-color: var(--acc);
    color: var(--acc-text);
  }

  .actions {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--s3);
  }

  .group-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .group-meta {
    display: flex;
    align-items: center;
    gap: var(--s3);
  }

  .total {
    font-size: 20px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--s1);
    padding: 2px var(--s3);
    border: 1.5px solid var(--line);
    border-radius: var(--r-pill);
    font-size: var(--t-small);
    font-weight: 700;
    color: var(--mut);
  }

  .rest-row {
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s4);
    border: 2px dashed var(--line);
    border-radius: var(--r-card);
  }

  .rest-text {
    flex: 1;
    display: flex;
    flex-direction: column;
  }

  .empty {
    text-align: center;
    padding: var(--s8) 0;
  }
</style>
