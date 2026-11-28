<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { WINDOWS, type Window } from '#lib/domain/leaderboard.js';
  import { formatNumber } from '#lib/format.js';
  import { inviteUrl } from '#lib/groups.js';
  import { getGroups } from '#lib/groups.svelte.js';
  import { getStore } from '#lib/store.svelte.js';
  import Icon from '#lib/components/Icon.svelte';

  const groups = getGroups();
  const store = getStore();

  const group = $derived(groups.group(page.params.id ?? ''));

  let selected = $state<Window>('7d');
  let message = $state('');

  const standings = $derived(group ? groups.standings(group.ownerId, selected) : []);

  const TITLES: Record<Window, string> = {
    today: 'Today',
    '7d': 'Last 7 days',
    '30d': 'Last 30 days',
    year: 'This year',
    all: 'All time',
  };

  // Members who share a rank are tied and show "=n".
  const tiedRanks = $derived(
    standings
      .filter((one, index) => standings.some((other, i) => i !== index && other.rank === one.rank))
      .map((one) => one.rank),
  );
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
        {#if selected === option.id}<Icon name="check" size={18} />{/if}
        {option.label}
      </button>
    {/each}
  </div>

  <section class="card" aria-label="Toplist">
    <h2>Toplist · {TITLES[selected]}</h2>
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
          {@const tied = tiedRanks.includes(standing.rank)}
          <!-- Others' streaks come from totals only, so only yours can skip rest days. -->
          {@const streak = you ? store.stats.streaks.current : standing.streak}
          <li class={{ you }}>
            <span class={['rank', 'num', { first: standing.rank === 1 }]}>
              {tied ? `=${standing.rank}` : standing.rank}
            </span>
            <span class="who">
              <span class="name">
                <strong>{standing.name}</strong>
                {#if you}<span class="tag">YOU</span>{/if}
              </span>
              <span class="muted small-text sub">
                {#if streak > 0}
                  <Icon name="flame" size={14} />{streak}-day<span class="sr-only"> streak</span> ·
                {/if}
                {formatNumber(standing.today)} today
              </span>
            </span>
            <span class="total num">{formatNumber(standing.total)}</span>
          </li>
        {/each}
      </ol>
      {#if tiedRanks.length > 0}
        <p class="muted small-text">
          "=3" means tied on total. Ties are ordered by streak, then name.
        </p>
      {/if}
    {/if}
  </section>

  <section class="card" aria-label="Invite and leave">
    <h2 class="secret"><Icon name="lock" size={20} /> The invite link is a secret</h2>
    <p class="muted">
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
    gap: var(--s1);
  }

  .back {
    display: inline-flex;
    align-items: center;
    min-height: var(--tap);
    color: var(--mut);
    text-decoration: none;
  }

  .chips {
    display: flex;
    gap: var(--s2);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    padding-bottom: var(--s2);
  }

  .chip {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: var(--s1);
    min-height: var(--tap);
    padding: 0 var(--s4);
    border-radius: var(--r-pill);
    background: var(--card);
    border: 1px solid var(--line);
    font-weight: 700;
    white-space: nowrap;
  }

  .chip.on {
    background: var(--acc);
    border-color: var(--acc);
    color: var(--acc-on);
  }

  .toplist {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s1);
  }

  .toplist li {
    display: grid;
    grid-template-columns: 36px 1fr auto;
    align-items: center;
    gap: var(--s3);
    min-height: 64px;
    padding: 0 var(--s3);
    border: 2px solid transparent;
    border-bottom-color: var(--line);
    border-radius: var(--r-btn);
  }

  .toplist li.you {
    border-color: var(--acc);
    background: var(--soft);
  }

  .rank {
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--bg);
    font-weight: 800;
  }

  .rank.first {
    background: var(--acc);
    color: var(--acc-on);
  }

  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .name {
    display: flex;
    align-items: center;
    gap: var(--s2);
  }

  .tag {
    flex-shrink: 0;
    padding: 0 var(--s2);
    border: 1.5px solid var(--acc);
    border-radius: var(--r-pill);
    color: var(--acc-text);
    font-size: var(--t-label);
    font-weight: 700;
    letter-spacing: 0.04em;
  }

  .sub {
    display: flex;
    align-items: center;
    gap: var(--s1);
  }

  .total {
    font-size: 22px;
    font-weight: 800;
  }

  .secret {
    display: flex;
    align-items: center;
    gap: var(--s2);
    font-size: 18px;
    letter-spacing: normal;
    text-transform: none;
    color: var(--warn);
  }

  .btn.danger {
    background: var(--card);
    border: 1.5px solid var(--bad);
  }

  .good {
    color: var(--good);
  }
</style>
