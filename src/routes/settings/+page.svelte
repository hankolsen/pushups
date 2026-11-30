<script lang="ts">
  import { goto, replaceState } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { evoluAppState, ownerSyncStatusState } from '@evolu/svelte';
  import { onMount, untrack } from 'svelte';
  import { periodOf, toDateString, type DateString } from '#lib/domain/dates.js';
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
  import { celebration } from '#lib/celebration.svelte.js';
  import { onboarding } from '#lib/onboarding.svelte.js';
  import { getStore } from '#lib/store.svelte.js';
  import GoalEditor from '#lib/components/GoalEditor.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import PeriodEditor from '#lib/components/PeriodEditor.svelte';
  import Sheet from '#lib/components/Sheet.svelte';

  const store = getStore();
  const groups = getGroups();

  // ---- Goal & rest days ----
  // "Set a new goal" on the goal-reached screen links here with ?edit=goal.
  let sheet = $state<'goal' | 'period' | null>(
    untrack(() => (page.url.searchParams.get('edit') === 'goal' ? 'goal' : null)),
  );
  onMount(() => {
    if (page.url.searchParams.has('edit')) void replaceState(resolve('/settings'), {});
  });
  let restWeekdays = $state<number[]>(untrack(() => [...store.settings.restWeekdays]));

  const allRest = $derived(restWeekdays.length === 7);
  const restDirty = $derived(
    [...restWeekdays].sort().join() !== [...store.settings.restWeekdays].sort().join(),
  );

  const toggleWeekday = (day: number) => {
    restWeekdays = restWeekdays.includes(day)
      ? restWeekdays.filter((d) => d !== day)
      : [...restWeekdays, day];
  };

  // The goal and the period save from their own sheets, so each starts from what is saved.
  const saveRestDays = () => {
    if (allRest) return;
    store.saveSettings({ ...store.settings, restWeekdays: [...restWeekdays] });
  };

  const saveGoal = (goal: number) => {
    store.saveSettings({ ...store.settings, goal });
    sheet = null;
  };

  const savePeriod = (period: { year: number; startDate: DateString | null }) => {
    store.saveSettings({ ...store.settings, ...period });
    sheet = null;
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

  // The phrase hides again on its own. Leaving the page resets it too.
  $effect(() => {
    if (!showPhrase) return;
    const timer = setTimeout(() => (showPhrase = false), 30_000);
    return () => clearTimeout(timer);
  });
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
  let eraseText = $state('');
  const canErase = $derived(eraseText.trim() === 'ERASE');

  const openSheet = () => {
    eraseText = '';
    resetError = '';
    confirmReset = true;
  };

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
      onboarding.reset();
      celebration.reset();
      await goto(resolve('/'));
    } else {
      resetting = false;
      resetError = result.message;
    }
  };
</script>

<h1>Settings</h1>

<section class="group" aria-labelledby="goal-heading">
  <h2 id="goal-heading">Goal</h2>
  <div class="card list">
    <button
      type="button"
      class={['row-link', { active: sheet === 'goal' }]}
      aria-haspopup="dialog"
      onclick={() => (sheet = 'goal')}
    >
      <span>Pushups in the period</span>
      <span class="value num">
        {formatNumber(store.settings.goal)}
        <Icon name="chevron-right" size={20} />
      </span>
    </button>
    <button
      type="button"
      class={['row-link', { active: sheet === 'period' }]}
      aria-haspopup="dialog"
      onclick={() => (sheet = 'period')}
    >
      <span>Period</span>
      <span class="value">{formatRange(store.period)} <Icon name="chevron-right" size={20} /></span>
    </button>

    <fieldset>
      <legend>Weekly rest days</legend>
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
        Rest days don't get a daily target, so your remaining days carry a bit more. Pushups you do
        on them still count.
      </p>
      {#if allRest}<p class="error" role="alert">Keep at least one active day.</p>{/if}
      {#if restDirty}
        <button class="btn primary" type="button" onclick={saveRestDays} disabled={allRest}>
          Save rest days
        </button>
      {/if}
    </fieldset>
  </div>
</section>

<Sheet open={sheet === 'goal'} title="Pushups in the period" onclose={() => (sheet = null)}>
  <GoalEditor value={store.settings.goal} onsave={saveGoal} onclose={() => (sheet = null)} />
</Sheet>

<Sheet open={sheet === 'period'} title="Period" onclose={() => (sheet = null)}>
  <PeriodEditor
    value={{ year: store.settings.year, startDate: store.settings.startDate }}
    onsave={savePeriod}
    onclose={() => (sheet = null)}
  />
</Sheet>

<section class="group" aria-labelledby="data-heading">
  <h2 id="data-heading">Your data</h2>
  <div class="card">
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
  </div>
  <p class="muted small-text note">
    <strong class="sync-label">{syncLabel}</strong>
    Data lives on this device and syncs end-to-end encrypted. Nothing is tracked.
  </p>
</section>

<section class="group" aria-labelledby="phrase-heading">
  <h2 id="phrase-heading">Recovery phrase</h2>
  <div class="card">
    <h3 class="notice">
      <Icon name="lock" size={20} /> Anyone with this phrase can read your data
    </h3>
    <p class="muted">There is no password reset. Write it down; don't screenshot it.</p>
    <p class="muted small-text">
      Your pushups live on this device and sync, end-to-end encrypted, to other devices that use the
      same recovery phrase. There is no password to remember, so keep the phrase safe.
    </p>

    {#if showPhrase && phrase}
      <p class="phrase" data-testid="phrase">{phrase}</p>
    {:else}
      <p class="phrase masked">
        <span aria-hidden="true">•••• •••• •••• •••• ••••</span>
        <span class="sr-only">Recovery phrase hidden</span>
      </p>
    {/if}
    <div class="row">
      <button class="btn" onclick={() => (showPhrase = !showPhrase)}>
        {showPhrase ? 'Hide phrase' : 'Show phrase'}
      </button>
      <button class="btn primary" onclick={copyPhrase} disabled={!phrase}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
    <p class="muted small-text">
      The phrase hides again after 30 seconds or when you leave this page. Copying puts it on your
      clipboard, so paste it somewhere safe and clear the clipboard afterwards.
    </p>
  </div>

  <div class="card">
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
              <button class="btn" onclick={() => store.app.open(owner.id)}>Open</button>
            {/if}
            <button class="btn danger" onclick={() => removeAccount(owner.id, owner.name)}>
              Remove
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</section>

{#if !pwa.installed}
  <section class="group" aria-labelledby="install-heading">
    <h2 id="install-heading">Install</h2>
    <div class="card">
      {#if pwa.canPrompt}
        <p class="muted small-text">
          Add Pushups to your home screen or desktop. It opens in its own window and works offline.
        </p>
        <button class="btn primary" onclick={() => pwa.install()}>Install app</button>
      {:else if pwa.ios}
        <p class="muted small-text">
          To install Pushups, tap the Share button in your browser, then choose Add to Home Screen.
          It opens in its own window and works offline.
        </p>
      {:else}
        <p class="muted small-text">
          To install Pushups, open your browser's menu and choose Install app or Add to Home Screen.
          It opens in its own window and works offline.
        </p>
      {/if}
    </div>
  </section>
{/if}

<section class="group" aria-labelledby="intro-heading">
  <h2 id="intro-heading">About</h2>
  <div class="card list">
    <button type="button" class="row-link" onclick={() => onboarding.show()}>
      <span>Show the intro</span>
      <span class="value"><Icon name="chevron-right" size={20} /></span>
    </button>
  </div>
</section>

<section class="card danger-zone" aria-labelledby="danger-heading">
  <h2 id="danger-heading" class="danger-title">Danger zone</h2>
  <p class="muted">Erases pushups, goal, groups and every account on this device. Export first.</p>
  <button class="btn danger" onclick={openSheet}>Erase all data…</button>
</section>

<Sheet
  open={confirmReset}
  title="Erase everything on this device?"
  danger
  showClose={false}
  locked={resetting}
  onclose={() => (confirmReset = false)}
>
  <p>
    This removes your pushups, goal, groups and every account listed here. <strong>
      It can't be undone.
    </strong>
    Your recovery phrase is the only way back to synced data, so make sure you have it.
  </p>
  <ul class="small-text">
    <li>Your pushups, goal and rest days are erased from this device.</li>
    <li>
      You leave all your groups. Your daily totals are removed from them, but members may keep
      copies.
    </li>
    <li>
      Other devices with your recovery phrase keep their data. Reset them too, or the old data stays
      there.
    </li>
    <li>
      You get a new recovery phrase. The old one still opens any copy left on the sync server.
    </li>
  </ul>
  <button class="btn" onclick={exportJson}>Export a backup first</button>
  <label class="field">
    Type ERASE to confirm
    <input
      type="text"
      autocomplete="off"
      autocapitalize="characters"
      spellcheck="false"
      placeholder="ERASE"
      bind:value={eraseText}
    />
  </label>
  {#if resetError}<p class="error" role="alert">{resetError}</p>{/if}
  <!-- Inside a dialog, where showModal() honours it. -->
  <!-- svelte-ignore a11y_autofocus -->
  <button class="btn primary" onclick={() => (confirmReset = false)} disabled={resetting} autofocus>
    Keep my data
  </button>
  <button class="btn erase" onclick={reset} disabled={!canErase || resetting}>
    {resetting ? 'Erasing…' : canErase ? 'Erase everything' : 'Erase all data (type ERASE first)'}
  </button>
</Sheet>

<style>
  .group {
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }

  .note {
    padding-inline: var(--s1);
  }

  .sync-label {
    display: block;
  }

  .list {
    gap: 0;
  }

  .row-link {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s3);
    width: 100%;
    min-height: 56px;
    padding: 0 var(--s3);
    border-radius: var(--r-btn);
    border-bottom: 1px solid var(--line);
    text-align: left;
  }

  .row-link.active {
    background: var(--soft);
  }

  .value {
    display: inline-flex;
    align-items: center;
    gap: var(--s1);
    text-align: right;
    color: var(--mut);
  }

  .row {
    display: flex;
    gap: var(--s3);
  }

  .row > :global(*) {
    flex: 1;
  }

  fieldset {
    border: 0;
    padding: var(--s3) var(--s3) 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }

  legend {
    padding: 0;
    margin-bottom: var(--s1);
  }

  .chips {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: var(--s1);
  }

  .chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--s1);
    min-height: var(--tap);
    border-radius: var(--r-btn);
    background: var(--card);
    border: 1px solid var(--line);
    font-size: var(--t-small);
    font-weight: 700;
  }

  .chip.on {
    background: var(--acc);
    border-color: var(--acc);
    color: var(--acc-on);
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
    gap: var(--s3);
    padding: var(--s3);
    border-radius: var(--r-btn);
    background: var(--bg);
  }

  .check {
    display: flex;
    gap: var(--s2);
    align-items: flex-start;
    font-size: var(--t-small);
  }

  .notice,
  .danger-title {
    display: flex;
    align-items: center;
    gap: var(--s2);
    font-size: 18px;
    letter-spacing: normal;
    text-transform: none;
  }

  .notice {
    color: var(--warn);
  }

  .danger-title {
    color: var(--bad);
  }

  .phrase {
    padding: var(--s4);
    border: 1.5px dashed var(--line);
    border-radius: var(--r-btn);
    font-family: ui-monospace, monospace;
    overflow-wrap: anywhere;
    user-select: all;
  }

  .phrase.masked {
    text-align: center;
    letter-spacing: 0.1em;
    user-select: none;
  }

  .accounts {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }

  .accounts li {
    display: flex;
    align-items: center;
    gap: var(--s2);
  }

  .accounts span {
    flex: 1;
  }

  .btn.danger {
    background: var(--card);
    border: 1.5px solid var(--bad);
  }

  .danger-zone {
    border: 2px solid var(--bad);
  }

  .erase:not(:disabled) {
    background: var(--bad);
    border-color: var(--bad);
    color: var(--bg);
  }

  .erase:disabled {
    background: transparent;
    border: 1.5px dashed var(--line);
    color: var(--mut);
    opacity: 1;
  }

  .error {
    color: var(--bad);
  }

  .good {
    color: var(--good);
  }
</style>
