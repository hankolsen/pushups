<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { evoluAppState, ownerSyncStatusState } from '@evolu/svelte';
  import { untrack } from 'svelte';
  import { isDateString, periodOf, toDateString, yearOf } from '#lib/domain/dates.js';
  import { newSessions, parseImport, toCsv, toJson, type ParsedImport } from '#lib/exchange.js';
  import { resetAllData, restoreAccount, syncState } from '#lib/evolu.js';
  import {
    WEEKDAY_NAMES,
    WEEKDAY_ORDER,
    formatNumber,
    formatPeriod,
    formatRange,
  } from '#lib/format.js';
  import { getGroups } from '#lib/groups.svelte.js';
  import { pwa } from '#lib/pwa.svelte.js';
  import { getStore } from '#lib/store.svelte.js';

  const store = getStore();
  const groups = getGroups();

  // ---- Goal & rest days ----
  let goal = $state(untrack(() => String(store.settings.goal)));
  let year = $state(untrack(() => String(store.settings.year)));
  let mode = $state<'year' | 'custom'>(
    untrack(() => (store.settings.startDate ? 'custom' : 'year')),
  );
  let startDate = $state(untrack(() => store.settings.startDate ?? store.period.start));
  let restWeekdays = $state<number[]>(untrack(() => [...store.settings.restWeekdays]));

  const inRange = (value: number) => Number.isInteger(value) && value >= 2000 && value <= 2100;

  const goalNumber = $derived(Number(goal));
  const goalValid = $derived(
    Number.isInteger(goalNumber) && goalNumber >= 1 && goalNumber <= 1_000_000,
  );
  const custom = $derived(mode === 'custom');
  const periodValid = $derived(
    custom ? isDateString(startDate) && inRange(yearOf(startDate)) : inRange(Number(year)),
  );
  const formSettings = $derived({
    goal: goalNumber,
    year: custom && isDateString(startDate) ? yearOf(startDate) : Number(year),
    startDate: custom ? startDate : null,
    restWeekdays,
  });
  const periodHint = $derived(periodValid ? formatRange(periodOf(formSettings)) : '');
  const allRest = $derived(restWeekdays.length === 7);
  const dirty = $derived(
    goalNumber !== store.settings.goal ||
      formSettings.startDate !== store.settings.startDate ||
      (!custom && formSettings.year !== store.settings.year) ||
      [...restWeekdays].sort().join() !== [...store.settings.restWeekdays].sort().join(),
  );

  const toggleWeekday = (day: number) => {
    restWeekdays = restWeekdays.includes(day)
      ? restWeekdays.filter((d) => d !== day)
      : [...restWeekdays, day];
  };

  const saveSettings = (event: SubmitEvent) => {
    event.preventDefault();
    if (!goalValid || !periodValid || allRest) return;
    store.saveSettings({ ...formSettings, restWeekdays: [...restWeekdays] });
  };

  // ---- Backup ----
  const download = (filename: string, content: string, type: string) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const sortedSessions = $derived(
    [...store.sessions]
      .sort((a, b) =>
        a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1,
      )
      .map((session) => ({ date: session.date, count: session.count })),
  );

  const exportJson = () =>
    download(
      `pushups-${toDateString()}.json`,
      toJson({
        settings: { ...store.settings },
        sessions: sortedSessions,
        restDays: [...store.restDates].sort(),
      }),
      'application/json',
    );

  const exportCsv = () =>
    download(`pushups-${toDateString()}.csv`, toCsv(sortedSessions), 'text/csv');

  let preview = $state<
    (ParsedImport & { fresh: ReturnType<typeof newSessions>; filename: string }) | null
  >(null);
  let applySettings = $state(false);
  let importMessage = $state('');

  const chooseFile = async (event: Event & { currentTarget: HTMLInputElement }) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    importMessage = '';
    if (!file) return;
    const parsed = parseImport(await file.text());
    preview = {
      ...parsed,
      fresh: newSessions(sortedSessions, parsed.sessions),
      filename: file.name,
    };
    applySettings = false;
  };

  const runImport = () => {
    if (!preview) return;
    for (const session of preview.fresh) store.add(session.date, session.count);
    for (const date of preview.restDays) if (!store.isRestDate(date)) store.setRest(date, true);
    if (applySettings && preview.settings) store.saveSettings(preview.settings);
    importMessage = `Imported ${formatNumber(preview.fresh.length)} sessions.`;
    preview = null;
  };

  // ---- Account & sync ----
  const appState = evoluAppState(untrack(() => store.app));
  const sync = ownerSyncStatusState(
    untrack(() => store.evolu),
    syncState,
  );
  const syncLabel = $derived.by(() => {
    switch (sync.status.type) {
      case 'Synced':
        return 'Up to date';
      case 'Syncing':
        return 'Syncing…';
      case 'Disconnected':
        return 'Offline: changes will sync when you reconnect';
      case 'Error':
        return `Sync error: ${sync.status.error.type}`;
    }
  });

  let showPhrase = $state(false);
  let copied = $state(false);
  const phrase = $derived(store.evolu.appOwner.mnemonic);

  const copyPhrase = async () => {
    if (!phrase) return;
    await navigator.clipboard.writeText(phrase);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  };

  let restoreText = $state('');
  let restoreMessage = $state('');
  let restoring = $state(false);

  const restore = async () => {
    if (
      !confirm(
        'Restore from a recovery phrase? This opens that account on this device. Your current account stays listed below.',
      )
    )
      return;
    restoring = true;
    const result = await restoreAccount(store.app, restoreText);
    restoring = false;
    restoreMessage = result.ok ? '' : result.message;
    if (result.ok) restoreText = '';
  };

  const removeAccount = (id: (typeof appState.appOwners)[number]['id'], name: string | null) => {
    if (
      !confirm(
        `Remove ${name ?? 'this account'} from this device? Anything that hasn't synced is lost. You can restore it later with its recovery phrase.`,
      )
    )
      return;
    void store.app.remove(id);
  };

  // ---- Reset ----
  let confirmReset = $state(false);
  let resetting = $state(false);
  let resetError = $state('');

  const reset = async () => {
    if (
      !groups.canReachGroups() &&
      !confirm(
        "Your groups can't be reached right now, so they won't hear that you left. Members will keep seeing your totals. Erase anyway?",
      )
    )
      return;
    resetting = true;
    resetError = '';
    await groups.retractAll();
    const result = await resetAllData(store.app);
    if (result.ok) {
      await goto(resolve('/'));
    } else {
      resetting = false;
      resetError = result.message;
    }
  };
</script>

<h1>Settings</h1>

<form class="card" onsubmit={saveSettings} aria-label="Goal">
  <h2>Goal</h2>
  <label class="field">
    Pushups in the period
    <input type="number" inputmode="numeric" min="1" max="1000000" bind:value={goal} />
  </label>

  <fieldset>
    <legend class="muted small-text">Period</legend>
    <div class="chips modes">
      <button
        type="button"
        class={['chip', { on: !custom }]}
        aria-pressed={!custom}
        onclick={() => (mode = 'year')}
      >
        Calendar year
      </button>
      <button
        type="button"
        class={['chip', { on: custom }]}
        aria-pressed={custom}
        onclick={() => (mode = 'custom')}
      >
        Custom start date
      </button>
    </div>
    {#if custom}
      <label class="field">
        Start date
        <input type="date" min="2000-01-01" max="2100-12-31" bind:value={startDate} />
      </label>
    {:else}
      <label class="field">
        Year
        <input type="number" inputmode="numeric" min="2000" max="2100" bind:value={year} />
      </label>
    {/if}
    {#if periodHint}
      <p class="muted small-text">Runs {periodHint}.</p>
    {:else}
      <p class="error" role="alert">
        Pick a valid {custom ? 'start date' : 'year'} between 2000 and 2100.
      </p>
    {/if}
  </fieldset>

  <fieldset>
    <legend class="muted small-text">Weekly rest days</legend>
    <div class="chips">
      {#each WEEKDAY_ORDER as day (day)}
        {@const name = WEEKDAY_NAMES[day]}
        <button
          type="button"
          class={['chip', { on: restWeekdays.includes(day) }]}
          aria-pressed={restWeekdays.includes(day)}
          onclick={() => toggleWeekday(day)}
        >
          {name}
        </button>
      {/each}
    </div>
    <p class="muted small-text">
      Rest days don't get a daily target, so your remaining days carry a bit more. Pushups you do on
      them still count.
    </p>
    {#if allRest}<p class="error" role="alert">Keep at least one active day.</p>{/if}
  </fieldset>

  <button
    class="btn primary"
    type="submit"
    disabled={!dirty || !goalValid || !periodValid || allRest}
  >
    Save changes
  </button>
</form>

<section class="card" aria-label="Backup">
  <h2>Backup</h2>
  <p class="muted small-text">Export your sessions, or import a file exported from here.</p>
  <div class="row">
    <button class="btn" onclick={exportJson}>Export JSON</button>
    <button class="btn" onclick={exportCsv}>Export CSV</button>
  </div>
  <label class="btn file">
    Import JSON or CSV…
    <input type="file" accept=".json,.csv,application/json,text/csv" onchange={chooseFile} />
  </label>

  {#if importMessage}<p class="good" role="status">{importMessage}</p>{/if}

  {#if preview}
    <div class="preview" role="group" aria-label="Import preview">
      <p><strong>{preview.filename}</strong></p>
      <p>
        {formatNumber(preview.sessions.length)} sessions found,
        {formatNumber(preview.fresh.length)} new
        {#if preview.restDays.length > 0}, {preview.restDays.length} rest days{/if}.
      </p>
      {#if preview.problems.length > 0}
        <details>
          <summary class="error">{preview.problems.length} problems</summary>
          <ul>
            {#each preview.problems.slice(0, 20) as problem (problem)}
              <li class="small-text">{problem}</li>
            {/each}
          </ul>
        </details>
      {/if}
      {#if preview.settings}
        <label class="check">
          <input type="checkbox" bind:checked={applySettings} />
          Also use the file's goal ({formatNumber(preview.settings.goal)}) and period ({formatPeriod(
            periodOf(preview.settings),
          )})
        </label>
      {/if}
      <div class="row">
        <button
          class="btn primary"
          onclick={runImport}
          disabled={preview.fresh.length === 0 && preview.restDays.length === 0 && !applySettings}
        >
          Import
        </button>
        <button class="btn" onclick={() => (preview = null)}>Cancel</button>
      </div>
    </div>
  {/if}
</section>

<section class="card" aria-label="Sync and account">
  <h2>Sync</h2>
  <p class="small-text"><strong>{syncLabel}</strong></p>
  <p class="muted small-text">
    Your pushups live on this device and sync, end-to-end encrypted, to other devices that use the
    same recovery phrase. There is no password to remember, so keep the phrase safe.
  </p>

  <button class="btn" onclick={() => (showPhrase = !showPhrase)}>
    {showPhrase ? 'Hide' : 'Show'} recovery phrase
  </button>
  {#if showPhrase && phrase}
    <p class="phrase" data-testid="phrase">{phrase}</p>
    <button class="btn small" onclick={copyPhrase}>{copied ? 'Copied' : 'Copy'}</button>
  {/if}

  <label class="field">
    Restore on this device from a recovery phrase
    <textarea bind:value={restoreText} rows="2" placeholder="word1 word2 word3 …"></textarea>
  </label>
  {#if restoreMessage}<p class="error" role="alert">{restoreMessage}</p>{/if}
  <button class="btn" onclick={restore} disabled={!restoreText.trim() || restoring}>
    {restoring ? 'Restoring…' : 'Restore'}
  </button>

  {#if appState.appOwners.length > 1}
    <h2>Accounts on this device</h2>
    <ul class="accounts">
      {#each appState.appOwners as owner (owner.id)}
        {@const isOpen = owner.id === store.evolu.appOwner.id}
        <li>
          <span>{owner.name ?? 'Unnamed account'}{isOpen ? ' (open)' : ''}</span>
          {#if !isOpen}
            <button class="btn small" onclick={() => store.app.open(owner.id)}>Open</button>
          {/if}
          <button class="btn small danger" onclick={() => removeAccount(owner.id, owner.name)}>
            Remove
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

{#if pwa.canInstall}
  <section class="card" aria-label="Install">
    <h2>Install</h2>
    {#if pwa.canPrompt}
      <p class="muted small-text">
        Add Pushups to your home screen or desktop. It opens in its own window and works offline.
      </p>
      <button class="btn primary" onclick={() => pwa.install()}>Install app</button>
    {:else}
      <p class="muted small-text">
        To install Pushups, tap the Share button in your browser, then choose Add to Home Screen. It
        opens in its own window and works offline.
      </p>
    {/if}
  </section>
{/if}

<section class="card" aria-label="Reset">
  <h2>Reset</h2>
  <p class="muted small-text">
    Erase everything on this device and start over: pushups, goal, groups and every account listed
    here.
  </p>
  {#if confirmReset}
    <div class="preview" role="group" aria-label="Confirm reset">
      <p><strong>This can't be undone.</strong></p>
      <ul class="small-text">
        <li>Your pushups, goal and rest days are erased from this device.</li>
        <li>
          You leave all your groups. Your daily totals are removed from them, but members may keep
          copies.
        </li>
        <li>
          Other devices with your recovery phrase keep their data. Reset them too, or the old data
          stays there.
        </li>
        <li>
          You get a new recovery phrase. The old one still opens any copy left on the sync server.
        </li>
      </ul>
      <p class="small-text">Export a backup above first if you may want your sessions back.</p>
      {#if resetError}<p class="error" role="alert">{resetError}</p>{/if}
      <div class="row">
        <button class="btn danger" onclick={reset} disabled={resetting}>
          {resetting ? 'Erasing…' : 'Erase everything'}
        </button>
        <button class="btn" onclick={() => (confirmReset = false)} disabled={resetting}>
          Cancel
        </button>
      </div>
    </div>
  {:else}
    <button class="btn danger" onclick={() => (confirmReset = true)}>Erase all data…</button>
  {/if}
</section>

<style>
  .row {
    display: flex;
    gap: 0.75rem;
  }

  .row > :global(*) {
    flex: 1;
  }

  fieldset {
    border: 0;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  legend {
    padding: 0;
    margin-bottom: 0.35rem;
  }

  .chips {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 0.35rem;
  }

  .chips.modes {
    grid-template-columns: repeat(2, 1fr);
  }

  .chip {
    min-height: 44px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-size: 0.8rem;
    font-weight: 700;
  }

  .chip.on {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-contrast);
  }

  .file {
    position: relative;
    overflow: hidden;
  }

  .file input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }

  .preview {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    padding: 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }

  .check {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    font-size: 0.9rem;
  }

  .phrase {
    padding: 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font-family: ui-monospace, monospace;
    font-size: 0.9rem;
    overflow-wrap: anywhere;
    user-select: all;
  }

  .accounts {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .accounts li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .accounts span {
    flex: 1;
  }

  .error {
    color: var(--bad);
  }

  .good {
    color: var(--good);
  }
</style>
