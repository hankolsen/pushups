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
`npx wrangler deploy`. `VITE_RELAY_URL` is inlined at build time, so set it as a build variable there too.

## Sync

Evolu is multi-device through a **recovery phrase** instead of an account: *Settings → Show recovery phrase*
on one device, then *Settings → Restore* on another.

Out of the box the app syncs through Evolu's free relay at `free.evoluhq.com`, which is **for testing and may
delete data**. Before relying on it, run your own relay ([docs](https://www.evolu.dev/docs/relay)) and point
the app at it:

```sh
cp .env.example .env   # then set VITE_RELAY_URL=wss://your-relay.example.com
```

Keep your recovery phrase safe: it's the only way to get your data back on a new device. Evolu's data is
encrypted with it, and the device database uses Evolu's public "instant start" key, so don't treat the data
on a shared computer as private.

## How the numbers work

All logic lives in `src/lib/domain/` as pure, tested functions.

- **Period**: a calendar year by default. With a custom start date it runs one year from that date (e.g. 15 Mar to 14 Mar).
- **Plan**: the goal spread evenly over the period's *active* days (rest days excluded).
- **Daily target**: what's still needed divided by the active days left including today, so it rises if you fall behind.
- **Status**: *ahead* or *behind* if more than one planned day away from the plan, otherwise *on track*.
- **Forecast**: total so far plus pace times remaining active days. The pace is shown two ways, the last 14 days
  and year-to-date. Today only counts toward pace once you've logged something.
- **Data model**: sessions are an append-only log, and every total is derived. Two devices logging at the same
  time merge cleanly.
