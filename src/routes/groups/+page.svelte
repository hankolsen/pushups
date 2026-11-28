<script lang="ts">
  import type { OwnerId } from '@evolu/common';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { formatOrdinal } from '#lib/format.js';
  import { codeFromHash } from '#lib/groups.js';
  import { getGroups } from '#lib/groups.svelte.js';
  import Icon from '#lib/components/Icon.svelte';

  const groups = getGroups();

  const MAX_NAME = 30;

  let displayName = $state('');
  let groupName = $state('');
  let invite = $state('');
  let editingName = $state(false);

  const nameValid = $derived(displayName.trim().length > 0);
  const groupNameValid = $derived(groupName.trim().length > 0);
  const needsName = $derived(groups.profileName === null);

  const saveName = (event: SubmitEvent) => {
    event.preventDefault();
    if (!nameValid) return;
    groups.setName(displayName);
    displayName = '';
    editingName = false;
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

  // Today's standings, which is all a group row shows.
  const glance = (ownerId: OwnerId) => {
    const standings = groups.standings(ownerId, 'today');
    const top = standings[0];
    const leads = top !== undefined && top.total > 0;
    const mine = standings.find((standing) => standing.memberId === groups.memberId);
    const members = standings.length;
    return {
      members: members === 1 ? '1 member' : `${members} members`,
      leader: !leads
        ? 'no one has logged today'
        : top.memberId === groups.memberId
          ? 'you lead today'
          : `${top.name} leads today`,
      rank: leads && mine ? mine.rank : null,
    };
  };
</script>

<header>
  <h1>Groups</h1>
  {#if !needsName}
    <p class="muted">
      Showing as <strong>{groups.profileName}</strong> ·
      <button class="link" type="button" onclick={() => (editingName = !editingName)}>
        {editingName ? 'Cancel' : 'Change name'}
      </button>
    </p>
  {/if}
</header>

{#if needsName || editingName}
  <form class={['card', { step: needsName }]} onsubmit={saveName} aria-label="Your name">
    <h2>{needsName ? 'Step 1 · Pick a name' : 'Change your name'}</h2>
    <p class="muted">
      Group members see this name and the pushups you log, day by day. Pick something you're happy
      for friends to see.
    </p>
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
      class={['btn', { primary: needsName }]}
      type="submit"
      disabled={!nameValid || displayName.trim() === groups.profileName}
    >
      Save name
    </button>
  </form>
{/if}

{#if groups.groups.length > 0}
  <section class="card" aria-label="Your groups">
    <h2>Your groups</h2>
    <ul class="list">
      {#each groups.groups as group (group.id)}
        {@const glanced = glance(group.ownerId)}
        <li>
          <a href={resolve('/groups/[id]', { id: group.ownerId })}>
            <span class="info">
              <strong>{group.name ?? 'Loading group…'}</strong>
              <span class="muted small-text">{glanced.members} · {glanced.leader}</span>
            </span>
            {#if glanced.rank !== null}
              <span class="rank">You're {formatOrdinal(glanced.rank)}</span>
            {/if}
            <Icon name="chevron-right" />
          </a>
        </li>
      {/each}
    </ul>
  </section>
{/if}

{#if needsName}
  <section class="card" aria-label="Create a group">
    <h2>Create a group</h2>
    <button class="btn" type="button" disabled>Create group</button>
    <p class="lock muted"><Icon name="lock" size={18} /> Pick your name above first.</p>
  </section>

  <section class="card" aria-label="Join a group">
    <h2>Join a group</h2>
    <button class="btn" type="button" disabled>Paste invite link</button>
    <p class="lock muted"><Icon name="lock" size={18} /> Pick your name above first.</p>
  </section>
{:else}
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
    <button class="btn primary" type="submit" disabled={!groupNameValid}>Create group</button>
  </form>

  <form class="card" onsubmit={openInvite} aria-label="Join a group">
    <h2>Join with an invite link</h2>
    <p class="muted">Open the link you were sent, or paste it here. Treat links as secrets.</p>
    <label class="field">
      Invite link
      <input
        type="text"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="https://…"
        bind:value={invite}
      />
    </label>
    <button class="btn" type="submit" disabled={!invite.trim()}>Continue</button>
  </form>
{/if}

<style>
  header {
    display: flex;
    flex-direction: column;
    gap: var(--s1);
  }

  .link {
    min-height: var(--tap);
    padding: 0 var(--s1);
    color: inherit;
    text-decoration: underline;
  }

  .card.step {
    border: 2px solid var(--acc);
  }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }

  .list a {
    display: flex;
    align-items: center;
    gap: var(--s3);
    min-height: 64px;
    padding: var(--s3);
    border-radius: var(--r-btn);
    background: var(--bg);
    border: 1px solid var(--line);
    color: inherit;
    text-decoration: none;
  }

  .info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    overflow-wrap: anywhere;
  }

  .rank {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    padding: 0 var(--s3);
    border: 1.5px solid var(--acc);
    border-radius: var(--r-pill);
    color: var(--acc-text);
    font-size: var(--t-small);
    font-weight: 700;
    white-space: nowrap;
  }

  .lock {
    display: flex;
    align-items: center;
    gap: var(--s2);
  }
</style>
