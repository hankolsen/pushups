<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { codeFromHash } from '#lib/groups.js';
  import { getGroups } from '#lib/groups.svelte.js';

  const groups = getGroups();

  const MAX_NAME = 30;

  let displayName = $state('');
  let groupName = $state('');
  let invite = $state('');

  const nameValid = $derived(displayName.trim().length > 0);
  const groupNameValid = $derived(groupName.trim().length > 0);
  const needsName = $derived(groups.profileName === null);

  const saveName = (event: SubmitEvent) => {
    event.preventDefault();
    if (!nameValid) return;
    groups.setName(displayName);
  };

  const create = async (event: SubmitEvent) => {
    event.preventDefault();
    if (!groupNameValid || needsName) return;
    const id = groups.create(groupName);
    groupName = '';
    await goto(resolve('/groups/[id]', { id }));
  };

  // Accepts a whole invite link or just its key.
  const openInvite = async (event: SubmitEvent) => {
    event.preventDefault();
    const text = invite.trim();
    const code = codeFromHash(text.includes('#') ? text.slice(text.indexOf('#')) : text);
    if (!code) return;
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() cannot carry the hash.
    await goto(`${resolve('/join')}#${code}`);
  };
</script>

<h1>Groups</h1>

<form class="card" onsubmit={saveName} aria-label="Your name">
  <h2>Your name</h2>
  <p class="muted small-text">Group members see this name, and the pushups you log, day by day.</p>
  <label class="field">
    Display name
    <input
      type="text"
      maxlength={MAX_NAME}
      autocomplete="nickname"
      placeholder={groups.profileName ?? 'e.g. Sam'}
      bind:value={displayName}
    />
  </label>
  <button
    class="btn"
    type="submit"
    disabled={!nameValid || displayName.trim() === groups.profileName}
  >
    {needsName ? 'Save name' : 'Change name'}
  </button>
  {#if !needsName}<p class="muted small-text">
      Showing as <strong>{groups.profileName}</strong>.
    </p>{/if}
</form>

{#if groups.groups.length > 0}
  <section class="card" aria-label="Your groups">
    <h2>Your groups</h2>
    <ul class="list">
      {#each groups.groups as group (group.id)}
        <li>
          <a href={resolve('/groups/[id]', { id: group.ownerId })}>
            {group.name ?? 'Loading group…'}
          </a>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<form class="card" onsubmit={create} aria-label="Create a group">
  <h2>Create a group</h2>
  <label class="field">
    Group name
    <input
      type="text"
      maxlength="60"
      placeholder="e.g. Office pushup club"
      bind:value={groupName}
    />
  </label>
  <button class="btn primary" type="submit" disabled={!groupNameValid || needsName}>
    Create group
  </button>
  {#if needsName}<p class="muted small-text">Pick your name above first.</p>{/if}
</form>

<form class="card" onsubmit={openInvite} aria-label="Join a group">
  <h2>Join a group</h2>
  <p class="muted small-text">Open the invite link you were sent, or paste it here.</p>
  <label class="field">
    Invite link
    <input
      type="text"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      bind:value={invite}
    />
  </label>
  <button class="btn" type="submit" disabled={!invite.trim()}>Continue</button>
</form>

<style>
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .list a {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-weight: 600;
    color: inherit;
    text-decoration: none;
  }
</style>
