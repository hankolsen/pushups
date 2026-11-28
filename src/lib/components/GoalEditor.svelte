<script lang="ts">
  import { untrack } from 'svelte';
  import { formatNumber } from '#lib/format.js';
  import Icon from './Icon.svelte';

  let {
    value,
    onsave,
    onclose,
  }: { value: number; onsave: (goal: number) => void; onclose: () => void } = $props();

  // Same limits as the database, so a saved goal can never be rejected.
  const MIN = 1;
  const MAX = 1_000_000;
  const STEP = 500;
  const PRESETS = [5000, 10000, 12000, 15000];

  // The sheet is mounted fresh each time it opens, so the saved value is read once.
  let text = $state(untrack(() => String(value)));

  const draft = $derived(Number(text.replace(/[,\s]/g, '')));
  const valid = $derived(
    text.trim() !== '' && Number.isInteger(draft) && draft >= MIN && draft <= MAX,
  );
  const changed = $derived(draft !== value);

  const step = (delta: number) => {
    const base = valid ? draft : value;
    text = String(Math.min(MAX, Math.max(MIN, base + delta)));
  };

  const save = (event: SubmitEvent) => {
    event.preventDefault();
    if (valid && changed) onsave(draft);
  };
</script>

<form onsubmit={save}>
  <p class="muted">How many pushups you want to do in the period.</p>

  <div class="stepper">
    <button type="button" class="step" aria-label="Decrease by {STEP}" onclick={() => step(-STEP)}>
      <span aria-hidden="true">−</span>
    </button>
    <!-- Mounted inside a dialog, where showModal() honours it. -->
    <!-- svelte-ignore a11y_autofocus -->
    <input
      type="text"
      inputmode="numeric"
      autocomplete="off"
      aria-label="Pushups in the period"
      aria-invalid={!valid}
      aria-describedby="goal-help"
      bind:value={text}
      autofocus
    />
    <button type="button" class="step" aria-label="Increase by {STEP}" onclick={() => step(STEP)}>
      <span aria-hidden="true">+</span>
    </button>
  </div>

  <div class="presets" role="group" aria-label="Common goals">
    {#each PRESETS as preset (preset)}
      <button
        type="button"
        class={['chip', { on: valid && draft === preset }]}
        aria-pressed={valid && draft === preset}
        onclick={() => (text = String(preset))}
      >
        {#if valid && draft === preset}<Icon name="check" size={18} />{/if}
        {formatNumber(preset)}
      </button>
    {/each}
  </div>

  {#if !valid}
    <p class="error" role="alert">
      <Icon name="x" size={18} /> Enter a whole number from {formatNumber(MIN)} to {formatNumber(
        MAX,
      )}.
    </p>
  {/if}
  <p id="goal-help" class="muted small-text">
    Whole numbers from {formatNumber(MIN)} to {formatNumber(MAX)}. Your plan, daily targets and
    forecast update to match. Pushups you've already logged stay.
  </p>

  <div class="actions">
    <button type="button" class="btn" onclick={onclose}>Cancel</button>
    <button type="submit" class="btn primary" disabled={!valid || !changed}>Save goal</button>
  </div>
</form>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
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

  input {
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

  input:focus {
    outline: none;
    border-color: var(--acc);
    box-shadow: none;
  }

  input[aria-invalid='true'] {
    border-color: var(--bad);
  }

  .presets {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--s1);
    min-height: var(--tap);
    padding: 0 var(--s4);
    border-radius: var(--r-pill);
    border: 1px solid var(--line);
    background: var(--card);
    font-weight: 700;
  }

  .chip.on {
    background: var(--acc);
    border-color: var(--acc);
    color: var(--acc-on);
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
