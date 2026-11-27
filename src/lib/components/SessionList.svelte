<script lang="ts">
  import type { SessionRow } from '#lib/evolu.js';
  import SessionItem from './SessionItem.svelte';

  let {
    sessions,
    showDate = false,
    empty = 'Nothing logged yet.',
  }: { sessions: readonly SessionRow[]; showDate?: boolean; empty?: string } = $props();
</script>

{#if sessions.length === 0}
  <p class="muted small-text">{empty}</p>
{:else}
  <ul>
    {#each sessions as session (session.id)}
      <li><SessionItem {session} {showDate} /></li>
    {/each}
  </ul>
{/if}

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li + li {
    border-top: 1px solid var(--border);
  }
</style>
