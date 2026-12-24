# Devpost — Wattch for GenHacks (closes Sat Dec 26, 2 PM PT)

**OLD (v2). Replaced by docs/DEVPOST-genhacks-v3.md. Don't paste from this file.**

Draft by wt2 job 020, Dec 19 2026; numbers redone by wt1 job 060 on Dec 22 2026. Numbers marked ⟲ are from my Dec 22 re-read of every label (`npx tsx scripts/refresh-numbers.ts`; first read Nov 16) and
are provisional: 13 Houston and 13 Dallas labels could not be opened (bot-blocked or timed-out provider pages), so they are shown as unread and unranked until a retry works (docs/SOURCES.md, docs/STATUS.md). Since Nov 16, 28 Houston plans are new and 28 gone, 111 advertised prices changed (`node scripts/archive-diff.mjs`). After any retry re-run refresh-numbers.ts and patch every ⟲. The live site shows the older numbers until fresh-dec22 is merged and deployed. Plain "I" voice. Paste each section into the matching Devpost field.

## Track (pick one on the form)
**AI / Agentic / Cybersecurity / Dev Tools.** Why, in one line: an AI reads the fine print of every Houston plan it can open, and plain code rebuilds each label's three printed prices from what the AI read, so nothing is ranked on faith.
(Alternatives I did not pick: Healthcare & Environmental — it is about money, not health or the planet; Open — the AI track is a closer fit and names the idea.)

## Project name
Wattch

## Tagline — pick one (≤15 words each)
1. The cheapest-looking Texas power plan costs $372 more a year, modeled for a home averaging 1,100 kWh a month. Wattch shows why. ⟲
2. Wattch reads the fine print of every Houston power plan it can open and checks its own work.
3. AI reads the fine print. Code rebuilds the label's prices: 157 of 172 Houston power plans verified. ⟲

Recommended: option 1 — it has the number the judge feels.

**New action (live Dec 20):** "Switch for me" opens the provider's sign-up page with a checklist and a reminder file (the switch kit), and a free Chrome extension puts each plan's true monthly cost under the sticker price on powertochoose.org. The answer ends with a switch, not just a number.

## Opener (first paragraph of the write-up; options in docs/OPENER-OPTIONS.md)
In February 2021, Akilah Scott-Amos of Spring, Texas, saw her daily Griddy statement go from $1.64 to $1,089.72 in nine days. I built Wattch because the real price of a Texas power plan is in the fine print, and a modeled Houston home that averages 1,100 kWh a month over the year pays about $372 ⟲ more a year on the Houston plan with the lowest advertised price (Dec 22 read).
[VEDHANTH: 1–2 sentences, why you built this]

## Awards line (top of the write-up)
**Earlier result for this project:** Honorable Mention, STEM2Connect AI Hackathon 2026. (Planner: confirm this wording before paste.)
**What I changed for GenHacks:** a full redesign, plans dated to the day I read them, a label refresh, and a 3-minute video. (Edit if the redesign does not merge.)

## Try it in 60 seconds
1. Open **https://getwattch.vercel.app** (no login).
2. Leave "Average home" (1,100 kWh) selected and press **Read every plan**.
3. Look at the big number: the Houston plan with the lowest advertised price (read Dec 22) costs **$372 ⟲ more a year** than the best plan (modeled for a home averaging 1,100 kWh a month).
4. Click **Open the fine print of Budget Power Prime 12**, hover the **$125 credit** line, and watch the number light up in the label text.
5. Tap **Español** in the header to see the same page in Spanish.
6. On the result, press **Switch for me** to see the switch kit: the provider's sign-up link and a check-before-you-submit list (https://getwattch.vercel.app/switch/37797 shows one).
7. Open **https://getwattch.vercel.app/extension**, download the zip and load it in Chrome (Extensions → Developer mode → Load unpacked) to see Wattch's cost under each plan on powertochoose.org.
8. On the home page, open **Using your real meter file** and drop in a Smart Meter Texas 15-minute CSV. It is read in your browser and nothing is uploaded. (I only tested it with synthetic files so far; no real Smart Meter Texas file yet.)
Code: https://github.com/Vedu-2011/wattch

## The one result (first screen)
| What I measured | Result | Baseline |
|---|---|---|
| Houston labels rebuilt from the AI's reading to 0.1¢ at 500, 1,000, 2,000 kWh | **157 of 172 ⟲** on the Dec 22 re-read (2 don't add up, 13 couldn't be opened; 171 of 172 on Nov 16) | each label's own three printed prices |
| The Houston plan with the lowest advertised price (Budget Power Prime 12, 6.1¢), modeled for a home averaging 1,100 kWh a month | **#69 of 142 ⟲, $372 ⟲ a year more** (Nov 16: #69 of 143, $378) | the best plan |
| Dallas–Fort Worth, same method | 152 of 170 ⟲ verified, a plan tied for the lowest advertised price there (SimpleSaver 12, 6.2¢) #105 of 137 and $530 ⟲ more (Dec 22) | |
| Shoppers who picked the cheapest plan (EnergyBot 2024 survey, Dallas + Houston) | **2%** (98% didn't, though 87% said cost mattered most) | their own goal |

## Judge's map — where to see each score
| GenHacks lines | Where to look |
|---|---|
| **Impact** (25%) | The $372 reveal on the results page (modeled for a home averaging 1,100 kWh a month); the EnergyBot survey; Spanish page for Houston homes who read Spanish; free, no account. |
| **Technical execution** (25%) | The three-price check table on any plan page; the "How I built it" section; 475 tests; axe 0 issues; the refresh script that only re-reads labels that changed. |
| **Creativity** (25%) | "AI reads, code decides": hover a bill line and its number lights up in the fine print; the wall where every tile is a real plan being stamped. |
| **Presentation** (25%) | The 2:45 video, the 10 gallery cards, and this page. |

## Inspiration
**A modeled Houston home that averages 1,100 kWh a month over the year pays about $372 ⟲ more a year because of one number.** In Houston you have to pick your own electricity plan.
The state's site, Power to Choose, lists the plans and shows one big price for each: what you pay per kWh if you use exactly
1,000 kWh a month. The catch is in a PDF called the Electricity Facts Label. Many plans give a $100–$125 bill credit only in
months you use more than 1,000 kWh. Houston summers go past that. Spring and winter don't.

People get this wrong. In a 2024 EnergyBot survey of Dallas and Houston shoppers, 98% didn't pick the cheapest plan, even though
87% said cost mattered most. (EnergyBot is a comparison company that earns referral fees; quote and caveats are in docs/SOURCES.md.)
[Planner slot: Vedhanth's own 1–2 sentences on why he cares — not written by me.]

I wanted a tool that reads every label so nobody has to, prices a real Houston year, and proves every number it shows.

## What it does
- **Reads every Houston plan it can open.** It pulls the plan list from Power to Choose, opens each plan's fine-print label, and reads it.
- **Your real year, not one number.** Pick a usage, or type 12 months from your bill. ERCOT's grid data shapes the year (an August bill is about 2.6× a February one) and every plan is priced month by month.
- **The reveal.** The Houston plan with the lowest advertised price (Budget Power Prime 12, "6.1¢"; read Dec 22. On Nov 16 and Dec 19 it was Simple Saver 3, "6.2¢") ranks **#69 of 142 ⟲** and costs **$372 ⟲ a year more** (modeled for a home averaging 1,100 kWh a month) than the best plan. A bar chart shows the months that miss the 999 kWh credit.
- **Proof for every number.** Each plan page shows the label text the AI read, with every number the math used highlighted.
- **It helps you act.** "Already on a plan?" does the switching math with your real exit fee and says switch now or wait; a calendar reminder fires 30 days before your contract ends; every result is a share link with your own number on a card.
- **Dallas–Fort Worth and Spanish.** Same pipeline, ERCOT's North Central profile; every page works in Spanish (Español in the header).
- **Dated, not "today".** Every price says it is as of the day I read it, and plans that have left the state's list are marked and never ranked.

## How I built it
**AI reads. Code decides.** The AI never makes a decision or a number on its own.
- **Getting the labels:** the plan list is Power to Choose's CSV export. Most labels are PDFs I open directly; the ones that only load in a real browser go through Anakin.io.
- **Reading:** Anthropic's Claude Haiku 5.5 reads each label into a strict JSON shape (prices, tiers, delivery charges, credits, minimum-use fees, exit fee), checked with zod.
- **Checking:** Texas requires every label to print its average price at 500, 1,000 and 2,000 kWh. TypeScript rebuilds those three prices from what the AI read; all three must match within about a tenth of a cent or the plan is never ranked. A failed read gets one retry with the exact mismatch.
- **Seasons:** ERCOT's 15-minute residential load profiles for the Coast zone (2023–2025), mixed by CenterPoint's home types.
- **Deciding:** bill math, yearly cost, ranking, price cliffs, switching math and every "why" sentence are plain code with 475 tests.
- **Staying fresh:** `npm run refresh` downloads the state's list free and re-reads only labels whose text changed; a free script marks plans that have left the list.

## Challenges I ran into
- **Labels that hide.** Some load only in a browser; I watched the network traffic, found the real PDF address and rewrote those links in code.
- **Confident AI slips.** It read "1,000.01 kWh" as a credit threshold. Because the three-price check catches anything that doesn't add up, I fixed each pattern in code instead of trusting the AI more.
- **The list moves.** Between Nov 16 and Nov 20, 12 Houston plans left the state's list and about 70 changed their price; my Dec 22 comparison with the Nov 16 read found 28 gone and 111 changed. So I stopped saying "today" and date every price.
- **Being honest.** One prepaid plan's label prints prices its own charges don't add up to; the page says exactly what doesn't match instead of forcing it.

## Accomplishments that I'm proud of
- 157 of 172 ⟲ Houston plans verified against their own label on my Dec 22 re-read (171 of 172 on Nov 16), to about a tenth of a cent. The other 13 say "couldn't read this label" instead of guessing.
- Showing why the cheapest-looking plan ranks #69 ⟲ with a bar chart anyone understands.
- Every number on screen traces back to a line of fine print.

## What I learned
How Texas electricity labels work, how to make an AI useful without trusting it (make it show its work, then check the work in code), and that the honest answer is often "it depends on your months."

## What's next for Wattch
- The other Texas utility areas (AEP, TNMP): the pipeline is the same; Dallas took one command and about $0.11 of AI.
- A native Spanish speaker's review of the translations (an AI wrote them; tests only check nothing is missing).
- A nightly label refresh (the script is ready; it needs a scheduler).

## What experts told me, and what I changed
(filled by the planner only from real replies in docs/FEEDBACK.md)

## Resumen en español
Wattch lee la letra pequeña de los planes de luz de Houston que puede abrir y calcula lo que cuesta cada uno en un año real, mes por mes. El plan de Houston con el precio anunciado más bajo el 22 de dic. (6.1¢) cuesta unos $372 ⟲ más al año que el mejor plan (calculado para una casa que usa en promedio 1,100 kWh al mes), porque su crédito de $125 solo llega si usas más de 999 kWh. Una IA lee cada etiqueta y el código revisa los números: si no coinciden con los tres precios que la etiqueta imprime, el plan no se clasifica. Toda la página funciona en español (botón Español).

## Built with (every library, API, template and AI tool)
**Libraries:** next.js 16 · react 19 · typescript · tailwindcss · zod · unpdf · qrcode.react · server-only · vitest · playwright-core · axe-core · eslint · tsx
**APIs and data:** Anthropic Claude API (claude-haiku-5-5) · Anakin.io (browser/scraping API) · Power to Choose CSV export (public) · ERCOT backcasted load profiles (public) · EIA-861M (public, old season model) · Vercel (hosting)
**AI tools:** Claude Haiku 5.5 inside the product (reads each label; never trusted until code rebuilds the three prices) · Claude Code wrote and tested most of the code and wrote the Spanish · Codex reviewed code, edited the November video and checked the write-up claims · Whisper made the video captions · Claude (claude.ai chat) for planning and writing help.
**Templates:** none; created with create-next-app, then written from scratch.
(Planner: check `package.json` once more before paste; it lists axe-core only through the scripts, not as a dependency.)

## Links
- Live: https://getwattch.vercel.app · Code: https://github.com/Vedu-2011/wattch · Video: (add the YouTube link)

## Pictures inside this write-up (P4)
After the opener: docs/gallery-cards/card-01-hook.png (the hook; the card image still shows the older number until retaken). After "What it does": card-04-proof.png (hover the $125). After "How I built it": card-06-how.png (how it works). Before "Try it": card-09-phone.png. After "Try it": card-07-switch-kit.png (Switch for me) and card-08-extension.png (the Chrome extension), built Dec 20 from the live site. Details: docs/gallery-cards/README.md.

## Sources for the opener
- FOX 7 Austin, Feb 22, 2021: https://www.fox7austin.com/news/i-need-help-texans-grapple-with-thousand-dollar-electric-bills ("Her daily statements started as $1.64 on February 10 and jumped to $1,089.72 by February 19, according to screenshots provided by Scott-Amos.") The story says nothing about Wattch; she has not endorsed it.
