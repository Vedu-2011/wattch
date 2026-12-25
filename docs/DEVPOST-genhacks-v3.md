# Devpost v3 — Wattch for GenHacks (closes Sat Dec 26, 2 PM PT · feature freeze 1 PM PT)

Draft by wt1 job 110, Dec 23 2026. Replaces docs/DEVPOST-genhacks.md (v2, Dec 22) for the write-up body. Docs only.
Everything between "PASTE START" and "PASTE END" goes into Devpost (about 1,780 words by `wc -w`, incl. the 3 quotes and the tools list). Notes for the planner are below it.
Live check (Dec 23, 2:20 PM PT, Playwright Chromium): getwattch.vercel.app is main 2ca14e7. See "SWAPPED" at the bottom.

---------------------------------------- PASTE START ----------------------------------------

**Track: AI, Agentic Systems, Cybersecurity, and Dev Tools.** In Wattch, an AI reads the fine print of every Houston power plan it can open. Then plain code rebuilds the three prices printed on each label from what the AI read, and no plan is ranked unless all three match.

**Tagline (new for GenHacks):** $372 a year is what a modeled Houston home averaging 1,100 kWh a month loses on the Houston plan with the lowest advertised price on the state's list. Wattch reads the fine print and shows why.

**Earlier result:** Honorable Mention, STEM2Connect AI Hackathon 2026. **Video (my own voice, 1:58):** https://youtu.be/Tq39I4gHmR8

## Inspiration
In February 2021, Akilah Scott-Amos of Spring, Texas, saw her daily Griddy statement go from $1.64 to $1,089.72 in nine days (FOX 7 Austin). That was a wholesale-price plan. The catch below is different, but it's in the fine print too.

The state's plan site, Power to Choose, shows the price at exactly 1,000 kWh a month first and sorts by it. On Dec 22, the 8 Houston plans with the lowest advertised prices on its full list all had the same catch: a $100–$125 bill credit that only arrives in months you use about 1,000 kWh or more. Houston summers pass that, but from November to April the modeled home below doesn't, so it misses the credit. In a 2024 survey of Dallas and Houston shoppers by EnergyBot, a comparison site that providers pay when people enroll, 98% didn't pick the cheapest plan, even though 87% said cost mattered most.

Sources: [FOX 7 Austin](https://www.fox7austin.com/news/i-need-help-texans-grapple-with-thousand-dollar-electric-bills), [EnergyBot's survey](https://energybot.com/electricity-plan-study.html), [how EnergyBot gets paid](https://www.energybot.com/about/how-energybot-makes-money.html).

## What it does
- For a modeled Houston home that averages 1,100 kWh a month over the year, the Houston plan with the lowest advertised price on the state's full list on Dec 22 (Budget Power Prime 12, "6.1¢") ranks #69 of 142 and costs **$372 more a year** than the best plan. "Lowest advertised price" means at 1,000 kWh a month.
- **What the state's page hides.** Power to Choose hides bill-credit plans like this until you pick Show All Plans; on its default page the gap to the best plan is much smaller. There, the 6 plans tied for the lowest advertised price ("10.2¢") cost at most $15 more a year. They're all 3-month plans too.
- The best plan for that 1,100 kWh home is a 3-month deal, so its price can change after 3 months and the full $372 isn't guaranteed. If you turn on **Price locked 12+ months**, Budget Power Prime 12 still costs **$146 more a year** than the best 12-month plan (True Value 12). The answer page says this right under the number.
- You can pick a usage, type 12 months from your bill, or load your Smart Meter Texas file (the file itself never leaves your browser). Then every ranked plan is priced month by month.
- **Proof for every number.** Each plan page shows the label the AI read; hover a bill line and its number lights up in the label.
- **"Switch for me"** opens the plan's sign-up page with a checklist and a reminder file. There's also a free Chrome extension that puts each plan's true monthly cost under the sticker price on powertochoose.org.
- **Open data.** Researchers can download every plan and its check as a CSV at /research (CC BY 4.0).
- **Houston and Dallas–Fort Worth, English and Spanish.**

## How I built it
**The AI's only job is to copy the label into numbers. My code checks them and makes every decision.**
- **Getting labels:** Power to Choose's free CSV, then each label PDF (Anakin.io for ones that need a real browser).
- **Reading:** Claude Haiku 5.5 copies each label into a strict JSON shape (prices, tiers, delivery charges, credits, exit fee), checked with zod.
- **Checking:** Texas makes every label print its average price at 500, 1,000 and 2,000 kWh. My TypeScript rebuilds all three from what the AI read. All three must match to about a tenth of a cent, or the plan is never ranked. On the Dec 22 read, 157 of 172 Houston labels passed.
- **Deciding:** bill math, ranking, switching math and every "why" sentence are plain code with tests. Seasons come from ERCOT load data.

The rule that every label prints those three prices is [16 TAC §25.475](https://www.law.cornell.edu/regulations/texas/16-Tex-Admin-Code-SS-25-475).

## How accurate is the reader?
I had Wattch's AI reader read all 342 saved Houston and Dallas labels **three separate times**, with the same model, prompt and one-retry check as the app, and nothing else helping it. Here is that next to the whole pipeline, which is what the site runs:

| What was tested | Labels verified by the three-price check | 95% range |
|---|---|---|
| AI alone, Houston + Dallas (at least 2 of 3 runs) | **255 of 342 (74.6%)** | 69.7–78.9% |
| Whole pipeline, Houston (Dec 22 read) | **157 of 172 (91.3%)** | 86.1–94.6% |
| Whole pipeline, Dallas–Fort Worth (Dec 22 read) | **152 of 170 (89.4%)** | 83.9–93.2% |

They differ mostly because the pipeline gives code a second chance: of the labels the AI alone missed, it gets 37 by filling in the utility's published delivery charge, and a plain form-field reader handles 24 more.

- **99.1%** (339 of 342) got the same verdict in all 3 runs, so only 3 labels flipped.
- On 40 random verified labels, plain code pulled the contract length and early-exit fee straight from the text. It found them on 38, and all 38 matched the AI.
- The whole study cost **$0.76**. The summary is on /how, and the full method is docs/ACCURACY.md in the repo.

The study also verified 14 labels the Dec 22 read couldn't open (the pages were blocked or timed out), using label text I saved in November. Getting them to open is my next fix.

**Why not just paste the label into an AI?** I tried it: one plain prompt, the same model, on the 309 labels Wattch had verified, scored against Wattch's own yearly cost (not a real bill).
- The prompt landed within 1% on **273 of 309 (88.3%)**. With no AI, just multiplying the label's 1,000 kWh price by the kWh got 281 (90.9%), but only 1 of 22 on plans with a usage credit or minimum-use fee, where the prompt got 18.
- On the 61 labels that don't print the delivery charge Wattch adds, the prompt got **31 (50.8%)**. 28 answers left delivery out, and they said so.
- Sort by its answers and the "cheapest" plan costs **$273 a year** more than Wattch's cheapest in Houston and **$264** more in Dallas (one pick per city). Sorting by advertised price costs $372 and $530 more.

These are the 309 labels Wattch had verified, not a held-out set.

## What experts told me, and what I changed
I emailed 21 energy, economics and law experts at universities. **Prof. Ross Baldick** (Professor Emeritus, Electrical and Computer Engineering, UT Austin) wrote back, and said I could quote him:

> "From my own experience, the most useful thing would be to take my actual historical consumption (eg with hourly or finer scale consumption data) from the most recent year or two and check the total annual cost."

> "I do not think the 1000kWh is a real threshold. In any case, monthly consumption varies over the year as your example shows."

> "I am not an expert on retail tariff design and analysis, but have used comparison websites as a "consumer." As you suggest, they can be very misleading!"

On the 1,000 kWh point: Budget Power Prime 12 does pay its $125 credit only above 999 kWh, so Wattch checks for that. But use does change through the year, so I price 12 different months.

**What I changed:** the same day, I built the Smart Meter Texas upload. Load your meter file and Wattch prices every plan on your real months, and time-of-use plans on your real hours. So far I've only tested it with made-up files. He also asked how time-of-use plans are priced; now each time-of-use plan page says the label's own split of hours is used every month unless you load meter data.

His quotes are on the How it works page (/how).

## What already exists
I'm not the first to price Texas plans on real usage. EnergyBot and ComparePower do that. Two come closer: RateKit (github.com/jacobsaenger/ratekit), the open code behind the free Your Real Rate iPhone app (its GitHub repo was created on October 24, 2026), and Kilowhiz, a broker's website. When they can't rebuild a plan's three advertised prices, RateKit won't rank it and Kilowhiz won't price it. I found them on December 23, after building my own version of the check. What I add: an AI reader with a published accuracy test, bill lines that light up their words in the label, and a free Chrome extension on the state's own plan site.

## What I built for GenHacks
I wrote Wattch's first code on November 15, 2026, two weeks after GenHacks opened on November 1. Since that November version, I added: a full redesign around the real label, Switch for me, the Chrome extension, the Smart Meter Texas upload (Prof. Baldick's suggestion), a fresh read of every label I could open (Dec 22), the accuracy study, a first screen that starts from your own plan, an open dataset of every plan, and a note on how time-of-use plans are priced.

## Challenges
- The AI once read "1,000.01 kWh" as a credit threshold. The three-price check caught it, so I fixed the pattern in code instead of trusting the AI more.
- Between Nov 16 and Dec 22, 28 Houston plans left the list and 111 changed price, so Wattch never says "today" and every price shows the day I read it.

## What I learned
An AI is still useful when I don't trust it, as long as it shows its work so code can check it and I can measure how often it's right.

## What's next
- Get the labels that wouldn't open (13 in each area); add other Texas utility areas.

## Try it in 60 seconds
1. Open https://getwattch.vercel.app (no login) and press **Read every plan**.
2. Press **Open the fine print of Budget Power Prime 12** and hover the $125 credit line.
3. Turn on **Price locked 12+ months** for the 12-month number.
4. Press **Switch for me**. Tap **Español** for Spanish.

Code: https://github.com/Vedu-2011/wattch

## Built with, and every AI tool I used
**AI tools:**
- **Claude Haiku 5.5** (Claude API), inside the product: copies each label into JSON. Never trusted until code rebuilds the label's prices.
- **Claude Code** wrote and tested most of the code, the interface and the Spanish text (no native speaker has checked it yet).
- **Codex** (OpenAI) reviewed code, edited my November demo video and checked the claims in my write-ups.
- **Claude** (claude.ai chat) helped me plan and write, including drafts of this page.
- **Whisper** made the video's captions from my recorded voice.

I picked the problem and made the rule that AI only reads and code decides. The video is my own voice.

**Libraries:** Next.js 16, React 19, TypeScript, Tailwind CSS, zod, unpdf, qrcode.react, three.js with react-three-fiber, GSAP, Lenis, server-only. Testing: Vitest, Playwright, axe-core, ESLint, tsx.
**APIs and data:** Claude API, Anakin.io (browser API), Power to Choose plan list, ERCOT load profiles, EIA-861M. Hosted on Vercel.
**Templates:** none beyond create-next-app.

----------------------------------------- PASTE END -----------------------------------------

## Rubric map (GenHacks: 25% each)
Source: live rules page blocked by Cloudflare's bot check on Dec 23 (Playwright Chromium), so this uses the saved copy in
_coord/winner-study/future-events/genhacks.md ("Impact, Technical execution (how much was built in the window), Creativity,
Presentation", 25% each). Re-read the live page in the logged-in browser before submit (playbook row 3.17).

| Rubric line | Where it is scored in this write-up |
|---|---|
| Impact (25%) | Inspiration (real person, survey), What it does ($372 / $146, real year, meter upload, Spanish, free), Expert section, What's next (open dataset) |
| Technical execution (25%) | How I built it (three-price check, 157 of 172), How accurate is the reader? (3-run study, CIs, $0.76), What I built for GenHacks |
| Creativity (25%) | The AI only copies and code decides, hover-to-light-up proof, honest 3-month catch, study that tests the AI alone |
| Presentation (25%) | Video in line 3, tagline opens with the number, Try it in 60 seconds, gallery cards (see v2 "Pictures" list) |

## SWAPPED Dec 23, 2:20 PM PT (wt1 job 630)
Release 2ca14e7 is live. I checked /, /how, /wall and /research on getwattch.vercel.app and changed every "coming" line above to what is live.
Only one line still waits for a merge: Try it step 2. Until branch `lowest-advertised` is live, that button still says "Open the state site's #1 fine print".

## Kept out on purpose
- Other experts: only the total email count.
- No test count in the paste. Branch lowest-advertised runs 475 tests in 74 files (Dec 23); use that number if one is wanted.
- [VEDHANTH] 1–2 sentences on why he built it: still a slot only he can fill; not invented.
