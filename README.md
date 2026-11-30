# FPL Champions League

Private Fantasy Premier League competition site. Old UEFA Champions League format: 8 groups of 4, six group matchdays, then two-legged knockouts and a one-leg final.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:3000

```bash
npm test
npm run build
npm run preview
```

## Every week

Once a gameweek is over, run one command, then commit and deploy:

```bash
npm run weekly
git add -A && git commit -m "Gameweek update"
npm run deploy
```

`npm run weekly` does three things and writes the data files itself:

1. **Freezes scores** for every gameweek FPL has finished checking, into [`data/frozen-scores.json`](data/frozen-scores.json). Frozen scores never change again, whatever FPL does later.
2. **Draws the next knockout round** when the round before it is complete (Round of 16, quarter-finals, semi-finals, then the final), into [`data/knockout.json`](data/knockout.json).
3. **Confirms any archived tournament** that still has a provisional gameweek.

It is safe to run at any time and as often as you like: if there is nothing to do, it says so and changes nothing.

### When FPL is slow to finish a gameweek

FPL can take a day to mark a gameweek as checked. If every match is over and you do not want to wait:

```bash
npm run weekly -- --provisional
```

This freezes the gameweek from the final match data, projecting auto-subs and the vice-captain the way FPL will apply them, and draws the next round from it. The website ignores provisional scores and keeps showing live ones.

Run `npm run weekly` again once FPL has checked the gameweek. It replaces the provisional scores with the confirmed ones and lists any that changed. If a change means a different manager should have gone through, it stops, changes nothing in the bracket, and names the round affected. Agree with the league what to do, then correct that round in [`data/knockout.json`](data/knockout.json) by hand.

### The steps on their own

```bash
npm run freeze:scores                 # freeze only (-- --provisional, or -- --force to re-freeze)
npm run draw:knockout -- --dry-run    # show the next draw without saving it
npm run draw:knockout                 # draw only
```

Draws are made once, by these scripts, and saved. The website never randomises anything when rendering.

## Start a new tournament

1. **Archive the one that just finished.** Champions are internal manager ids from [`data/roster.ts`](data/roster.ts):

   ```bash
   npm run archive:tournament -- --slug 2026-27-2 --title "Tournament 2" --champions 12
   ```

   For a shared title, list both ids and add `--shared`, with an optional `--note "..."` shown on the archive page. This saves the whole tournament to `data/archive/<slug>/` and adds it to the Archive page, the roll of honour, champion stars and previous meetings.
2. **Edit [`data/roster.ts`](data/roster.ts)** to the 32 managers taking part. Returning managers keep their `id`; new managers get an id that has never been used. `fplId` is the number in the URL of their FPL points page.
3. **Set the dates** in [`data/matchdays.ts`](data/matchdays.ts) (`FIRST_GAMEWEEK`; a tournament lasts 13 gameweeks) and **bump `edition`** in [`data/competition.ts`](data/competition.ts).
4. **Empty the old tournament's files:** set [`data/frozen-scores.json`](data/frozen-scores.json) to `{}` and [`data/knockout.json`](data/knockout.json) to `{ "fixtures": [], "ties": [] }`.
5. **Draw the groups and build the fixtures:**

   ```bash
   npm run draw:groups -- --force
   npm run generate:fixtures
   ```

   The draw is saved to [`data/draw.json`](data/draw.json) and replayed on the `/draw` page. `--force` is needed because a draw already exists; never run it mid-tournament.
6. `npm test`, commit and deploy.

`npm run archive:tournament -- --rebuild` regenerates every archive's display record from its saved source, for use after changing how records or awards are worked out.

## Deploy

The live site is a Cloudflare Worker: https://fpl-ucl.christian-8ee.workers.dev

Pushing to GitHub does not update it. Deploy from this repo:

```bash
npm run deploy
```

That builds with the Cloudflare Workers preset and runs Wrangler.

Login uses the **system default browser** (often Chrome). To finish it in Safari:

```bash
npx wrangler login --browser=false
```

Leave that running, copy the printed URL into Safari (where you are logged into Cloudflare), and wait for it to redirect to `localhost:8976`. The terminal must stay open.

To skip the browser entirely, create an API token (Workers Scripts Edit) at https://dash.cloudflare.com/profile/api-tokens and deploy with:

```bash
export CLOUDFLARE_API_TOKEN=your-token
npm run deploy
```

Live snapshots are cached for 60 seconds while a gameweek is in play (12 hours once FPL has checked the data). On Cloudflare Workers the cache is shared via the Cache API, so a WhatsApp group opening the site at once does not each trigger a full FPL burst. No KV namespace is required.

## Stack

Nuxt 4, Vue 3, TypeScript, Tailwind CSS, ShadCN Vue, Nitro server routes. Design tokens live in [`app/assets/css/tokens.css`](app/assets/css/tokens.css). UEFA Champions League colours/type are **inspired** public substitutes (Cinzel, Barlow Condensed, Inter) — official UEFA marks and the Champions typeface are not embedded.
