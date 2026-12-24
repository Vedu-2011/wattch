# Wattch scripts

Every helper script, moved here from the README on Dec 22, 2026 so the README stays short. Most need the app running on :3000. Scripts that call the AI need `ANTHROPIC_API_KEY` in `.env.local` (never committed).

Data pipeline (writes `data/plans.json` + `data/text/<id>.txt`; `--area dallas` writes `data/plans-dallas.json` + `data/text-dallas/`):
```bash
npx tsx --env-file=.env.local scripts/ingest.ts               # read every Houston plan (reuses unchanged reads)
npx tsx --env-file=.env.local scripts/ingest.ts --area dallas # same for Dallas–Fort Worth (Oncor)
python3 -I scripts/area_seasons.py NCENT ...   # an area's seasons from ERCOT profiles (arguments in the file header; docs/SOURCES.md)
npx tsx --env-file=.env.local scripts/ingest.ts --redo-failed --force
npx tsx scripts/recheck.ts [--area dallas]  # free: second chances for plans that didn't add up (no network, no AI)
npx tsx scripts/research-findings.ts  # free: the 'What the data shows' numbers on /research, from public/data/*.csv → data/study/findings.json
npx tsx scripts/top.ts          # quick look at the top plans
npx tsx scripts/headline.ts     # the headline numbers (lowest advertised price vs best, gap, rank) — use before any deck/video
python3 -I scripts/houston_seasons.py <xlsx 2023> <xlsx 2024> <xlsx 2025>   # rebuild data/seasons-houston.json from ERCOT's
                                     # yearly profile workbooks (download: docs/SOURCES.md); stops if none are given
python3 scripts/seasons.py data/sources/eia861m-texas.csv    # old statewide model (data/seasons.json)
node scripts/check-all.mjs      # ALL page checks below in one go (axe, es-walk, widths, meta-check, link-names), ~3 min, app on :3000
node scripts/axe.mjs            # accessibility check of every page (needs the app running on :3000)
node scripts/meta-check.mjs     # titles/descriptions per area + language, preview cards, sitemap + robots, noindex on unknown plans (app on :3000)
node scripts/link-names.mjs     # screen readers: no two same-name links going different places, no skipped heading levels, right <html lang>
node scripts/es-walk.mjs        # clicks through the Spanish site at 375 + 1440, flags English text + labels (app on :3000)
node scripts/widths.mjs         # every page EN + ES at 320 + 1920: no sideways scroll or cut-off text (app on :3000)
node scripts/shots.mjs <folder> # screenshots at 375 / 1440 / 1920 (needs the dev server)
# Browser scripts use Playwright's own Chromium (scripts/browser.mjs), never the Chrome app. Missing it? npx playwright install chromium. CHROME_PATH overrides.
node scripts/gallery.mjs        # the 8 Devpost gallery images, 1920×1080, into docs/gallery (app on :3000)
node scripts/demo-flow.mjs      # the demo flow on iPhone + 1920 (home → reveal → plan → compare → Español → Dallas), docs/gallery-final
node scripts/video-shots.mjs    # raw 1920×1080 clips for the demo video into video/raw (list: docs/SHOTS.md)
npx tsx scripts/default-page.ts # free: the gap on Power to Choose's default page (bill-credit plans hidden) next to the full-list gap
npx tsx scripts/delisted.ts     # free: which read plans have left Power to Choose → data/delisted.json
npx tsx scripts/delisted.ts --dry   # same check, only prints what changed
# Before recording or presenting: run the --dry check; if plans left, run it without --dry, then `npm test` —
# src/lib/docs.numbers.test.ts names every line in the deck / Devpost / script whose rank or $ is now out of date.
npx tsx scripts/rehash.ts       # free: re-download labels and fix stored hashes (no AI); lists labels that changed
python3 -I scripts/profile_counts.py <xlsx> "<TDSP>" <zone> <out.csv>   # one utility's home counts from ERCOT's workbook
```

