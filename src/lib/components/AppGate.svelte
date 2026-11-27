<script lang="ts">
  import { evoluAppState } from '@evolu/svelte';
  import { untrack, type Snippet } from 'svelte';
  import type { App } from '#lib/evolu.js';
  import NoAccount from './NoAccount.svelte';
  import Shell from './Shell.svelte';

  const props: { app: App; children: Snippet } = $props();
  // The app never changes once it has opened.
  const app = untrack(() => props.app);
  const appState = evoluAppState(app);
</script>

<!-- The key remounts everything when the tab opens another account, so no state outlives its database. -->
{#if appState.state.type === 'Open'}
  {#key appState.state.evolu}
    <Shell {app} evolu={appState.state.evolu}>
      {@render props.children()}
    </Shell>
  {/key}
{:else if appState.state.type === 'None'}
  <NoAccount {app} />
{:else}
  <p class="opening">Opening…</p>
{/if}

<style>
  .opening {
    min-height: 100dvh;
    display: grid;
    place-content: center;
    color: var(--muted);
  }
</style>
