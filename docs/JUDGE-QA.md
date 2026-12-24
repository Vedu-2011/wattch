# Judge Q&A — short, honest answers

For the live pitch and the Zoom Q&A. Every number is from the repo (`npx tsx scripts/headline.ts`, `data/*.json`, PROGRESS.md)
or from docs/SOURCES.md. ⟲ = changes when the data is refreshed (`npm run refresh`). **[CHECK]** = don't say it until it's sourced.
Say "I" (solo build).

---

**1. How do you know the AI read the label right?**
I don't trust it. Texas makes every label print its own average price at 500, 1,000 and 2,000 kWh. Plain code rebuilds all
three from the numbers the AI read. If all three match to about a tenth of a cent (±0.11¢), the plan is "verified". If not, it's
shown as not verified and never ranked. Houston: 157 of 172 labels verified ⟲ on the Dec 22 re-read (2 didn't add up, 13 couldn't be opened because the provider's page blocked or timed out, and they aren't ranked; it was 171 of 172 on Nov 16). You can watch the check on any plan page.

**2. Then what does the AI actually decide?**
Nothing. It copies numbers off a messy PDF. The bill, the yearly cost, the ranking, the "why" sentence and the questions on each
plan page are all plain code with tests (475 ⟲ tests). Same inputs, same answer, every time.

**3. Why Claude Haiku and not a bigger model?**
The job is reading, not reasoning, and the code check catches mistakes either way. Haiku is fast and cheap enough to read
every label it can open every night: the full Dallas–Fort Worth read (172 labels) cost about $0.11, about 0.07¢ a label (Nov 16 token counts in PROGRESS.md, at Haiku 5.5's list price).
Unchanged labels aren't re-read at all, because the label text's fingerprint (sha256) is compared first.

**4. What if a provider changes its label tomorrow?**
`npm run refresh` downloads the state's plan list (free) and shows what's new, gone, re-priced or moved. `--apply` re-reads only
the labels whose text changed. Every plan Wattch has read also has "Check this label again now", which re-downloads its label live and
re-runs the check.

**5. What's the headline, exactly?**
A modeled Houston home that averages 1,100 kWh a month over the year, with Houston's real seasons from ERCOT grid data: the Houston plan with the lowest
advertised price on Power to Choose's full list (Dec 22), Budget Power Prime 12 at "6.1¢", ranks #69 of 142 ⟲ and costs $372 a year more ⟲ than the best plan (Nov 16 read: Simple Saver 3, rank 69 among 143, $378). Its $125 credit only applies in
months above 999 kWh, so a normal home misses it 6 months a year. Dallas–Fort Worth: the lowest advertised price there is 6.2¢ (three plans tie); SimpleSaver 12, one of them, ranks #105 of 137 ⟲ and costs
$530 more ⟲ (Nov 16: rank 82 among 125, $530).

**6. Isn't 1,100 kWh cherry-picked?**
It's close to the EIA's Texas average (1,117 kWh a month, 2023–2025, docs/SOURCES.md). The slider goes from 200 to 3,000 and
you can type your own 12 months. At some usages the plan with the lowest advertised price really is cheap, and Wattch says so — the gap is computed,
not assumed.

**7. Why does the season shape matter?**
Bill-credit plans are priced for a flat 1,000 kWh. Real homes use about 1.8–2.6× more in August than in February ⟲ (ERCOT
backcasted profiles, mixed by how many CenterPoint or Oncor homes are in each profile type). Mild months fall under the
credit line. That's where the money goes.

**8. Who's it for?**
Anyone in Houston or Dallas–Fort Worth choosing a plan, in English or Spanish. No account, no email, nothing saved.
(Checked Nov 16: across 9 pages, no cookies, no requests to any outside site. Since then the plan wall keeps one flag in the
browser tab so its replay plays once; it holds nothing about you and goes away when the tab closes.)

**9. How is this different from Power to Choose or comparison sites?**
Power to Choose shows each label's 500 / 1,000 / 2,000 kWh prices and tells you to read the fact sheet yourself. Comparison
sites (EnergyBot, ComparePower, ElectricityPlans) already price plans at your usage. I checked their own pages on Nov 20;
quotes are in docs/SOURCES.md. Two go further and do the same kind of check as Wattch. RateKit
(github.com/jacobsaenger/ratekit), the open code behind the Your Real Rate iPhone app, never ranks a plan unless the label's
terms rebuild all three prices it advertises on Power to Choose; its GitHub repo was created on Oct 24, 2026, before I started.
Kilowhiz (kilowhiz.com), a broker's website, won't price a plan if it can't rebuild the label's three prices. I found both on Dec 23.
What Wattch adds, and I didn't see on the pages of theirs I read: a published test of how often the AI reader is right, bill
lines that light up their words in the label, and a Chrome extension on the state's plan site.

**9b. Isn't this Your Real Rate, or Kilowhiz?**
They do the same kind of check. RateKit's repo is older than mine. I found both on Dec 23, after I built Wattch. The parts
I added are in the answer above, and Wattch is a free website with nothing to install.

**10. How would it make money?**
Free for families. The plan: a referral fee when someone switches through Wattch, shown on the page, and computed after the
ranking so money can't change the order. EnergyBot, ComparePower and ElectricityPlans all say on their own sites that
providers pay them when someone enrolls (docs/SOURCES.md). I didn't see a fee size on those three sites on Nov 20, so I don't give a dollar figure.

**11. How big is the market?**
ERCOT counts about 2.5 million CenterPoint homes (2,519,376 residential meters in the Nov 2 2026 profile counts) and about
2.7 million Oncor North Central homes (947,346 + 1,745,928). Statewide: ERCOT says it "administers retail switching for 8 million premises in competitive choice areas"
(ercot.com/about, Nov 20) — homes and businesses, so I say "about 8 million homes and businesses can choose".

**12. Do people really pick the wrong plan?**
In a 2024 EnergyBot survey of Dallas and Houston shoppers, 98% didn't pick the cheapest plan — even though 87% said cost
mattered most. (EnergyBot is a commercial comparison site; the survey size isn't on its page.)

**13. What doesn't it do yet?**
Variable-rate and prepaid plans aren't ranked (their price can change, so a yearly cost would be a guess). Their plan pages still show
today's-price math, with a note that it's only a rough guide. Taxes aren't
included. Areas other than CenterPoint and Oncor (AEP, TNMP) aren't read yet. On the Dec 22 read, 13 labels in each area
couldn't be read (they wouldn't open or weren't readable), and 2 in Houston and 5 in Dallas–Fort Worth didn't add up. They show
as not verified on /how and aren't ranked.

**14. What was the hardest part?**
Labels that don't add up at first: delivery charges folded into other prices, credits written as "1,000.01 kWh", prices hidden
in PDF form fields. Each fix is code, and each fixed plan still has to pass the same three-price check.

**15. What AI tools did you use to build it?**
Claude (claude.ai) for planning and architecture; Claude Code wrote and tested much of the code from my plans; Codex as a
second coding assistant and reviewer before each push; Claude Haiku reads the labels inside the app; Anakin.io opens labels
that need a real browser. Full list in README.md.

**16. Why Spanish?**
Many Texas families shop in Spanish, and the fine print is hardest to read in a second language. Every page people use works
in Spanish (home, results, plan pages, compare, the trap guide, the reminder, the share card). The numbers and "why"
sentences come from the same code in both languages, and a test fails if any English sentence is missing its Spanish one.
The label itself stays in English, because that's the document the provider publishes, and the page says so.
(Don't quote a percentage of Spanish speakers unless it's in docs/SOURCES.md.)

**17. What happens when my contract ends?**
Many plans roll onto a month-to-month rate if you don't pick a new one. The reminder page makes a calendar file with a
reminder 30 days before your end date. Nothing is saved on Wattch: no account, no email.

**18. How do you catch your own mistakes?**
Three ways: the three-price check on every label, 475 ⟲ automated tests (including one that rebuilds every verified label and
one that checks every English sentence has a Spanish one), and a second AI reviewer (Codex) reading each batch of changes before
it's merged. Example: a review caught that Dallas plans were saying their delivery charges came from CenterPoint instead of
Oncor. The math was right; the wording was wrong, and it's fixed.

**19. Why Spanish, and how do you know it's right?**
A lot of Texas families read Spanish best, and the fine print is where people lose money, so the explanation should be in
the language they read. Every page has an Español button (or add `?lang=es`). The numbers can't drift: the math runs once
and only the words change. A test checks that for every plan in both areas, at three usages, each Spanish sentence (the
why line, every bill line, every question) carries exactly the same numbers as the English one (src/lib/i18n.numbers.test.ts).
Other tests check every English sentence has a Spanish one, and a script clicks through the whole Spanish site looking for
leftover English. What stays English on purpose: the label's own text and the AI's notes, because that's what the provider
actually printed. Honest limit: an AI tool wrote the translations and a native speaker hasn't reviewed them yet.

**20. What did you check that a normal user never sees?**
Every page at a 320-pixel phone and a 1920 projector (a script fails if anything sticks out), keyboard-only use (with a skip-to-content link), screen
readers (axe finds 0 issues on 27 pages, Spanish pages don't read English labels aloud, and links that look the same,
like "Compare with #1", say which plan they open), printing (plan and compare
pages fit one sheet), and shared links (each page's preview card is in its own language and city). Checking these
found real bugs, for example the compare table hiding the second plan on phones, the sitemap being invalid XML, and
plans Wattch couldn't read previewing as "the fine print, checked".

**21. What does someone see when I send them a Wattch link?**
A preview card made from the same code as the page, in the page's language and city. A results link shows the gap
between the plan with the lowest advertised price and your best plan; a plan link shows that plan's advertised price, its real yearly cost
and its rank (Budget Power Prime 12: 6.1¢ advertised, $1,703 a year, #69 of 142 ⟲); a compare link shows which plan saves how
much. A test checks the card's rank and gap match the results page.

**22. What kinds of traps did you find?**
Seven, each found by code from the label's own numbers (src/lib/rank.ts `traps`): bill-credit cliffs (a credit only at
1,000 kWh or more), minimum-use fees, credits that need autopay or an extra, 3-month teaser prices, time-of-use pricing,
tiered prices and setup fees. In Houston, 17 ⟲ of the 142 ranked plans have a usage trap (a credit cliff or minimum-use fee; Dallas:
16 ⟲ of 137), the home page's count. The trap guide (/traps) shows a real plan for each kind and what it costs at three usages.

**23. Does Simple Saver 3 still have the lowest advertised price?**
Honest answer: no. On my Dec 22 re-read the lowest advertised price in Houston is Budget Power Prime 12 (6.1¢). In Dallas–Fort Worth three plans tie at 6.2¢, and Simple Saver 3 is one of them. In Houston, Simple Saver 3 was the lowest on Nov 16; prices moved after I read the labels then. That's why the plan wall's answer names the day I read the list ("the state's Dec 22 list"). The
point doesn't change: a plan sorted to the top by its 1,000 kWh price can cost a normal home hundreds more over a year,
and Wattch shows it with the label's own numbers. Plans that leave the state's list are marked on their page and never
ranked (checked free from the state's own export, docs/SOURCES.md).

---

Before the pitch: run `npx tsx scripts/headline.ts` and update every ⟲ number above. Test count: `npm test`.
