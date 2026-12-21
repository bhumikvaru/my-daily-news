# My Paper

A personal daily engineering newspaper covering Claude, AI, system design, security, agent harnesses and developer experience. A script collects stories each morning, Claude can optionally rank them to your taste, and [Astro](https://astro.build) turns them into a static site.

## How it works

1. **Collect.** `scripts/fetch.mjs` pulls stories from the past 7 days from Hacker News and a list of RSS/Atom feeds. It skips links from earlier editions and stories that look non-English, then saves `src/content/editions/YYYY-MM-DD.json`.
2. **Rank (optional).** `scripts/curate.mjs` asks Claude to score the latest edition against `taste.md`. The best stories appear in a **For you** tab with a short "Why read" note. If ranking fails, the edition publishes without it.
3. **Publish.** Astro builds a home page with the latest edition, a page for each day and an archive.

## Getting started

Requires Node.js 22.23.4 or newer.

```sh
npm install
npm run dev
```

Open the address the dev server prints (usually http://localhost:4321).

To create today's edition yourself:

```sh
node scripts/fetch.mjs
node scripts/curate.mjs   # optional, needs Claude Code installed and signed in
```

Running `fetch.mjs` again on the same day replaces that day's file, including any ranking.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start the local dev server |
| `npm run build` | Build the site into `dist/` |
| `npm run preview` | Preview the built site |

## Make it yours

| To change | Edit |
| :--- | :--- |
| Hacker News searches and minimum points | `TOPICS` in `scripts/fetch.mjs` |
| RSS/Atom feeds | `FEEDS` in `scripts/fetch.mjs` |
| Time zone used to date editions | `TIME_ZONE` in `scripts/fetch.mjs` |
| What gets ranked highly | `taste.md` |
| Number of picks, minimum score, model | `TOP_PICKS`, `MIN_SCORE`, `MODEL` in `scripts/curate.mjs` |
| Title and tagline | `src/layouts/Layout.astro` |
| Colors and layout | `src/styles/global.css` |

## Daily automation

The GitHub Actions workflow in `.github/workflows/daily.yml` runs at 01:30 UTC (7:00 AM India time), then commits and pushes the new edition. You can also start it from the **Actions** tab with **Run workflow**.

To turn on AI ranking there:

1. Run `claude setup-token` on your computer.
2. In the GitHub repository, go to **Settings → Secrets and variables → Actions**.
3. Add a secret named `CLAUDE_CODE_OAUTH_TOKEN` with that token.

Without the secret, ranking is skipped. Never commit the token.

Because the workflow pushes commits, pull before you start working:

```sh
git pull --rebase
```

## Deployment

`wrangler.jsonc` configures Cloudflare to serve the built `dist/` folder as static assets. To publish your changes:

```sh
git add .
git commit -m "Describe your change"
git pull --rebase
git push
```

This deploys automatically only if the repository is connected to Cloudflare. Otherwise, run `npm run build` and then `npx wrangler deploy`.

## Project layout

```text
.github/workflows/daily.yml   Daily fetch, rank and commit
scripts/fetch.mjs             Collects stories
scripts/curate.mjs            Ranks them with Claude
taste.md                      Your reading preferences
src/content/editions/         One JSON file per day
src/content.config.ts         Shape of an edition
src/components/               Edition and story components
src/layouts/Layout.astro      Masthead and page shell
src/pages/                    Home, daily and archive pages
```
