<script lang="ts">
  import { untrack } from 'svelte';
  import {
    isDateString,
    periodOf,
    toDateString,
    yearOf,
    type DateString,
  } from '#lib/domain/dates.js';
  import { formatRange } from '#lib/format.js';
  import Icon from './Icon.svelte';

  type Period = { year: number; startDate: DateString | null };

  let {
    value,
    onsave,
    onclose,
  }: { value: Period; onsave: (period: Period) => void; onclose: () => void } = $props();

  // The sheet is mounted fresh each time it opens, so the saved period is read once.
  let mode = $state<'year' | 'custom'>(untrack(() => (value.startDate ? 'custom' : 'year')));
  let year = $state(untrack(() => String(value.year)));
  // Switching to a custom start for the first time begins today, not on 1 January.
  let startDate = $state<string>(untrack(() => value.startDate ?? toDateString()));

  const inRange = (n: number) => Number.isInteger(n) && n >= 2000 && n <= 2100;

  const custom = $derived(mode === 'custom');
  const valid = $derived(
    custom ? isDateString(startDate) && inRange(yearOf(startDate)) : inRange(Number(year)),
  );
  const next = $derived<Period>({
    year: custom && isDateString(startDate) ? yearOf(startDate) : Number(year),
    startDate: custom && isDateString(startDate) ? startDate : null,
  });
  const range = $derived(valid ? formatRange(periodOf(next)) : '');
  const changed = $derived(
    next.startDate !== value.startDate || (!custom && next.year !== value.year),
  );

  const stepYear = (delta: number) => {
    const base = inRange(Number(year)) ? Number(year) : value.year;
    year = String(Math.min(2100, Math.max(2000, base + delta)));
  };

  const save = (event: SubmitEvent) => {
    event.preventDefault();
    if (valid && changed) onsave(next);
  };
</script>

<form onsubmit={save}>
  <div class="modes" role="radiogroup" aria-label="Period type">
    <label class="mode">
      <input type="radio" name="mode" value="year" bind:group={mode} />
      {#if !custom}<Icon name="check" size={16} />{/if}
      Calendar year
    </label>
    <label class="mode">
      <input type="radio" name="mode" value="custom" bind:group={mode} />
      {#if custom}<Icon name="check" size={16} />{/if}
      Custom start date
    </label>
  </div>

  {#if custom}
    <label class="field">
      Start date
      <input
        class="date"
        type="date"
        min="2000-01-01"
        max="2100-12-31"
        aria-invalid={!valid}
        bind:value={startDate}
      />
    </label>
  {:else}
    <div class="field" role="group" aria-label="Year">
      Year
      <div class="stepper">
        <button type="button" class="step" aria-label="Previous year" onclick={() => stepYear(-1)}>
          <span aria-hidden="true">−</span>
        </button>
        <input
          class="year"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          aria-label="Year"
          aria-invalid={!valid}
          bind:value={year}
        />
        <button type="button" class="step" aria-label="Next year" onclick={() => stepYear(1)}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
    </div>
  {/if}

  <div class="summary">
    <h3>The period</h3>
    {#if valid}
      <p class="range">{range}</p>
      <p class="muted">
        {custom
          ? "One year, starting on the day you pick. Your year doesn't have to start on 1 January."
          : 'The full calendar year.'}
      </p>
    {:else}
      <p class="error" role="alert">
        <Icon name="x" size={18} /> Pick a valid {custom ? 'start date' : 'year'} between 2000 and 2100.
      </p>
    {/if}
  </div>

  <div class="actions">
    <button type="button" class="btn" onclick={onclose}>Cancel</button>
    <button type="submit" class="btn primary" disabled={!valid || !changed}>Save</button>
  </div>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }

  .modes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--s1);
    padding: var(--s1);
    border: 1px solid var(--line);
    border-radius: var(--r-btn);
    background: var(--bg);
  }

  .mode {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--s1);
    min-height: 48px;
    padding: 0 var(--s2);
    border-radius: 10px;
    text-align: center;
    font-size: var(--t-small);
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
  }

  .mode:has(input:checked) {
    background: var(--acc);
    color: var(--acc-on);
  }

  .mode:has(input:focus-visible) {
    box-shadow: var(--focus);
  }

  /* The radio is the control; the label is what you see. */
  .mode input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .stepper {
    display: flex;
    gap: var(--s3);
  }

  .step {
    flex-shrink: 0;
    width: 56px;
    height: 56px;
    border-radius: var(--r-btn);
    border: 1px solid var(--line);
    background: var(--card);
    font-size: 28px;
    font-weight: 400;
  }

  .year {
    flex: 1;
    min-width: 0;
    height: 56px;
    border-radius: var(--r-btn);
    border: 2px solid var(--line);
    background: var(--bg);
    text-align: center;
    font-size: 28px;
    font-weight: 800;
  }

  .field .date {
    height: 52px;
    font-weight: 700;
  }

  .year:focus {
    outline: none;
    border-color: var(--acc);
    box-shadow: none;
  }

  [aria-invalid='true'] {
    border-color: var(--bad);
  }

  .summary {
    display: flex;
    flex-direction: column;
    gap: var(--s1);
    padding: var(--s4);
    border: 1px solid var(--line);
    border-radius: var(--r-btn);
    background: var(--bg);
  }

  h3 {
    font-size: var(--t-label);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: var(--label-track);
    color: var(--mut);
  }

  .range {
    font-size: var(--t-h2);
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .error {
    display: flex;
    align-items: center;
    gap: var(--s2);
    color: var(--bad);
  }

  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--s3);
  }

  .actions .btn {
    min-height: 56px;
  }
</style>
