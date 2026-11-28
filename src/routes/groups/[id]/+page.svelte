<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { WINDOWS, type Window } from '#lib/domain/leaderboard.js';
  import { formatNumber } from '#lib/format.js';
  import { inviteUrl } from '#lib/groups.js';
  import { getGroups } from '#lib/groups.svelte.js';
  import { getStore } from '#lib/store.svelte.js';

  const groups = getGroups();
  const store = getStore();

  const group = $derived(groups.group(page.params.id ?? ''));

  let selected = $state<Window>('7d');
  let message = $state('');

  const standings = $derived(group ? groups.standings(group.ownerId, selected) : []);
  const link = $derived(group ? inviteUrl(group.code, resolve('/join')) : '');

  const invite = async () => {
    if (!group) return;
    const title = group.name ?? 'Pushups group';
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: `Join "${title}" and compare pushups with me.`,
          url: link,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    await navigator.clipboard.writeText(link);
    message = 'Invite link copied.';
    setTimeout(() => (message = ''), 3000);
  };

  const leave = async () => {
    if (!group) return;
    if (
      !confirm(
        `Leave ${group.name ?? 'this group'}? It disappears from all your devices. Others keep the pushups you already shared, and you can rejoin with the invite link.`,
      )
    )
      return;
    groups.leave(group);
    await goto(resolve('/groups'));
  };
</script>

{#if group}
  <header>
    <a class="back" href={resolve('/groups')}>‹ Groups</a>
    <h1>{group.name ?? 'Loading group…'}</h1>
  </header>

  <div class="chips" role="group" aria-label="Time window">
    {#each WINDOWS as option (option.id)}
      <button
        type="button"
        class={['chip', { on: selected === option.id }]}
        aria-pressed={selected === option.id}
        onclick={() => (selected = option.id)}
      >
        {option.label}
      </button>
    {/each}
  </div>

  <section class="card" aria-label="Toplist">
    <h2>Toplist</h2>
    {#if groups.profileName === null}
      <p class="muted small-text">
        You aren't sharing yet. <a href={resolve('/groups')}>Pick a name</a> so the others can see your
        pushups.
      </p>
    {/if}
    {#if standings.length === 0}
      <p class="muted">No one has shared pushups yet.</p>
    {:else}
      <ol class="toplist">
        {#each standings as standing (standing.memberId)}
          {@const you = standing.memberId === groups.memberId}
          <!-- Others' streaks come from totals only, so only yours can skip rest days. -->
          {@const streak = you ? store.stats.streaks.current : standing.streak}
          <li class={{ you }}>
            <span class="rank num">{standing.rank}</span>
            <span class="who">
              <strong>{standing.name}{you ? ' (you)' : ''}</strong>
              <span class="muted small-text">
                {#if streak > 0}{streak}-day streak ·
                {/if}{formatNumber(standing.today)} today
              </span>
            </span>
            <span class="total num">{formatNumber(standing.total)}</span>
          </li>
        {/each}
      </ol>
    {/if}
  </section>

  <section class="card" aria-label="Invite and leave">
    <h2>Invite</h2>
    <p class="muted small-text">
      Anyone with the invite link can join, see everyone's daily pushups and change them. Only send
      it to people you trust. Members can't be removed.
    </p>
    <button class="btn primary" onclick={invite}>Invite friends</button>
    {#if message}<p class="good" role="status">{message}</p>{/if}
    <button class="btn danger" onclick={leave}>Leave group</button>
  </section>
{:else}
  <h1>Group not found</h1>
  <p class="muted">
    This group isn't on this account. It may still be syncing, or you have left it.
  </p>
  <a class="btn" href={resolve('/groups')}>Back to groups</a>
{/if}

<style>
  header {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .back {
    color: var(--muted);
    text-decoration: none;
    font-size: 0.9rem;
  }

  .chips {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.35rem;
  }

  .chip {
    min-height: 44px;
    padding: 0 0.25rem;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-size: 0.75rem;
    font-weight: 700;
  }

  .chip.on {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-contrast);
  }

  .toplist {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .toplist li {
    display: grid;
    grid-template-columns: 2rem 1fr auto;
    align-items: center;
    gap: 0.5rem;
    padding: 0.6rem 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    border: 1px solid transparent;
  }

  .toplist li.you {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .rank {
    font-weight: 800;
    color: var(--muted);
    text-align: center;
  }

  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .total {
    font-size: 1.25rem;
    font-weight: 800;
  }

  .good {
    color: var(--good);
  }
</style>
