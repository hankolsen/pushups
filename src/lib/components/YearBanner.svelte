<script lang="ts">
  import { periodContaining, yearOf } from '#lib/domain/dates.js';
  import { formatPeriod } from '#lib/format.js';
  import { getStore } from '#lib/store.svelte.js';

  const store = getStore();

  const custom = $derived(store.settings.startDate !== null);
  const currentYear = $derived(yearOf(store.today));
  const next = $derived(periodContaining(store.period, store.today));
  const outdated = $derived(
    custom ? store.today > store.period.end : store.settings.year !== currentYear,
  );

  const startNext = () =>
    store.saveSettings(
      custom
        ? { ...store.settings, startDate: next.start }
        : { ...store.settings, year: currentYear },
    );
</script>

{#if outdated}
  <div class="banner" role="status">
    {#if custom}
      <p>
        Your tracker is set to <strong>{formatPeriod(store.period)}</strong>. That period is over.
        Start {formatPeriod(next)}?
      </p>
      <button class="btn primary small" onclick={startNext}>Start next</button>
    {:else}
      <p>
        Your tracker is set to <strong>{store.settings.year}</strong>.
        {store.settings.year < currentYear
          ? `That year is over. Start ${currentYear}?`
          : `Switch to ${currentYear}?`}
      </p>
      <button class="btn primary small" onclick={startNext}>Start {currentYear}</button>
    {/if}
  </div>
{/if}

<style>
  .banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border-radius: var(--radius);
    background: var(--accent-soft);
    font-size: 0.9rem;
  }
</style>
