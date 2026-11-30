# Pushups

Track pushups toward a yearly goal (12,000 by default) and see whether you're on pace.

A local-first, mobile-first PWA. Everything is stored in SQLite in your browser, so logging is instant and
works offline. Changes sync end-to-end encrypted through an [Evolu](https://evolu.dev) relay to your other
devices.

## Features

- **Log sessions** as many times a day as you like: quick `+5 / +10 / +15 / +20` buttons, a custom amount, and undo.
- **Today**: ring showing today's progress against the daily target needed to still reach the goal.
- **Prognosis**: ahead/behind plan, forecast of your year-end total and the date you'd hit the goal, at both
  your recent (14-day) and year-to-date pace.
- **Charts**: cumulative actual vs plan vs forecast, last 30 days, and a year heatmap.
- **History**: backfill any date, edit or delete sessions, mark one-off rest days.
- **Settings**: goal and period (a calendar year by default, or a year starting on any date you pick), weekly rest days (excluded from daily targets), JSON/CSV export and import,
  recovery phrase for linking devices.
- **Groups**: create a group, invite friends with a link, and compare pushups on a toplist (today, 7 days,
  30 days, this year, all time). See [Groups](#groups).
- **Reset**: Settings → _Erase all data_ wipes every account on the device and starts fresh. See [Reset](#reset).
- **Streaks** that rest days don't break.
- **Offline & installable**: add to your home screen; works without a connection.

## Develop

```sh
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # unit tests for the date, stats, prognosis and import/export logic
pnpm check        # svelte-check
pnpm build        # static SPA in ./build
pnpm preview      # serve the production build (service worker is only active here)
```

Stack: SvelteKit 3 (client-only SPA via `adapter-static`), Svelte 5 runes, TypeScript, Evolu, hand-rolled SVG charts.

## Deploy to Cloudflare

The build is a static SPA, so it's served by Cloudflare Workers static assets (see `wrangler.jsonc`).

```sh
pnpm wrangler login
pnpm deploy       # vite build + wrangler deploy
```

To try a build without releasing it, run `pnpm deploy:preview`. It uploads a new version without promoting it
and prints a `<version>-pushups.<subdomain>.workers.dev` preview URL (`preview_urls` in `wrangler.jsonc`).
Each preview URL is its own origin, so it has its own local data: restore your account with the recovery
phrase to see your pushups, and don't share group invite links made there.

Unknown routes fall back to `index.html` (`not_found_handling: single-page-application`). To deploy from
Cloudflare's Git integration instead, set the build command to `pnpm build` and the deploy command to
`npx wrangler deploy`. `RELAY_URL` is inlined at build time, so set it as a build variable there too.

## Error reports

Errors are reported to Sentry when `SENTRY_DSN` is set (inlined at build time, like `RELAY_URL`). Set it as a
build variable for the production deploy. Without it nothing is sent.

Also set `SENTRY_AUTH_TOKEN` (an [organization token](https://docs.sentry.io/account/auth-tokens/), kept
secret) at build time. It creates a Sentry release named after the commit (`WORKERS_CI_COMMIT_SHA` on
Cloudflare, otherwise `git rev-parse HEAD`) and uploads source maps, which are then deleted from the build.
Without the token no release is created and no source maps are built.

Only the error and its stack trace are sent: no IP address, no replay, no breadcrumbs, and URLs are
sent without their `#` fragment, which holds group invite keys.

## Sync

Evolu is multi-device through a **recovery phrase** instead of an account: _Settings → Show recovery phrase_
on one device, then _Settings → Restore_ on another.

Out of the box the app syncs through Evolu's free relay at `free.evoluhq.com`, which is **for testing and may
delete data**. Before relying on it, run your own relay ([docs](https://www.evolu.dev/docs/relay)) and point
the app at it:

```sh
cp .env.example .env   # then set RELAY_URL=wss://your-relay.example.com
```

Keep your recovery phrase safe: it's the only way to get your data back on a new device. Evolu's data is
encrypted with it, and the device database uses Evolu's public "instant start" key, so don't treat the data
on a shared computer as private.

## Reset

_Settings → Erase all data_ opens a new, empty account, then deletes every account stored on this device
(pushups, goal, groups). It first removes your name and daily totals from your groups and waits a few seconds
for that to sync; offline, it warns you that the groups won't hear about it.

What it can't do: delete the encrypted copy on the sync relay (the old recovery phrase still opens it), erase
other devices that use the same phrase, or take back what group members already copied.

## Groups

There is no server or account system, so a group is an Evolu _shared owner_: a key that everyone in the group
holds. The invite link is `/join#<key>`; the key sits in the URL fragment, so it never reaches the host that
serves the app. Each member publishes **one total per day** into the group, and every device ranks the members
locally. Publishing is debounced and only changed days are written.

Know the limits before you invite anyone:

- **The invite link is the credential.** Anyone who has it can join, read every member's daily totals, and
  overwrite them. Share it only with people you trust.
- **Members can't be removed.** Evolu can't revoke a key. To drop someone, start a new group with the others.
- **Leaving is local.** The group disappears from your devices, but members keep what you already shared.
- **Totals are shared per day, for all dates**, not just the window the toplist shows. Individual sessions and
  goals stay private.
- **Self-hosted relays must admit the group's owners.** Don't restrict a relay to your own `OwnerId`s with
  `isOwnerAllowed`, or groups won't sync.

Code: `src/lib/domain/leaderboard.ts` (ranking and what to publish, tested), `src/lib/groups.svelte.ts` (sync and
publishing), `src/routes/groups` and `src/routes/join`.

## How the numbers work

All logic lives in `src/lib/domain/` as pure, tested functions.

- **Period**: a calendar year by default. With a custom start date it runs one year from that date (e.g. 15 Mar to 14 Mar).
- **Plan**: the goal spread evenly over the period's _active_ days (rest days excluded).
- **Daily target**: what's still needed divided by the active days left including today, so it rises if you fall behind.
- **Status**: _ahead_ or _behind_ if more than one planned day away from the plan, otherwise _on track_.
- **Forecast**: total so far plus pace times remaining active days. The pace is shown two ways, the last 14 days
  and year-to-date. Today only counts toward pace once you've logged something.
- **Data model**: sessions are an append-only log, and every total is derived. Two devices logging at the same
  time merge cleanly.
