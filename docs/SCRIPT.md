# Demo video script — Wattch (~5:00, hard cap 5:30)

Final v2 by Claude Code (Nov 19 2026, prompts/final-1.md). For Vedhanth to record in his own voice (no AI voices, ever).
Fits all three: Triple H (3–8 min, must demo the product, clear audio), STEM2Connect (≤6 min), GenHacks.
Numbers are from `npx tsx scripts/headline.ts` (labels re-read Dec 22; first read Nov 16; 13 unread per city are never ranked). Scene 6 and 9 numbers: `npx tsx scripts/video-facts.ts`.
The recorded video and clips still show the Nov 16 numbers (rank 69 among 143, $378, $530, Simple Saver 3 as the lowest advertised price): re-record before using them, or say "Nov 16" out loud. On the Dec 22 read the lowest advertised price in Houston is Budget Power Prime 12, so scenes 5 and 7 now open a different plan. Re-run it before recording; if the data was refreshed, swap the numbers marked ⟲.
Backup clips for every row: docs/SHOTS.md (video/raw/, 1920×1080).

**Setup before recording**
- Chrome, 1920×1080, zoom 100%, bookmarks bar hidden, one tab. Open https://getwattch.vercel.app (or the overnight
  preview if not merged yet).
- Warm the site first: open the results page once (Average home → Read every plan) and wait for the number. In one
  of many live test runs (Nov 20, 7:10 AM) the first load sat on "Getting every plan…" for 30 s; every run after was ~10 s.
- Mic check: record 10 s, listen back. Quiet room. Triple H takes points off for unclear audio.
- Practice once with a stopwatch. Speak slowly — the timings below assume ~140 words a minute.

| # | Time | Screen + exact clicks | Narration (say this) |
|---|---|---|---|
| 1 | 0:00–0:25 | Home page, still. Slowly scroll so the "plans read / traps found" tiles show. | "In Houston you have to pick your own electricity plan. The state's website lists more than 150 of them and sorts them by one number: the price if you use exactly 1,000 kilowatt-hours. I wanted to know if that number is real. So I built Wattch." |
| 2 | 0:25–0:50 | Point at the rotating trap card on home; let it change once. | "The truth is in a PDF every plan has to publish, called the Electricity Facts Label. That's where the catches are: bill credits you only get above a certain usage, minimum-use fees, teaser prices that last three months. Wattch reads every one it can open." |
| 3 | 0:50–1:10 | Usage picker → choose **Average home** (1,100 kWh — it's already selected by default). Click **Read every plan**. | "I'll use a modeled Houston home that averages 1,100 kilowatt-hours a month over the year, and press read every plan." |
| 4 | 1:10–1:40 | /wall: the tiles stamp ✓ as Kapi walks across. Don't talk over the first 3 seconds — let it play. | "Every tile is one real plan. An AI model, Claude Haiku, reads each label. But I don't trust the AI. Texas makes every label print its own average price at three usages. My code rebuilds those three prices from what the AI read, and they have to match to about a tenth of a cent. 157 of 172 ⟲ check out. The 13 I couldn't open say so and aren't ranked. Only the ones that check out get ranked." |
| 5 | 1:40–2:20 | The reveal: let the $ count up. Pause on it. Point at the year bars. | "Here's the answer. The Houston plan with the lowest advertised price when I read them — Budget Power Prime 12, 6.1 cents ⟲ — ranks number 69 ⟲ out of 142 for this home, modeled at an average of 1,100 kilowatt-hours a month, and costs **372 dollars more a year** ⟲ than the best plan. Why? Its 125-dollar credit only kicks in above 999 kilowatt-hours. Look at the bars: Houston summers clear the line, but six months ⟲ a year this home doesn't, so the credit never comes." |
| 6 | 2:20–2:35 | Toggle **Price locked 12+ months**. Point at the new number. | "Some cheap plans only lock the price for three months. If I only want prices locked for a year, the gap is still 146 dollars ⟲." Toggle it back off. |
| 7 | 2:35–3:15 | Back on the reveal, click **Open the fine print of Budget Power Prime 12** → Budget Power Prime 12's plan page. **Hover** the energy-charge bill line, then the **$125 credit** line, so the numbers glow in the label text below. Scroll to the three-price check table. | "Every number is provable. This is the actual label text. When I hover a line of the bill, the exact number it came from lights up in the fine print. And here's the check: the label's own three prices next to the ones my code rebuilt. They match." |
| 8 | 3:15–3:35 | Click **Check this label again now**. Wait for the answer. | "Prices change, so any plan Wattch has read can be re-checked live. Wattch downloads the label again right now and tells me if anything changed." |
| 9 | 3:35–4:05 | Back to results → scroll to **Already on a plan?** → type `simple saver` → click the **first** one, **Simple Saver 3** (not SimpleSaver 12). Leave months left at 6. It says "You're paying $381 ⟲ a year more … Leaving costs $150 … pays back in 5 months … Switch now" (Dec 22, scripts/video-facts.ts; the Nov 16 clip shows $378). Point at it. | "If you're already on a plan, Wattch does the switching math with your real exit fee and tells you plainly: switch now, or wait until your contract ends." |
| 10 | 4:05–4:25 | Header → **Traps**. Scroll slowly through 2–3 trap kinds. | "I also built a guide to the seven ⟲ kinds of traps I found, each with a real plan and what it costs at three usages." |
| 10b *(optional, +15 s)* | — | Home → in the form, tap **Dallas–Fort Worth (Oncor)**; the stats and trap card change. Click **Read every plan**, skip to the reveal. | "And it's not just Houston. The same code read every Dallas–Fort Worth plan too. There, a plan tied for the lowest advertised price, SimpleSaver 12 at 6.2 cents, costs 530 dollars ⟲ more a year." |
| 10c *(optional, +15 s)* | — | On the results page, scroll to the top and click **Español** in the header (top right). The page switches and stays at the top, so scroll down to the big number and point at "más al año". Scroll up and click **English** to switch back. | "And every page works in Spanish too. Same plans, same math, same check — just in the language you read best." |
| 11 | 4:25–4:40 | Back to results → **Share card** (next to Share my result) → the card image opens in a new tab; show it. | "And every result is a link you can send someone, with your own number on it." |
| 12 | 4:40–5:00 | Home page, still. | "Texas gave people the power to choose, but not the time to read more than 150 labels. Wattch reads them, checks its own work, and shows what your plan really costs. AI reads, code decides. Thanks for watching." |

Narration ≈ 455 words (rows 1–12, counted Nov 19) → about 3:15 of talking at 140 wpm. The rest of the 5:00 is the wall
animation, the pause on the reveal, typing and scrolling — keep those pauses; don't rush to fill them. Hard stop 5:30.

**Optional line for scene 7 (+10 s)** — scroll to "Ask yourself before you sign": "Under every bill line there's a
sentence saying where it comes from, and the page writes questions from the plan's own fine print, like: will I use
1,000 kilowatt-hours every single month? For this home, no — six months a year, 750 dollars."
With both optional bits the video is about 5:15; with 10c too, about 5:30 — right at the cap, so only add 10c if the rest runs short.
Drop order if you run long: 10c first, then the scene-7 line, then 10b. (10c checked Nov 16: the header button reads
"Español" at 1920 wide — on phones it's "ES" — and the Spanish reveal says "más al año"; switching lands at the top of the page, checked live; src/components/LangSwitch.tsx, src/lib/i18n.ts.)

**If something breaks while recording**
- /wall is slow → use /demo?speed=slow (same numbers, plays on its own at 10 s a scene, ← → keys, space pauses) for
  scenes 4–6, and say "here's the walk-through". Or drop in the matching clip from docs/SHOTS.md.
- Live re-check fails (provider site down) → it says so in plain words; say "the provider's site is down right now,
  which is exactly why Wattch keeps the last checked copy" and move on.

**Checked against the code (Claude Code, Dec 22; labels re-read Dec 22, first read Nov 16)**
Dec 22, scripts/refresh-numbers.ts: Houston 172 / 157 verified / 142 ranked / #69 / $372; Dallas 170 / 152 / 137 ranked / #105 / $530 (13 labels per city unread: provider pages blocked or timed out). Scene 6: $146 (Houston locked 12+); scene 9: $381, $150, 5 months (scripts/video-facts.ts). Nov 16–20 lines below are history:
172 / 171 / 143 / #69 / $378 / $125 / 1,000 kWh / 6 months: scripts/headline.ts at 1,100 kWh with seasons.
6.1¢: plan 36372 `ptc.k1000` (Dec 22 list; Nov 16 was 6.2¢, plan 33633). $208 locked: seen in clip 06-locked-12 (Nov 19). Scene 9 "$378 … $150 … 5 months …
Switch now": seen in clip 09-current-plan. Dallas (Nov 16 clip 10b-dallas): $530, rank 82 among 125; Dallas Dec 22: $530 / #105 of 137 (refresh-numbers.ts). 7 trap kinds: trapGuide.ts.
"More than 150": Power to Choose listed 172 Houston plans on Nov 16 and 157 on Nov 19 (scripts/delisted.ts, free).
Never say the state "lists" or "puts" this plan first: its default page hides bill-credit plans (docs/SOURCES.md). Say "the lowest
advertised price when I read them". On Nov 19 the live list had SimpleSaver 12 at 6.1¢, just under Simple Saver 3.
Scene 8 on Simple Saver 3 (live, Nov 20 00:40): the re-check answered in 1.5 s — the provider re-issued the file but it
still prints the same 3 prices, so the page says so. That's a good moment: "the file changed, the prices didn't".
Clicks (all found in the code): "Average home" (UsagePicker), "Read every plan" (UsagePicker), "Price locked 12+ months"
(Wall), "Check this label again now" (LiveCheck), "Already on a plan" (CurrentPlan), "Share card" (ShareButton),
header "Traps" (layout). Still do one dry run on the live site before recording.
