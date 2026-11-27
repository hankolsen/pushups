<script lang="ts">
  import { PUSHUP_PRESETS } from '#lib/domain/presets.js';

  let { onadd }: { onadd: (count: number) => void } = $props();

  let custom = $state('');

  const customCount = $derived(Number(custom));
  const customValid = $derived(
    Number.isInteger(customCount) && customCount >= 1 && customCount <= 5000,
  );

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!customValid) return;
    onadd(customCount);
    custom = '';
  };
</script>

<div class="quick">
  <div class="presets">
    {#each PUSHUP_PRESETS as count (count)}
      <button class="btn preset" onclick={() => onadd(count)}>+{count}</button>
    {/each}
  </div>
  <form onsubmit={submit}>
    <label class="sr-only" for="custom-count">Custom number of pushups</label>
    <input
      id="custom-count"
      type="number"
      inputmode="numeric"
      min="1"
      max="5000"
      placeholder="Custom amount"
      bind:value={custom}
    />
    <button class="btn primary" type="submit" disabled={!customValid}>Add</button>
  </form>
</div>

<style>
  .quick {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .presets {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.5rem;
  }

  .preset {
    min-height: 56px;
    font-size: 1.15rem;
    background: var(--accent-soft);
    border-color: transparent;
    color: var(--accent);
  }

  form {
    display: flex;
    gap: 0.5rem;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 0 0.75rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--surface-2);
    font-size: 1rem;
  }
</style>
