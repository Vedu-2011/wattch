# Devpost v3 — Wattch for GenHacks (closes Sat Dec 26, 2 PM PT · feature freeze 1 PM PT)

Draft by wt1 job 110, Dec 23 2026. Replaces docs/DEVPOST-genhacks.md (v2, Dec 22) for the write-up body. Docs only.
Everything between "PASTE START" and "PASTE END" goes into Devpost (about 1,580 words by `wc -w`, incl. the 3 quotes and the tools list). Notes for the planner are below it.
Live check (Dec 23, ~1:40 AM PT, Playwright Chromium): getwattch.vercel.app is still main 5c88145. NOT live yet: accuracy box and
expert section on /how, the 3-month line on the answer, the time-of-use note, /research, the "Check my plan" first screen.
Those are written below only as "coming". Swap lines are in "SWAP WHEN LIVE" at the bottom.

---------------------------------------- PASTE START ----------------------------------------

**Track: AI, Agentic Systems, Cybersecurity, and Dev Tools.** An AI reads the fine print of every Houston power plan it can open, and plain code rebuilds each label's three printed prices from what it read before any plan is ranked.

**Tagline (new for GenHacks):** $372 a year: what a modeled Houston home averaging 1,100 kWh a month loses on the power plan Texas lists first. Wattch reads the fine print and shows why.

**Earlier result:** Honorable Mention, STEM2Connect AI Hackathon 2026. **Video (my own voice, 1:58):** https://youtu.be/Tq39I4gHmR8

## Inspiration
In February 2021, Akilah Scott-Amos of Spring, Texas, saw her daily Griddy statement go from $1.64 to $1,089.72 in nine days (FOX 7 Austin). That was a wholesale-price plan. Today's catch is different, but it's also in the fine print.

The state's plan site, Power to Choose, puts one price up front: the average at exactly 1,000 kWh a month. On Dec 22, the 8 Houston plans with the lowest advertised prices all had the same catch: a $100–$125 bill credit that only arrives in months you use about 1,000 kWh or more. Houston summers pass that. From November to April, the modeled home below doesn't. In a 2024 survey of Dallas and Houston shoppers by EnergyBot, a comparison site that providers pay when people enroll, 98% didn't pick the cheapest plan, even though 87% said cost mattered most.

## What it does
- **The answer in one number.** For a modeled Houston home that averages 1,100 kWh a month over the year, the plan Texas listed first on Dec 22 (Budget Power Prime 12, "6.1¢") ranks #69 of 142 and costs **$372 more a year** than the best plan. "Listed first" means the lowest advertised price at 1,000 kWh on the state's list.
- **The honest catch on that number.** The best plan for that home is a 3-month deal, so its price can change after 3 months and the full $372 isn't guaranteed. Turn on **Price locked 12+ months** and the state's #1 still costs **$146 more a year** than the best 12-month plan (True Value 12).
- **Your real year.** Pick a usage, type 12 months from your bill, or load your Smart Meter Texas file (the file itself never leaves your browser). Every ranked plan is priced month by month.
- **Proof for every number.** Each plan page shows the label the AI read; hover a bill line and its number lights up in the label.
- **It acts.** "Switch for me" opens the plan's sign-up page with a checklist and a reminder file. A free Chrome extension puts each plan's true monthly cost under the sticker price on powertochoose.org.
- **Houston and Dallas–Fort Worth, English and Spanish.**

## How I built it
**AI reads. Code checks. Code decides.**
- **Getting labels:** Power to Choose's free CSV, then each label PDF (Anakin.io for ones that need a real browser).
- **Reading:** Claude Haiku 5.5 copies each label into a strict JSON shape (prices, tiers, delivery charges, credits, exit fee), checked with zod. It decides nothing.
- **Checking:** Texas makes every label print its average price at 500, 1,000 and 2,000 kWh. My TypeScript rebuilds all three from what the AI read. All three must match to about a tenth of a cent, or the plan is never ranked. On the Dec 22 read, 157 of 172 Houston labels passed.
- **Deciding:** bill math, ranking, switching math and every "why" sentence are plain code with tests. Seasons come from ERCOT load data.

## How accurate is the reader?
I had Wattch's AI reader read all 342 saved Houston and Dallas labels **three separate times**, with the same model, prompt and one-retry check as the app, and nothing else helping it. Here is that next to the whole pipeline, which is what the site runs:

| What was tested | Labels verified by the three-price check | 95% range |
|---|---|---|
| AI alone, Houston + Dallas (at least 2 of 3 runs) | **255 of 342 (74.6%)** | 69.7–78.9% |
| Whole pipeline, Houston (Dec 22 read) | **157 of 172 (91.3%)** | 86.1–94.6% |
| Whole pipeline, Dallas–Fort Worth (Dec 22 read) | **152 of 170 (89.4%)** | 83.9–93.2% |

They differ mostly because the pipeline gives code a second chance: of the labels the AI alone missed, it gets 37 by filling in the utility's published delivery charge, and a plain form-field reader handles 24 more.

- **99.1%** (339 of 342) got the same verdict in all 3 runs. Only 3 labels flipped.
- On 40 random verified labels, plain code pulled the contract length and early-exit fee straight from the text. It found them on 38, and all 38 matched the AI.
- The whole study cost **$0.76**.

The study also verified 14 labels the Dec 22 read couldn't open (the pages were blocked or timed out), using label text I saved in November. Getting them to open is my next fix.

## What experts told me, and what I changed
I emailed 21 energy, economics and law experts at universities. **Prof. Ross Baldick** (Professor, Electrical and Computer Engineering, UT Austin) wrote back, and said I could quote him:

> "From my own experience, the most useful thing would be to take my actual historical consumption (eg with hourly or finer scale consumption data) from the most recent year or two and check the total annual cost."

> "I do not think the 1000kWh is a real threshold. In any case, monthly consumption varies over the year as your example shows."

> "I am not an expert on retail tariff design and analysis, but have used comparison websites as a "consumer." As you suggest, they can be very misleading!"

On the 1,000 kWh point: the state's #1 plan does pay its $125 credit only above 999 kWh, so Wattch checks for that. But use does change through the year, so I price 12 different months.

**What I changed:** the same day, I built the Smart Meter Texas upload. Load your meter file and Wattch prices every plan on your real months, and time-of-use plans on your real hours. So far I've only tested it with made-up files. He also asked how time-of-use plans are priced; coming next, each time-of-use plan page will say the label's own split of hours is used every month unless you load meter data.

An energy-policy professor at another university suggested ways to reach the people who set rates; nothing built from that yet.

## What I built for GenHacks
I wrote Wattch's first code on November 15, 2026, two weeks after GenHacks opened on November 1. Since that November version, I added: a full redesign around the real label, Switch for me, the Chrome extension, the Smart Meter Texas upload (Prof. Baldick's suggestion), a fresh read of every label I could open (Dec 22), and the accuracy study.

## Challenges
- **Confident AI slips.** It once read "1,000.01 kWh" as a credit threshold. The three-price check caught it, so I fixed the pattern in code instead of trusting the AI more.
- **The list moves.** Between Nov 16 and Dec 22, 28 Houston plans left the list and 111 changed price. So Wattch never says "today"; every price says the day I read it.

## What I learned
How to use an AI without trusting it: make it show its work, check the work in code, and measure how often it's right.

## What's next
- An open dataset of every plan and its check, free to reuse (CC BY 4.0), for researchers. Built, coming to the site.
- A first screen that starts from your own plan ("Check my plan"). Built, coming to the site.
- Get the labels that wouldn't open (13 in each area); add other Texas utility areas.

## Try it in 60 seconds
1. Open https://getwattch.vercel.app (no login) and press **Read every plan**.
2. Open the state site's #1 fine print and hover the $125 credit line.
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
| Creativity (25%) | "AI reads. Code checks. Code decides.", hover-to-light-up proof, honest 3-month catch, study that tests the AI alone |
| Presentation (25%) | Video in line 3, tagline opens with the number, Try it in 60 seconds, gallery cards (see v2 "Pictures" list) |

## SWAP WHEN LIVE (only after the branch is merged AND checked on getwattch.vercel.app)
- accuracy-study merged → add after the study bullets: "The study box is on the How it works page (/how), and the full method is docs/ACCURACY.md in the repo."
- experts-3mo merged → change "coming next, each time-of-use plan page will say…" to "now each time-of-use plan page says…"; add "His quotes are on /how." In "What I built for GenHacks", add "and a note on how time-of-use plans are priced". Also the 3-month line is then on the answer itself: "The answer says this right under the number, with a button for the 12-month view."
- research-data merged → What's next bullet 1 becomes a What it does bullet: "Researchers can download every plan and its check as a CSV at /research (CC BY 4.0)."
- three.js, react-three-fiber, GSAP and Lenis are in the release branches but not in main 5c88145: keep them in the tools list only once the release is live.
- redesign-hero merged → What's next bullet 2 moves up; Try it step 1 becomes "type your plan's name and press Check my plan".

## Kept out on purpose
- Second professor: role only. No name, no school, no quote. Other experts: only the count.
- No test count in the paste. The release branch (release-genhacks) runs 462 tests in 73 files (Dec 23); use that number if one is wanted.
- [VEDHANTH] 1–2 sentences on why he built it: still a slot only he can fill; not invented.
