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

<div class="dock">
  <div class="presets">
    {#each PUSHUP_PRESETS as count (count)}
      <button type="button" class="preset" onclick={() => onadd(count)}>+{count}</button>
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
    <button class="add" type="submit" disabled={!customValid}>Add</button>
  </form>
</div>

<style>
  .dock {
    position: fixed;
    inset: auto 0 0 0;
    /* Above the tab bar, or right on the keyboard when it is up and hides the tab bar. */
    bottom: max(var(--kb, 0px), calc(var(--tabbar) + env(safe-area-inset-bottom)));
    z-index: 9;
    max-width: var(--content-w);
    margin-inline: auto;
    padding: var(--s4);
    background: var(--card);
    border-top: 1px solid var(--line);
    border-radius: var(--r-sheet) var(--r-sheet) 0 0;
    box-shadow: var(--shadow-dock);
  }

  /* Matches the tab bar once the screen is wider than the app. */
  @media (min-width: 520px) {
    .dock {
      border-inline: 1px solid var(--line);
    }
  }

  .presets {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
  }

  .preset {
    min-height: var(--quick-h);
    border-radius: var(--r-quick);
    background: var(--acc);
    color: var(--acc-on);
    font-size: 26px;
    font-weight: 800;
    transition:
      transform var(--dur-fast),
      filter var(--dur-fast);
  }

  .preset:active {
    transform: scale(0.96);
    filter: brightness(0.9);
  }

  form {
    display: flex;
    gap: 10px;
    margin-top: 10px;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: var(--tap);
    padding: 0 14px;
    border-radius: var(--r-btn);
    border: 1px solid var(--line);
    background: var(--bg);
    color: var(--ink);
    font-size: var(--t-body);
  }

  .add {
    min-width: 96px;
    min-height: var(--tap);
    border-radius: var(--r-btn);
    border: 1px solid var(--line);
    background: var(--card);
    color: var(--ink);
    font-size: var(--t-body);
    font-weight: 700;
  }

  .add:disabled {
    background: var(--line);
    color: var(--mut);
    cursor: not-allowed;
  }
</style>
