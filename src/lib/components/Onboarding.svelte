<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { onboarding } from '#lib/onboarding.svelte.js';
  import { pwa } from '#lib/pwa.svelte.js';
  import ProgressRing from './ProgressRing.svelte';

  const basePanels = [
    {
      title: 'Log a set in two taps',
      text: "Pushups tracks your pushups toward a yearly goal and tells you if you're on pace. Everything works offline and lives on this device. No account, no tracking.",
    },
    {
      title: 'Your year, your dates',
      text: "The goal doesn't have to follow the calendar year. Start on any day, set your own number, and choose weekly rest days. You can change it later in Settings.",
    },
    {
      title: 'Compare with friends',
      text: "Create a group and send an invite link to compare daily totals on a toplist. Anyone with the link can join, see everyone's daily totals and change them. Members can't be removed, so only share it with people you trust.",
    },
  ];

  // Last, so the art below can key off its index. Skipped once the app is installed.
  const installPanel = {
    title: 'Keep it on your home screen',
    text: 'Install Pushups to open it like any other app, even offline. Settings has the steps for your browser.',
  };
  const panels = $derived(pwa.installed ? basePanels : [...basePanels, installPanel]);

  const panel = $derived(panels[onboarding.step]);
  const last = $derived(onboarding.step === panels.length - 1);

  const showModal: Attachment<HTMLDialogElement> = (dialog) => {
    dialog.showModal();
  };
</script>

{#if onboarding.open}
  <dialog
    class="intro"
    aria-labelledby="intro-title"
    {@attach showModal}
    onclose={() => onboarding.finish()}
  >
    <div class="inner">
      <div class="top">
        {#if !last}
          <button class="skip" type="button" onclick={() => onboarding.finish()}>Skip</button>
        {/if}
      </div>

      <div class="body" aria-live="polite">
        <div class="art" aria-hidden="true">
          {#if onboarding.step === 0}
            <ProgressRing value={35} max={47} size={170} stroke={18}>
              <span class="count num">35</span>
            </ProgressRing>
          {:else if onboarding.step === 1}
            <svg width="180" height="150" viewBox="0 0 180 150">
              <rect x="1" y="1" width="178" height="148" rx="24" class="card" />
              <path d="M1 36V25a24 24 0 0 1 24-24h130a24 24 0 0 1 24 24v11Z" class="head" />
              {#each [56, 80, 104] as y, row (y)}
                {#each [0, 1, 2, 3, 4, 5, 6] as col (col)}
                  <rect
                    x={14 + col * 23}
                    {y}
                    width="16"
                    height="16"
                    rx="4"
                    class={[
                      'cell',
                      {
                        plain: row === 0,
                        mark: (row === 1 && col === 2) || (row === 2 && col === 5),
                      },
                    ]}
                  />
                {/each}
              {/each}
            </svg>
          {:else if onboarding.step === 2}
            <svg width="180" height="150" viewBox="0 0 180 150">
              <path d="M90 32 35 112h110Z" class="links" />
              <circle cx="90" cy="32" r="26" class="node" />
              <circle cx="35" cy="112" r="26" class="node" />
              <circle cx="145" cy="112" r="26" class="node" />
            </svg>
          {:else}
            <svg width="180" height="150" viewBox="0 0 180 150">
              <rect x="55" y="5" width="70" height="140" rx="16" class="card" />
              <circle cx="90" cy="75" r="22" class="node" />
              <path d="M90 65v20M80 75h20" class="links plus" />
            </svg>
          {/if}
        </div>
        <h2 id="intro-title">{panel.title}</h2>
        <p class="muted">{panel.text}</p>
      </div>

      <div class="bottom">
        <div class="dots" aria-hidden="true">
          {#each panels as { title }, i (title)}
            <span class={['dot', { on: i === onboarding.step }]}></span>
          {/each}
        </div>
        <p class="sr-only">Step {onboarding.step + 1} of {panels.length}</p>
        <button
          class="btn primary next"
          type="button"
          onclick={() => (last ? onboarding.finish() : onboarding.next())}
        >
          {last ? 'Get started' : 'Next'}
        </button>
      </div>
    </div>
  </dialog>
{/if}

<style>
  .intro {
    width: 100%;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: var(--bg);
    color: var(--ink);
  }

  .inner {
    max-width: var(--content-w);
    height: 100%;
    margin-inline: auto;
    padding: calc(var(--s4) + env(safe-area-inset-top)) var(--s4)
      calc(var(--s4) + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
  }

  .top {
    display: flex;
    justify-content: flex-end;
    min-height: var(--tap);
  }

  .skip {
    min-height: var(--tap);
    padding: 0 var(--s3);
    font-weight: 700;
    color: var(--mut);
  }

  .body {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--s4);
    text-align: center;
  }

  .art {
    display: grid;
    place-items: center;
    height: 170px;
    margin-bottom: var(--s6);
  }

  .count {
    font-size: 56px;
    font-weight: 800;
    letter-spacing: -0.03em;
  }

  h2 {
    font-size: var(--t-title);
    font-weight: 800;
    letter-spacing: -0.02em;
    text-transform: none;
    color: var(--ink);
  }

  .body p {
    max-width: 34ch;
    font-size: 1.125rem;
  }

  .bottom {
    display: flex;
    flex-direction: column;
    gap: var(--s4);
  }

  .dots {
    display: flex;
    justify-content: center;
    gap: var(--s2);
  }

  .dot {
    width: 10px;
    height: 10px;
    border-radius: var(--r-pill);
    background: var(--line);
  }

  .dot.on {
    width: 24px;
    background: var(--acc);
  }

  .next {
    min-height: 56px;
    border-radius: var(--r-quick);
    font-size: 18px;
  }

  .card {
    fill: var(--card);
    stroke: var(--line);
    stroke-width: 2;
  }

  .head {
    fill: var(--acc);
  }

  .cell {
    fill: var(--soft);
  }

  .cell.plain {
    fill: var(--line);
  }

  .cell.mark {
    stroke: var(--acc);
    stroke-width: 3;
  }

  .links {
    fill: none;
    stroke: var(--line);
    stroke-width: 4;
    stroke-linejoin: round;
  }

  .plus {
    stroke: var(--acc);
    stroke-linecap: round;
  }

  .node {
    fill: var(--card);
    stroke: var(--acc);
    stroke-width: 4;
  }
</style>
