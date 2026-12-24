# Devpost submission — Wattch (Triple H · also STEM2Connect + GenHacks)

Paste each section into the matching Devpost field. Final v2 by Claude Code (Nov 19 2026, prompts/final-1.md) — for the
planner and Vedhanth to edit. Solo "I" voice. Every number below comes from the repo (`npx tsx scripts/headline.ts`,
labels re-read Dec 22 2026 (Texas time), first read Nov 16; 13 labels per city could not be opened on Dec 22 and are unread, never ranked) or a source quoted in docs/SOURCES.md. If the data is re-read before
submitting, re-run headline.ts and update the numbers marked ⟲.

## Project name
Wattch

## Tagline (≤200 chars)
Texas lets you pick your power plan, then hides the real price in the fine print. Wattch reads every Houston plan's label it can open, checks its own work, and shows what each one really costs you.

## Inspiration
In Houston you have to pick your own electricity plan. The state's site, Power to Choose, listed 172 ⟲ of them when I read them and
shows one big number for each: the price if you use exactly 1,000 kWh. The catch is in a PDF called the Electricity Facts
Label. Many plans give a $100–$125 bill credit only in months you use more than 1,000 kWh. That makes the advertised
price look amazing, and real homes don't use 1,000 kWh every month. Houston summers blow past it; spring and winter
don't.

People really do get this wrong. In a 2024 EnergyBot survey of Dallas and Houston shoppers, 98% didn't pick the
cheapest plan, even though 87% said cost mattered most. (EnergyBot is a comparison company; the quote and caveats are
in my sources doc.)

I wanted a tool that reads every label so nobody has to, does the math for a real Houston year, and proves every
number it shows. That fits the theme exactly: a more efficient way to live means not paying hundreds of dollars a year
for a number that was never real.

## What it does
- **Reads every Houston plan it can open.** Wattch pulls the full plan list from Power to Choose, opens each fine-print
  label it can, and reads it. On my Dec 22 re-read, 157 of 172 ⟲ labels check out (2 don't add up and are not ranked; 13 could not be opened that day and are shown as unread). The wall of tiles shows each one being read and stamped.
- **Your real year, not one number.** Pick your usage (or type your own 12 months from your bill). Wattch spreads it
  across a real Houston year using ERCOT's grid data — an August bill is about 2.6× a February one — and prices every
  plan month by month.
- **The reveal.** For a modeled Houston home averaging 1,100 kWh a month over the year, the plan with the lowest advertised price on Power to Choose when Wattch
  read the list (Budget Power Prime 12, "6.1¢") ranks **#69 of 142** ⟲ and costs **$372 a year more** ⟲ than the best plan. Why: its $125 credit
  only starts above 999 kWh, and that home is under that six months a year. A bar chart shows exactly which months miss.
- **Proof for every number.** Each plan page shows the label text the AI read with every number the math used
  highlighted. Hover a bill line and its number lights up in the fine print. A table shows the label's own three
  prices next to the ones Wattch rebuilt.
- **Tools for real decisions:** compare two plans month by month; filters (price locked 12+ months, no bill-credit
  traps, 50%+ renewable, 4+ stars); "Already on a plan?" does the switching math with your plan's real exit fee and
  says switch or wait; a trap guide with a real example of each of the 7 kinds of catch; "Check this label again now"
  re-opens a label live and says whether anything changed.
- **Share it.** Every result is a link; it unfurls into a card with your own number. A plan link shows that plan's real
  yearly cost and rank, and a compare link shows which plan saves how much (each page has a Share button).
- **Every bill line in plain words.** Under each line of your bill, one sentence says where it comes from ("1,100 kWh ×
  6.5611¢ for CenterPoint's wires to your home"), and a red box says when you just missed a credit and by how much.
- **Ask yourself before you sign.** Each plan page writes up to 4 questions from that plan's own label and your months:
  "Will I use 1,000 kWh or more every single month? With your usage you'd miss it 6 months a year, $750 in all."
- **Dallas–Fort Worth too.** The same pipeline read all 170 ⟲ Oncor plans (152 ⟲ verified on Dec 22) with its own seasons from
  ERCOT's North Central zone. A plan tied for the lowest advertised price there (AP Gas & Electric SimpleSaver 12, "6.2¢") ranks #105 of 137 ⟲ and costs $530 ⟲ more a year.
- **En español.** Every page works in Spanish (tap Español, or add `?lang=es`): the results, the plan page, compare,
  the trap guide, reminders and the share card. Same math, only the words change; the label's own text stays as printed.
- **Don't get rolled over.** Enter your contract's end date and get a calendar reminder 30 days before (no account,
  nothing saved). Plan pages also print on one page to take to the kitchen table.

## How I built it
**AI reads. Code decides.** The AI never makes a decision or produces a number on its own.
- **Getting the labels:** the plan list is Power to Choose's CSV export. Most labels are PDFs I open directly
  (153 ⟲); the ones that only load in a real browser go through Anakin.io (6 ⟲). A few providers hide the PDF behind a
  viewer page, so I found the real document endpoint and rewrote those links in code.
- **Reading:** Anthropic's Claude Haiku 5.5 reads each label's text into a strict JSON shape (prices, tiers, delivery
  charges, credits, minimum-use fees, time-of-use hours, exit fee). A median label takes about 3.5 seconds ⟲.
- **Checking:** Texas requires every label to print its average price at 500, 1,000 and 2,000 kWh. Plain TypeScript
  rebuilds those three prices from what the AI read. All three must match to about a tenth of a cent, or the plan is not
  verified and never ranked. When it fails, the AI gets one retry with the exact mismatch; after that come code-only
  second chances (some labels keep prices in PDF form fields; one prepaid provider has its own layout) — and every one
  still has to pass the same three-price check.
- **Seasons:** ERCOT's 15-minute residential load profiles for the Coast weather zone (2023–2025), mixed by how many
  CenterPoint homes are in each profile type. That gives the monthly shape; your average sets the size.
- **Deciding:** the bill math, yearly cost, ranking, price cliffs, filters, switching math and every "why" sentence
  are plain code with 475 tests ⟲, including a test that every verified plan still rebuilds its own label.
- **Staying fresh:** `npm run refresh` downloads the state's list for free and shows what changed; `--apply`
  re-downloads every label and only sends the ones whose text changed to the AI. The Nov 16 Dallas read cost about $0.11 for 172
  labels, about 0.07¢ each. A free check (`scripts/delisted.ts`) marks plans that have left the state's list since
  they were read: their page says so, and they're never ranked.
- **Stack:** Next.js 16 + React 19 + TypeScript, Tailwind CSS, zod (validates the AI's output and the data file),
  unpdf (PDF text), Vercel. Accessibility checked with axe (0 issues on 27 pages, phone and desktop) and Lighthouse
  (100 accessibility on every page I tested).

## Challenges I ran into
- **Labels that hide.** Some providers show the label in a viewer that only works in a browser. I watched the
  network traffic in headless Chrome, found the real PDF address, and rewrote those links in code.
- **The AI makes small, confident slips.** It read "1,000.01 kWh" as a credit threshold and turned "credited back"
  free hours into negative prices. Because the three-price check catches anything that doesn't add up, I could find each
  slip and fix the pattern in code instead of trusting the AI more.
- **Labels change every day.** Many print today's date, so the file changes even when prices don't. The live re-check
  separates "new file" from "new prices".
- **Seasons.** My first model used statewide Texas data. I replaced it with Houston-area grid data, which made the
  summer/spring gap bigger — and that's exactly where bill-credit plans hurt.
- **The list moves.** Between Nov 16 and Nov 20, 12 Houston plans left Power to Choose and about 70 changed their
  advertised price. A plan you can't sign up for shouldn't be anyone's #1, so a free script now checks the state's list (run by hand; last on Dec 22: none of the 172 Houston plans had left) and
  marks those plans instead of quietly ranking them.
- **Being honest.** One prepaid plan's label prints prices its own charges don't add up to. Instead of forcing it, the
  plan page says exactly what doesn't match.

## Accomplishments that I'm proud of
- 157 of 172 ⟲ Houston plans verified against their own label on the Dec 22 re-read (171 of 172 on Nov 16), to about a tenth of a cent. The other 13 are shown as "couldn't read this label" instead of guessed.
- Finding that the cheapest-looking plan ranks #69 ⟲ for a modeled Houston home averaging 1,100 kWh a month, and being able to show why with a bar chart
  anyone understands.
- Every number on screen can be traced back to a line of fine print.

## What I learned
How Texas electricity labels work, how to make an AI useful without trusting it (make it show its work, then check
the work in code), and that the honest answer is often "it depends on your months" — so the tool should ask for them.

## What's next for Wattch
- The other Texas utility areas (AEP, TNMP) — the pipeline is the same; Dallas took one command and about $0.11 of AI.
- A native Spanish speaker's review of the translations (an AI tool wrote them; tests only check nothing is missing).
- Re-reading every label automatically each night (the refresh script is ready; it needs a scheduler).

## Built with
next.js · react · typescript · tailwind-css · zod · unpdf · anthropic-claude-api (claude-haiku-5-5) · anakin.io ·
vercel · vitest · playwright · axe-core · power-to-choose · ercot-load-profiles · eia

## AI tools used (STEM2Connect + GenHacks require this)
- **Anthropic Claude API, claude-haiku-5-5** — inside the product: reads each label into JSON. Never trusted until code
  rebuilds the label's prices.
- **Claude Code** — wrote and tested most of the code, and wrote the Spanish translations.
- **Codex** — reviewed code, edited the November demo video and checked the write-up claims.
- **Whisper** — made the video captions.
- **Claude (claude.ai chat)** — planning, architecture and writing help.
- **Anakin.io** — opens labels that need a real browser (scraping service, sponsor).

## Gallery (docs/gallery/, 1920×1080, upload in this order; captions ≤ 1 line)
1. `1-home.png` — $372 ⟲ more a year on the Houston plan with the lowest advertised price (modeled for a home averaging 1,100 kWh a month).
2. `2-reading-every-plan.png` — Every tile is a real plan's label: read and checked, or marked when Wattch couldn't open it.
3. `3-the-reveal.png` — The Houston plan with the lowest advertised price (Dec 22 read) costs $372 ⟲ more a year (modeled for a home averaging 1,100 kWh a month), and the bars show why.
4. `4-fine-print-proof.png` — Every number traced back to the label: hover the $125 credit and it lights up in the fine print.
5. `5-side-by-side.png` — The best plan vs the one with the lowest advertised price (Dec 22 read), month by month.
6. `6-trap-guide.png` — Every kind of catch Wattch found, each with a real plan.
7. `7-dallas-fort-worth.png` — Dallas–Fort Worth too: a plan tied for the lowest advertised price there costs $530 ⟲ more a year.
8. `8-en-espanol.png` — En español: every bill line explained in plain words, next to the label check.
Retake picture 1 with `node docs/cards/raw-new-home.mjs` and pictures 2–8 with `node scripts/gallery.mjs` (or `node scripts/gallery.mjs 7,8` for just those two) against a local prod build on :3000 if the data changes.

## Links
- Live app: https://getwattch.vercel.app
- Code: https://github.com/Vedu-2011/wattch
- Demo video: (add)

## Checked against the code (Claude Code, Dec 22; labels re-read Dec 22, first read Nov 16)
Dec 22 (scripts/refresh-numbers.ts, data/plans.json): Houston 172 plans / 157 verified / 2 mismatch / 13 unread / 142 ranked / #69 / $372 (modeled for a home averaging 1,100 kWh a month); Dallas 170 / 152 / 5 / 13 / 137 ranked / #105 / $530. The 13 unread per city
are labels the reader could not open (bot-blocked or timed-out provider pages, listed in docs/SOURCES.md); they are retried on the next refresh, so these counts are provisional. Nov 16 and Nov 20 lines below are history:
172 plans / 171 verified / 143 ranked / #69 / $378 / 6 months / $125 / 1,000 kWh / 6.2¢: scripts/headline.ts.
Dec 22: 153 direct / 6 Anakin of the 159 read, median 3,450 ms: data/plans.json (Nov 16: 158 / 14 / 3,707 ms). 7 trap kinds: src/lib/trapGuide.ts. 2.6× Aug/Feb: docs/SOURCES.md.
475 tests: `npm test`. axe 0 on 27 pages: scripts/axe.mjs. Lighthouse a11y 100 on /, /wall, /plan (D2) and /remind, /how,
Dallas wall, Dallas traps (H7): PROGRESS.md.
Screen-reader links, heading levels and page language on 19 pages: scripts/link-names.mjs. All page checks: scripts/check-all.mjs.
Dallas (added later Nov 16): 172 plans / 154 verified / 125 ranked / #82 / $530: scripts/headline.ts; about $0.11 read cost:
PROGRESS.md (F2) token counts (707k in / 88k out) at Haiku 5.5's list price, $0.10 / $0.50 per million; the $1.149 logged there used rates 10 times too high. Bill sentence "1,100 kWh × 6.5611¢": src/lib/bill/explain.ts on plan 33633. Questions "6 months, $750":
src/lib/questions.test.ts.
"12 left / about 70 re-priced": scripts/delisted.ts + `npx tsx scripts/refresh.ts` dry run, Nov 19–20 (Houston 12 gone, 76
price changes; Dallas 13 gone, 68). EnergyBot quote: docs/SOURCES.md (verified). NOT used: Peltier/Lieber $480 (couldn't find it).
