# Pushups redesign: handoff

Visual and interaction redesign only. **Do not change behaviour or numbers** (goal, plan, targets, forecast, streaks). Read values from the existing stores; only change markup, CSS and presentation. Svelte 5, plain scoped CSS, custom properties from `tokens.css`. No UI framework, no Tailwind, no web fonts, no chart library (charts stay hand-built SVG).

## Principles
1. Logging is the primary action: big, thumb-reachable, bottom dock on Today.
2. Status is never colour alone: icon plus word plus colour.
3. Motion is optional: everything must work with `prefers-reduced-motion: reduce` (tokens set durations to 0).
4. Privacy is a feature. Keep every existing warning (invite link is a secret, anyone in a group can see and change daily numbers, members can't be removed, recovery phrase has no reset). Do not shorten or hide them.
5. AA contrast in both themes, 44px minimum targets, visible focus (`--focus`).

## Why orange stays
The accent `#f0561d` is distinctive and already the brand. Only the light-mode value changes, because it is about 3.5:1 on white. Use `--acc` for fills (with `--acc-on` text at 18px+ bold) and `--acc-text` for small orange text.

## Screens
**Today** (top to bottom): header (title, date, streak pill with milestone ring toward 7, 30, 100 days); hero ring on the page background (not in a card); one guidance line; compact goal strip (range label, total / goal, status pill, bar with plan marker); undo toast; fixed bottom dock with four 72px quick-add buttons (+5 +10 +15 +20) and a custom amount field plus Add; tab bar. Sessions list moves to History, with a short "today's sessions" summary allowed on Today if space allows.

**Progress**: status pill in header; forecast headline plus cumulative chart; 30-day bars; year heatmap. Chart rules:
- Actual: solid `--acc`, 4px. Plan: dashed `--blue`, 2px. Forecast: dotted `--acc`, 3px round caps.
- Shade the gap between actual and plan with `--warn` at 25% opacity when behind, `--good` when ahead, and label it in words ("−840 vs plan").
- Direct labels on the chart (Goal line, gap label) plus a legend with line samples.
- Bars: solid when target met, outlined (soft fill + accent stroke) when missed, small dot for rest days. Dashed target line labelled.
- Heatmap: 4 intensity steps (`.3 .55 .8 1` opacity of `--acc`) plus a `--line` empty cell, "Less / More" legend, `role="img"` with a summary label.
- Provide text equivalents (aria-label) with the key numbers.

**Groups**: first visit shows only "Pick a name" active; Create and Join are disabled with an inline lock and "Pick your name above first". After that: group rows with member count and your rank, then Create, then Join by link. Detail: chip row (Today, 7 days, 30 days, This year, All time; selected chip is filled and has a check), toplist, invite card with lock icon and the unchanged warning, Leave group (destructive outline).

**Toplist row**: 64px; rank in a 36px circle (rank 1 filled `--acc`); name; sub line "streak · N today"; total at right 22px bold. Current user: `--soft` background, 2px `--acc` outline and a "YOU" text tag. Ties: show `=3` for every tied row, order ties by name. Empty: "No one has logged yet today."

**History**: backfill form, Rest day button, per-day cards with sessions and 44px Edit buttons, dashed rest-day row with Undo ("Doesn't break your streak", keep only if that matches current behaviour; verify before shipping the sentence).

**Settings** (grouped): Goal (number, period, rest days), Your data (export, import with preview), Recovery phrase, Install, Danger zone last, visually separate (2px `--bad` outline).
- Recovery phrase: masked by default. **Show phrase** is a tap toggle that re-masks after 30 s or on leaving the page. **Copy** is a normal button; the note says to paste it somewhere safe and clear the clipboard. Keep the warning that anyone with the phrase can read the data.
- Erase: opens a bottom sheet (`role="dialog"`): what is erased, cannot be undone, "Export a backup first", type `ERASE` to enable the destructive button. "Keep my data" is the primary button.

**Onboarding** (3 panels, Skip on 1 and 2): (1) log a set in two taps, offline, no account, no tracking; (2) custom start date, own goal, rest days; (3) groups and the invite-link secret. Show on first launch only; re-openable from Settings.

**States**: offline banner ("saved on this device, will sync later", warn, icon); sync error (bad, icon, Retry, "nothing is lost"); loading join page ("Fetching its name…" with skeleton, `aria-busy`); first launch Today (dashed empty ring, "Your first set starts here").

## Moments (all subtle, all disabled under reduced motion)
- Add: ring fill transitions over `--dur-ring`; the number counts up only if motion allowed.
- Daily target hit: ring turns `--good`, check badge appears.
- Goal reached: one-time card with total and dates.
- Streak milestones 7, 30, 100: streak ring fills, flame briefly swaps for a check. No confetti.

## Components

| Component | Default | Pressed | Disabled | Empty | Complete |
|---|---|---|---|---|---|
| Ring | `--acc` arc | n/a | n/a | dashed track, "0" | `--good` arc + check |
| Quick-add | `--acc` fill, 72px | scale .96, brightness .9, `--dur-fast` | `--line` fill, `--mut` text | n/a | n/a |
| Status pill | icon + word, 32px, 1.5px outline in status colour, ink or status text | n/a | n/a | n/a | flag icon, `--good` |
| Toplist row | see above | background `--bg` | n/a | message | n/a |
| Toast | `--ink` background, `--bg` text, 6 s, `role="status"`, pause on focus | n/a | n/a | n/a | n/a |
| Tab bar | tinted pill + accent label + `aria-current` | grey pill | n/a | n/a | n/a |

Status pill mapping: Ahead (arrow up, good), On track (check, good), Behind (arrow down, warn), Complete (flag, good), Missed (x, bad).

## Starter code

`src/lib/components/ProgressRing.svelte` (values come from the existing store; no maths changes):

```svelte
<script lang="ts">
  let { done, target }: { done: number; target: number } = $props();
  const R = 96;
  const C = 2 * Math.PI * R;
  const ratio = $derived(target > 0 ? Math.min(done / target, 1) : 0);
  const complete = $derived(target > 0 && done >= target);
</script>

<svg viewBox="0 0 240 240" width="240" height="240" role="img"
     aria-label={`${done} of ${target} pushups today${complete ? ', target hit' : ''}`}>
  <circle cx="120" cy="120" r={R} class="track" class:empty={done === 0} />
  <circle cx="120" cy="120" r={R} class="arc" class:complete
          stroke-dasharray={`${C * ratio} ${C}`} transform="rotate(-90 120 120)" />
  <text x="120" y="132" class="big">{done}</text>
  <text x="120" y="160" class="sub">{complete ? `of ${target} · target hit` : `of ${target}`}</text>
  {#if complete}
    <circle cx="204" cy="36" r="20" class="badge" />
    <path d="M195 36l6 6 12-13" class="tick" />
  {/if}
</svg>

<style>
  svg { display: block; margin: 0 auto; }
  circle { fill: none; stroke-width: 20; }
  .track { stroke: var(--line); }
  .track.empty { stroke-dasharray: 6 8; }
  .arc { stroke: var(--acc); stroke-linecap: round; transition: stroke-dasharray var(--dur-ring) var(--ease); }
  .arc.complete { stroke: var(--good); }
  .big { font: 800 var(--t-hero) var(--font); text-anchor: middle; fill: var(--ink); }
  .sub { font: 400 16px var(--font); text-anchor: middle; fill: var(--mut); }
  .badge { fill: var(--good); stroke: none; }
  .tick { fill: none; stroke: var(--bg); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
</style>
```

Quick-add dock (wire `onadd` to the existing add handler):

```svelte
<script lang="ts">
  let { onadd, disabled = false }: { onadd: (n: number) => void; disabled?: boolean } = $props();
  let custom = $state('');
</script>

<div class="dock">
  <div class="quick">
    {#each [5, 10, 15, 20] as n}
      <button type="button" {disabled} onclick={() => onadd(n)}>+{n}</button>
    {/each}
  </div>
  <form class="custom" onsubmit={(e) => { e.preventDefault(); const n = Number(custom); if (n > 0) { onadd(n); custom = ''; } }}>
    <label class="sr">Custom amount</label>
    <input inputmode="numeric" placeholder="Custom amount" bind:value={custom} />
    <button type="submit" class="ghost">Add</button>
  </form>
</div>

<style>
  .dock { position: fixed; left: 0; right: 0; bottom: calc(var(--tabbar) + env(safe-area-inset-bottom));
    background: var(--card); border-top: 1px solid var(--line); border-radius: var(--r-sheet) var(--r-sheet) 0 0;
    padding: var(--s4); box-shadow: var(--shadow-dock); }
  .quick { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .quick button { min-height: var(--quick-h); border: 0; border-radius: var(--r-quick); background: var(--acc);
    color: var(--acc-on); font: 800 26px var(--font); transition: transform var(--dur-fast); }
  .quick button:active { transform: scale(.96); filter: brightness(.9); }
  .quick button:disabled { background: var(--line); color: var(--mut); }
  .custom { display: flex; gap: 10px; margin-top: 10px; }
  .custom input { flex: 1; min-height: var(--tap); border-radius: var(--r-btn); border: 1px solid var(--line);
    background: var(--bg); color: var(--ink); font: inherit; padding: 0 14px; }
  .ghost { min-width: 96px; min-height: var(--tap); border-radius: var(--r-btn); border: 1px solid var(--line);
    background: var(--card); color: var(--ink); font: 700 var(--t-body) var(--font); }
  .sr { position: absolute; left: -9999px; }
</style>
```

Use `100dvh` for the app shell, give the Today scroll area bottom padding of dock height plus tab bar plus safe area, and on tablet and desktop cap content at about 480px centred, with the dock and tab bar constrained to the same width.

## Icons and assets
- `pushups-icons.svg`: sprite of `tab-today`, `tab-progress`, `tab-groups`, `tab-history`, `tab-settings`, `flame`, `check`, `lock`, `moon`, `offline`, `warning`, `arrow-up`, `arrow-down`, `flag`, `x`. 24px, 2px stroke, `currentColor`. Use `<svg><use href="/icons.svg#flame"/></svg>`.
- `pushups-app-icon.svg`: 512px app icon. Export PNGs (192, 512, maskable 512 with the artwork inside the central 80%) for the manifest. The splash is the icon, "Pushups" and "Local-first. Nothing tracked." on `#0E1015`.

## Suggested implementation order
1. Merge `tokens.css` and check both themes. 2. Tab bar and app shell (safe areas, dvh). 3. Today (ring, dock, toast, goal strip). 4. Status pill and streak badge. 5. Progress charts. 6. Groups (name gate, list, detail, toplist). 7. History. 8. Settings and erase sheet. 9. Onboarding and states. 10. Icons, manifest, splash.

## Open questions for the product owner
- Rest-day line "doesn't break your streak": confirm against current streak logic before shipping.
- Should Erase offer an automatic export first?
- Should the 30-day streak milestone get a bigger moment than 7 days?
