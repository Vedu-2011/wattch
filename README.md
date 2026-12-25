# Wattch — the real price of Houston and Dallas–Fort Worth power plans

**A modeled Houston home that averages 1,100 kWh a month over the year pays $372 more a year on the Houston plan
with the lowest advertised price on Texas's Power to Choose list than on the cheapest plan Wattch could check** (state's
list and fine print read Dec 22, 2026).

**The catch:** that cheapest plan is a 3-month deal, so its price can change after 3 months. Against the best plan locked
for 12 months or more, that lowest-price plan costs $146 more a year.

**How often does a label pass the check?** A label passes when code can rebuild all three of its printed prices from what
was read. I measured the AI alone and the whole pipeline (AI plus code). The pipeline scores higher mostly because code
fills in delivery charges some labels don't print, and reads form-field labels the AI alone missed.

| What was tested | Labels that passed | 95% range |
|---|---|---|
| AI alone, Houston + Dallas (at least 2 of 3 runs) | 255 of 342 (74.6%) | 69.7–78.9% |
| Whole pipeline, Houston (Dec 22 read) | 157 of 172 (91.3%) | 86.1–94.6% |
| Whole pipeline, Dallas–Fort Worth (Dec 22 read) | 152 of 170 (89.4%) | 83.9–93.2% |

Labels that don't pass are never ranked. The full AI-alone test is in [docs/ACCURACY.md](docs/ACCURACY.md).

**Try it:** https://getwattch.vercel.app (English and Spanish) · **Demo video (1:58, my own voice):** https://youtu.be/Tq39I4gHmR8

| The number | The proof | Where you already shop |
|---|---|---|
| ![$372 more a year on the Houston plan with the lowest advertised price, modeled for a home averaging 1,100 kWh a month](docs/readme/hook.png) | ![Hover a bill line and its number lights up on the label](docs/readme/proof.png) | ![The Wattch Chrome extension on Power to Choose](docs/readme/extension.png) |

Texas lets you pick your electricity plan, then hides the real price in each plan's fine print (the Electricity Facts
Label, or EFL). The price a plan advertises is usually its average price at exactly 1,000 kWh. Real homes use much more in
August and much less in February, so bill credits that only apply above 1,000 kWh get missed for months at a time.
Wattch reads every plan's label it can open, checks the read, and does the honest math at **your** usage, month by month.

## How it works

```mermaid
flowchart LR
  A["Power to Choose<br/>plan list (CSV)"] --> B["Each plan's<br/>label PDF → text"]
  B --> C["AI: Claude reads the label<br/>into JSON (zod schema)"]
  C --> D["Code: rebuild the label's printed<br/>prices at 500 / 1,000 / 2,000 kWh"]
  D -->|"all 3 match within 0.11¢"| E["✓ Verified"]
  D -->|"any miss"| F["✗ Not verified<br/>(shown, never ranked)"]
  E --> G["Code: 12 months of bills<br/>at your usage → ranking"]
```

**What the AI does:** one job. Claude (`claude-haiku-5-5`, in `src/lib/reader/parse.ts`) copies the numbers off each
label into a fixed JSON shape (energy price, delivery charges, base charge, credits, fees). The shape is a zod schema
(`src/lib/plans/schema.ts`); an answer that doesn't fit it is rejected. Every average price it reports must appear
word for word in the label text.

**What plain code does:** everything else. It downloads the list and labels, rebuilds the label's own three printed
prices from the AI's numbers, and marks a plan "verified" only if all three match within 0.11¢ (labels round to 0.1¢).
If they don't match, the AI gets one more try with the gap spelled out; if it still misses, the plan is "not verified"
and is never ranked. Bills, yearly cost, the ranking, price cliffs and every "why" sentence are computed by tested code,
never written by AI. The app itself never calls the AI; it runs on the saved reads in `data/`.

**Close work.** The three-price check isn't only mine. [RateKit](https://github.com/jacobsaenger/ratekit), the open code behind
the Your Real Rate iPhone app (the repo was created on Oct 24, 2026), won't rank a plan whose three prices it can't rebuild, and
[Kilowhiz](https://kilowhiz.com/methodology), a broker's website, won't price one. I found both on Dec 23, 2026, after building Wattch, and used no code
from either. What Wattch adds: an AI reader with a published accuracy test ([docs/ACCURACY.md](docs/ACCURACY.md)), bill lines that
light up their words in the label, and a Chrome extension on the state's own plan site.

## Run it locally

Needs Node 22.13+ or 24 (tested on Node 24) and npm. No keys needed: the app runs on the committed data.

```bash
git clone https://github.com/Vedu-2011/wattch.git
cd wattch
npm ci
npm run dev        # http://localhost:3000
```

Checks:

```bash
npm test           # vitest: 475 tests in 74 files (Dec 23, 2026 run)
npm run lint
npm run build
```

The tests cover the bill math, the label check, ranking, seasons, the CSV parser, real label text, English/Spanish
parity, and a test that fails if a number in the docs (including this README) stops matching the data.

## Refreshing the data

Re-reading labels calls the Claude API, so it needs a key. Put it in `.env.local` (git ignores every `.env*` file,
so it is never committed):

```bash
ANTHROPIC_API_KEY=...       # the label reader
ANAKIN_API_KEY=...          # optional: Anakin.io opens labels that need a real browser
```

```bash
npm run refresh                                              # free dry run: what changed on Power to Choose (writes nothing)
npx tsx --env-file=.env.local scripts/refresh.ts --apply     # re-read only new or changed labels
npx tsx --env-file=.env.local scripts/ingest.ts              # read every Houston plan (reuses unchanged reads)
npx tsx --env-file=.env.local scripts/ingest.ts --area dallas  # same for Dallas–Fort Worth
npx tsx scripts/headline.ts                                  # free: the headline numbers, before any deck or video
```

Every other script (page checks, screenshots, seasons, delisted plans) is in [docs/SCRIPTS.md](docs/SCRIPTS.md).

## Limits (said plainly)

- **Two areas only:** Houston (CenterPoint) and Dallas–Fort Worth (Oncor). Other Texas areas aren't read yet.
- **Not every plan is ranked.** Variable-rate plans (their price can change any month) and prepaid plans are shown
  but not ranked, because there's no honest yearly price for them.
- **Not every read checks out.** On the Dec 22 read, 157 of 172 Houston labels were verified and 15 were not
  (13 couldn't be read, 2 didn't add up); in Dallas–Fort Worth, 152 of 170 were verified. Unverified plans are
  listed on the `/how` page and never ranked. In Houston, 142 plans are ranked.
- **Prices are dated.** "Lowest advertised price" means at 1,000 kWh on the state's full Dec 22, 2026 list, bill-credit
  plans included. The state's site hides those until you pick "Show All Plans". That list changes; the app always says which day it read.
- Prices are before taxes. Always open the plan's own fine print before you switch.

## What's in it

- **The reveal:** the plan with the lowest advertised price in your area vs. your best plan at your usage, and the reason in one sentence.
- **Plan pages:** the label check, your bill line by line, your year, and a fine-print highlighter (hover a bill line,
  the number it came from lights up in the label).
- **Real seasons:** 12 months shaped by ERCOT grid data for each area, or type in your own 12 months.
- **Already on a plan?** Switch-or-wait math with your plan's real early-exit fee.
- **Chrome extension** (`extension/`): shows each plan's real monthly cost at your usage right on powertochoose.org.
- **/compare**, **/traps**, **/how**, **/remind** (a calendar reminder before your contract ends), share cards, Spanish
  on every page.

Sources for every outside fact: [docs/SOURCES.md](docs/SOURCES.md) and the in-app `/sources` page.

## AI tools I used, and what I did

I built Wattch solo. I picked the problem, decided the rule that the AI only reads and code decides, planned the
features, and recorded the demo video in my own voice.

| Tool | What it did |
|---|---|
| **Claude API (`claude-haiku-5-5`)** | Inside the data pipeline: reads each label into JSON. Never trusted until code rebuilds the label's prices. |
| **Claude Code** | Wrote and tested most of the code, the data fixes, the UI and the Spanish text (checked by parity tests, not yet by a native speaker). |
| **Codex** (OpenAI) | Code reviews before pushes, the edit of my November demo video, and a check of the claims in my write-ups. |
| **Whisper** | Made the captions in the 1:58 demo video from my recorded voice. |
| **Claude** (claude.ai chat) | Helped me plan, write the architecture doc and the task prompts. |
| **Anakin.io** (sponsor, not AI) | Opens label pages that need a real browser (`src/lib/reader/fetchEfl.ts`). |
| Playwright, axe-core, Lighthouse (not AI) | Screenshots, accessibility and speed checks. |

## License

The code is under the [MIT License](LICENSE). The dataset on [/research](https://getwattch.vercel.app/research) is under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): use it for anything, with credit.
