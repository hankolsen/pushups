<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { codeFromHash, groupOwnerFromCode } from '#lib/groups.js';
  import { getGroups } from '#lib/groups.svelte.js';

  const groups = getGroups();

  const code = $derived(codeFromHash(page.url.hash));
  const owner = $derived(groupOwnerFromCode(code));
  const existing = $derived(owner ? groups.group(owner.id) : undefined);
  const name = $derived(owner ? groups.nameOf(owner.id) : null);

  let displayName = $state('');
  const needsName = $derived(groups.profileName === null);
  const canJoin = $derived(owner !== null && (!needsName || displayName.trim().length > 0));

  // Sync the group while this page is open, only to show its name. Leaving without joining deletes what arrived.
  $effect(() => {
    if (!owner || existing) return;
    return groups.evolu.useOwner(owner, { deleteWhenUnused: true });
  });

  $effect(() => {
    if (existing)
      void goto(resolve('/groups/[id]', { id: existing.ownerId }), { replaceState: true });
  });

  const join = async (event: SubmitEvent) => {
    event.preventDefault();
    if (!canJoin) return;
    if (needsName) groups.setName(displayName);
    const id = groups.join(code);
    if (id) await goto(resolve('/groups/[id]', { id }), { replaceState: true });
  };
</script>

<h1>Join a group</h1>

{#if owner}
  <form class="card" onsubmit={join} aria-busy={!name}>
    {#if name}
      <p>You're invited to <strong>{name}</strong>.</p>
    {:else}
      <p class="muted">You're invited to a group. Fetching its name…</p>
      <span class="skeleton" aria-hidden="true"></span>
    {/if}
    <p class="muted small-text">
      Members see your name and the pushups you log, day by day, and you see theirs. Anyone with the
      invite link can join and edit the group's numbers.
    </p>
    <p class="muted small-text">
      The invite key stays on this device. Only the group's encrypted data is fetched.
    </p>
    {#if needsName}
      <label class="field">
        Your display name
        <input
          type="text"
          maxlength="30"
          autocomplete="nickname"
          placeholder="e.g. Sam"
          bind:value={displayName}
        />
      </label>
    {/if}
    <button class="btn primary" type="submit" disabled={!canJoin}>Join group</button>
    <a class="btn" href={resolve('/groups')}>Not now</a>
  </form>
{:else}
  <p class="error" role="alert">This invite link isn't valid. Ask for a new one.</p>
  <a class="btn" href={resolve('/groups')}>Back to groups</a>
{/if}

<style>
  .error {
    color: var(--bad);
  }

  .skeleton {
    height: 40px;
    width: 60%;
    border-radius: var(--r-btn);
    background: var(--line);
  }

  @media (prefers-reduced-motion: no-preference) {
    .skeleton {
      background: linear-gradient(90deg, var(--line), var(--bg), var(--line)) 0 0 / 200% 100%;
      animation: shimmer 1.4s linear infinite;
    }
  }

  @keyframes shimmer {
    to {
      background-position: -200% 0;
    }
  }
</style>
