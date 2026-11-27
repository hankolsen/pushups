<script lang="ts">
  import { isDateString, toDateString } from '#lib/domain/dates.js';
  import { formatNumber } from '#lib/format.js';
  import type { SessionRow } from '#lib/evolu.js';
  import { getStore } from '#lib/store.svelte.js';

  let { session, showDate = false }: { session: SessionRow; showDate?: boolean } = $props();

  const store = getStore();

  let editing = $state(false);
  let count = $state('');
  let date = $state('');

  // The time a session was entered only means something when it was entered on its own day.
  const created = $derived(new Date(session.createdAt));
  const time = $derived(
    toDateString(created) === session.date
      ? created.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
      : 'added later',
  );
  const min = $derived(store.period.start);
  const max = $derived(store.period.end);
  const parsed = $derived(Number(count));
  const valid = $derived(
    Number.isInteger(parsed) && parsed >= 1 && parsed <= 5000 && isDateString(date),
  );

  const startEdit = () => {
    count = String(session.count);
    date = session.date;
    editing = true;
  };

  const save = (event: SubmitEvent) => {
    event.preventDefault();
    if (!valid) return;
    store.update(session, { date, count: parsed });
    editing = false;
  };

  const remove = () => {
    if (confirm(`Delete this session of ${session.count} pushups?`)) {
      editing = false;
      store.remove(session);
    }
  };
</script>

{#if editing}
  <form class="edit" onsubmit={save}>
    <label class="field">
      Pushups
      <input type="number" inputmode="numeric" min="1" max="5000" bind:value={count} required />
    </label>
    <label class="field">
      Date
      <input type="date" {min} {max} bind:value={date} required />
    </label>
    <div class="actions">
      <button class="btn primary small" type="submit" disabled={!valid}>Save</button>
      <button class="btn small" type="button" onclick={() => (editing = false)}>Cancel</button>
      <button class="btn small danger" type="button" onclick={remove}>Delete</button>
    </div>
  </form>
{:else}
  <div class="row">
    <span class="count num">{formatNumber(session.count)}</span>
    <span class="meta muted small-text">{showDate ? `${session.date} · ` : ''}{time}</span>
    <button class="btn small" onclick={startEdit} aria-label="Edit {session.count} pushups">
      Edit
    </button>
  </div>
{/if}

<style>
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 44px;
  }

  .count {
    font-size: 1.25rem;
    font-weight: 700;
    min-width: 3.5ch;
  }

  .meta {
    flex: 1;
  }

  .edit {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
    padding: 0.5rem 0;
  }

  .actions {
    grid-column: 1 / -1;
    display: flex;
    gap: 0.5rem;
  }
</style>
