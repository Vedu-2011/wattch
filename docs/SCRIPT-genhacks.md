# GenHacks video script — Wattch (2:45, hard cap 3:00)

wt2 job 020, Dec 19 2026. GenHacks: video ≤ 3:00 on YouTube or Vimeo. No AI voice (Vedhanth's standing rule, Dec 22 2026): his own
recorded voice, or captions only. The live video (1:58, his voice) is https://youtu.be/Tq39I4gHmR8.
Numbers marked ⟲ are from the Dec 22 re-read (`npx tsx scripts/refresh-numbers.ts`; provisional: 13 labels per city unread). The clips in video/raw still show the Nov 16 numbers ($378, #69 of 143, Simple Saver 3 as the lowest advertised price): re-record after fresh-dec22 is live, or say "Nov 16" on those shots.
Narration ≈ 360 words (~2:35 at 140 wpm) + pauses = 2:45. Captions on every line (P3). Music bed low, free, credited.

## Hook (the person + the number)
This script's hook uses the checked survey and a modeled home that averages 1,100 kWh a month over the year. If Vedhanth has a real family story (his own home's bill), swap it into line 1.

## Script
| # | Time | On screen | Narration | Re-record after redesign? |
|---|---|---|---|---|
| 1 | 0:00–0:15 | **Number card first**: "$372 ⟲ more a year" in huge type with "modeled for a home averaging 1,100 kWh a month" under it, then cut to the results page with the $ counting up (04-05-wall-reveal) | "The Houston plan with the lowest advertised price costs $372 more a year than the best plan, for a modeled Houston home averaging 1,100 kilowatt-hours a month. I built Wattch to show why." | YES (results page restyled) |
| 2 | 0:15–0:35 | Home page, scroll the stat tiles | "In Houston you pick your own power plan. The state site sorts plans by one number: the price if you use exactly 1,000 kilowatt-hours. In a 2024 survey of Dallas and Houston shoppers, 98 percent didn't pick the cheapest plan, even though 87 percent said cost mattered most." | YES |
| 3 | 0:35–0:50 | Average home → **Read every plan** → the wall, tiles stamping | "Wattch opens every fine-print label it can and reads it. An AI reads. But I don't trust the AI." | YES |
| 4 | 0:50–1:15 | Wall, then zoom on the three-price check (plan page table) | "Texas makes every label print its price at three usages. My code rebuilds those three prices from what the AI read, and they must match to a tenth of a cent. 157 of 172 check out ⟲ on my Dec 22 re-read. The 13 I couldn't open say so, and only the ones that check out get ranked." | YES |
| 5 | 1:15–1:45 | Reveal: the year bars; point at the months under the 1,000 line | "That plan, 6.1 cents, ranks number 69 of 142 ⟲. Its 125-dollar credit needs more than 999 kilowatt-hours. This home misses it six months a year, so the credit never comes." | YES |
| 6 | 1:45–2:10 | Press **Open the fine print of Budget Power Prime 12** → hover the energy line and the **$125 credit** so the number lights in the label | "Every number is provable. Hover a bill line and the exact number lights up in the real label." | YES |
| 7 | 2:10–2:25 | **Already on a plan?** → `simple saver` → switch/wait answer | "And if you're on a plan, Wattch does the switching math with your real exit fee and says switch now or wait." (This is the action: it finishes the job.) | YES |
| 8 | 2:25–2:35 | Tap **Español**; the reveal reads "más al año" | "Everything works in Spanish too. Same math, same check." | YES |
| 9 | 2:35–2:42 | Expert line slot, only if a real, quote-approved reply exists in docs/FEEDBACK.md; otherwise skip | "[Planner fills from a real reply, by role unless written permission.]" | n/a (text card) |
| 10 | 2:42–2:45 | End card: "Wattch · getwattch.vercel.app · Prices as of the day I read them" | "AI reads. Code decides. Try it at getwattch dot vercel dot app." | Card is new |

## Production list (P3)
- 0–5 s: caption + number card, no logo intro. Result on screen by 0:15 (row 1). Zoom (200%) on the $372 (modeled for a home averaging 1,100 kWh a month) and on the three-price table.
- Captions burned in, one sentence at a time. Low music bed (free, credited in the description and in "Built with").
- Clean cuts, no dead air on typing; speed up typing 2×. End on the call to action.
- Thumbnail: title "$372 more a year?" (modeled for a home averaging 1,100 kWh a month) + the year bars, same card style as the gallery (see GALLERY-genhacks.md).
- Mic check: quiet room; record 10 s and listen.

## Shot list and what must be re-recorded after the wt1 redesign
Source clips: docs/SHOTS.md (video/raw/, 1920×1080, Nov 20, against the Nov 16 data).
| Clip | Use in row | Status |
|---|---|---|
| 01-home | 2 | **Re-record** (hero restyled) |
| 03-pick-usage | 3 | **Re-record** |
| 04-05-wall-reveal | 1, 3, 5 | **Re-record** |
| 07b-pick-plan-page | 4, 6 | **Re-record** |
| 09-current-plan | 7 | **Re-record** |
| 10c-espanol | 8 | **Re-record** |
| 12-home-end | 10 | Replace with the new end card |
Every clip changes (colors, type, layout), so plan one fresh pass of `node scripts/video-shots.mjs` after the redesign merges **and**
the label refresh lands, then record the live screen with his voice. Do not mix old and new clips: the look would jump.
Fallback if the live site is slow: `/demo?speed=slow` plays the same scenes on its own.
Do a dry run on the live site before the take; the first load once took 30 s.

## Checked against
Numbers and order from docs/SCRIPT.md (Nov 20 check) and docs/SOURCES.md (EnergyBot wording). The "$372 ⟲" (modeled for a home averaging 1,100 kWh a month), "#69 of 142 ⟲", "157 of 172 ⟲",
"6 months ⟲" figures are from scripts/headline.ts and scripts/refresh-numbers.ts on the Dec 22 re-read (Houston: miss the credit 6 months a year, $750; same as Nov 16). They WILL move again if the 13 unread labels per city are ever opened.
