# Sources — every number Wattch shows comes from one of these

Rule: a stat goes here (with a working link, checked) BEFORE it appears in the UI, deck, Devpost or video.

| What | Source | Link | Checked | Used for |
|---|---|---|---|---|
| Every Houston plan + its label link + the state site's 3 prices | Power to Choose CSV export (PUCT) | https://www.powertochoose.org/en-us/Plan/ExportToCsv | Nov 15 2026 (ingest) | the plan list; "lowest advertised price" = lowest printed price at 1,000 kWh on the full list, bill-credit plans included |
| Why every label prints 500 / 1,000 / 2,000 kWh averages | 16 Tex. Admin. Code § 25.475 (via Cornell LII) | https://www.law.cornell.edu/regulations/texas/16-Tex-Admin-Code-SS-25-475 | planner, Nov 14 — re-check the exact wording before the deck | the self-check |
| Texas seasons (monthly shape) | EIA Form 861M, `sales_revenue.xlsx`, Texas residential sales (MWh) ÷ customers, 2023–2025 (final data) | https://www.eia.gov/electricity/data/eia861m/ (file: https://www.eia.gov/electricity/data/eia861m/xls/sales_revenue.xlsx) | Nov 15 2026, downloaded by Claude Code | `data/seasons.json`; raw rows kept in `data/sources/eia861m-texas.csv`; built by `scripts/seasons.py` |
| Houston seasons (monthly shape) — USED SINCE Nov 15 overnight-2 | ERCOT Backcasted (Actual) Load Profiles 2023, 2024, 2025 (yearly zips → xlsx, one sheet per month, 15-min kWh per profile per day); profiles RESLOWR_COAST + RESHIWR_COAST | https://www.ercot.com/mktinfo/loadprofile/alp | Nov 15 2026, downloaded by Claude Code (zip sha256 2023 742d599d…, 2024 07cf7f8c…, 2025 fe2b962f…) | `data/seasons-houston.json`, monthly extract `data/sources/ercot-coast-residential-monthly.csv`, built by `scripts/houston_seasons.py` |
| How many CenterPoint homes are in each profile | ERCOT "Profile Type Counts" zip → `Profile Type Counts 20261102.xlsx`, sheet Data, rows WEATHERZONE=COAST, TDSPNAME=CENTERPOINT ENERGY | https://www.ercot.com/mktinfo/loadprofile (file https://www.ercot.com/files/docs/2021/10/21/Profile_Type_Counts.zip) | Nov 15 2026 | weights: RESLOWR 1,866,076 + 2,741 = 1,868,817; RESHIWR 650,366 + 193 = 650,559 (`data/sources/ercot-profile-counts-centerpoint-20261102.csv`) |
| Dallas–Fort Worth seasons (added Nov 16) | Same ERCOT Backcasted Load Profiles 2023–2025 (same zips as Houston), profiles RESLOWR_NCENT + RESHIWR_NCENT | https://www.ercot.com/mktinfo/loadprofile/alp | Nov 16 2026, Claude Code (scripts/area_seasons.py; reproduces Houston's shape exactly when run on COAST) | `data/seasons-dallas.json`, extract `data/sources/ercot-ncent-residential-monthly.csv` |
| How many Oncor homes are in each profile (North Central zone) | Same ERCOT "Profile Type Counts 20261102.xlsx", rows WEATHERZONE=NCENT, TDSP=ONCOR ELECTRIC DELIVERY | https://www.ercot.com/mktinfo/loadprofile | Nov 16 2026 | RESLOWR 946,571 + 775 = 947,346; RESHIWR 1,741,919 + 4,009 = 1,745,928 (`data/sources/ercot-profile-counts-oncor-ncent-20261102.csv`, made by scripts/profile_counts.py) |
| Dallas–Fort Worth plan list | Same Power to Choose CSV, TduCompanyName = ONCOR ELECTRIC DELIVERY COMPANY, English | https://www.powertochoose.org/en-us/Plan/ExportToCsv | Nov 16 2026 (172 plans) | `data/plans-dallas.json` |
| Each plan's prices | The plan's own Electricity Facts Label | linked on every plan page | per plan, "read at" time | everything the bill math uses |

## Houston seasons — the numbers (ERCOT Coast profiles, CenterPoint mix, calendar months, 2023–2025)
Shape: Jan 0.708 · Feb 0.627 · Mar 0.671 · Apr 0.780 · May 1.101 · Jun 1.372 · Jul 1.496 · Aug 1.626 · Sep 1.287 · Oct 0.995 · Nov 0.687 · Dec 0.651
→ August ÷ February = 2.59 ("an August bill is about 2.6× a February one"). August ÷ April = 2.08.
Only the SHAPE is used. The profiles' kWh (≈1,335/month mixed) are ERCOT's modeled average home per class, so the
"average home" hint stays on the EIA number below (metered sales ÷ customers).
For comparison: low-winter homes alone Aug 1.69× / Feb 0.56×; high-winter (electric-heat-like) homes Aug 1.44× / Feb 0.84×.
Caveats: profiles are models of a class average, not meter reads; the class split is from one day's counts (Nov 2 2026).

## Dallas–Fort Worth seasons — the numbers (ERCOT North Central profiles, Oncor mix, 2023–2025)
Shape: Jan 1.122 · Feb 0.853 · Mar 0.673 · Apr 0.677 · May 0.891 · Jun 1.257 · Jul 1.418 · Aug 1.528 · Sep 1.157 · Oct 0.851 · Nov 0.693 · Dec 0.880
→ August ÷ February ≈ 1.8; January is above average (65% of Oncor's North Central homes are in the high-winter class, vs 26% of
CenterPoint's). Same caveats as Houston.

## Not used: "Most Houston homes use about N kWh" (checked Nov 16)
Mixing ERCOT's COAST profiles by CenterPoint's home counts gives ≈ 1,335 kWh/month (NCENT/Oncor ≈ 1,355), but I have not
confirmed that ERCOT's backcasted profile values are real per-home kWh rather than a scaled shape, so they are used for
SHAPE only. The usage hint keeps the EIA statewide average (computed in src/lib/seasons.ts from data/seasons.json).

## Texas seasons (old model, replaced) — the numbers (EIA-861M, kWh per residential customer, 3-year average)
Jan 1,140 · Feb 974 · Mar 825 · Apr 798 · May 992 · Jun 1,316 · Jul 1,548 · Aug 1,634 · Sep 1,378 · Oct 1,071 · Nov 821 · Dec 905
→ average 1,117 kWh/month. August ÷ April = 2.05 ("summer uses about twice what spring does").
Shape = each month ÷ 1,117. A user averaging X kWh gets X × shape for each month.

Caveats (say them if asked): statewide Texas, not Houston-only; utilities report by billing month, so each
month partly reflects the month before; real homes vary (a home with gas heat has a flatter winter).

## Outside stats — checked Nov 15–16 2026 (overnight-2, Claude Code)

### VERIFIED — OK to use, with the wording below
- **Akilah Scott-Amos, Spring, Texas (Griddy, Feb 2021)** — https://www.fox7austin.com/news/i-need-help-texans-grapple-with-thousand-dollar-electric-bills
  (FOX 7 Austin, Feb 22 2021; opened Dec 20 2026). "Her daily statements started as $1.64 on February 10 and jumped to $1,089.72 by February 19, according to screenshots provided by Scott-Amos."
  A wholesale-price plan, not a bill-credit plan: say so if asked.
- **EnergyBot "98%"** — page "Electricity Plan Study: Comparing Promised vs. Real Rates", https://energybot.com/electricity-plan-study.html
  (opened Nov 16 2026 ~00:05 PT; page shows no date, only "Copyright © 2026"). Exact quotes:
  - "A 2024 survey conducted in the Dallas and Houston areas…"
  - "Despite 87% of surveyed consumers prioritizing cost, 98% did not select the least expensive option when given a choice."
  - "Participants were provided with the supplier name, plan name, and advertised rates."
  - Interval usage data "from 501 participants in the Dallas and Houston metropolitan areas"; "real rates deviate from expected rates by up to 45%".
  - **How to say it:** "In a 2024 EnergyBot survey of Dallas and Houston shoppers, 98% didn't pick the cheapest plan — even though 87% said cost mattered most."
  - **Caveat (say it in the deck):** EnergyBot is a commercial comparison site (paid by providers for referrals, per news coverage — that article
    didn't load for me, so don't quote it). The survey count isn't on the page; 501 is the usage-data sample. Don't call it "501 people surveyed".

## Competitors, the label rule and Texas market size (read Nov 20, 2026 — each company's own pages)
Read with a web-fetch tool on Nov 20 (Power to Choose pages with curl, because it refuses automated fetchers). Quotes are verbatim.
- **EnergyBot** — usage: "Rankings are generated from rate data and a forecasted cost against your actual usage from your
  utility." Money: "EnergyBot is free to use. When you enroll with a provider through our site, that provider pays us a
  referral fee." / "Referral fees do not influence our recommendations." Proof: "we calculate the full bill rather than
  quoting an energy rate alone." — https://www.energybot.com/about/how-energybot-makes-money.html
  Fine print: tells shoppers to "check the electricity facts label" — https://www.energybot.com/electricity-rates/texas/
- **ComparePower** — usage: "can show you a total annual cost for any plan based on your 12 months of usage history."
  Money: "Energy companies pay us a service fee for referring customers, and because we are advocates for the consumer,
  we'll always keep our services free for the user." Label: "Click on the facts label and watch the magic happen." —
  https://comparepower.com/about/ · "be sure to check the facts label carefully" — https://comparepower.com/answers/
- **ElectricityPlans** — usage: "We'll estimate your bills for every month of the year." —
  https://electricityplans.com/texas/tools/billsmart-electricity-shopping-tools/ · fine print: "we review all of the
  details to find the fine print and hidden fees in each electricity plan"; proof: "we show you all the details of how
  your bill is calculated"; money: "We earn compensation from the electricity provider you select when you enroll through
  our platform." / "Consumers like you never pay a fee to use our site." — https://electricityplans.com/faq/
- **RateKit / Your Real Rate** (read Dec 23, 2026) — public GitHub repo created 2026-10-24T03:19:17Z, last push 2026-11-11, MIT. Its README:
  "The pricing engine behind Your Real Rate, a free iPhone app"; "a plan is **verified** only if the terms read from its label
  reproduce all three average prices it advertises on Power to Choose (500, 1,000 and 2,000 kWh) within 0.1¢ per kWh"; "Plans that
  miss are marked **estimated**. They are never ranked."; "each verified plan is priced month by month for the household's own 12
  months of usage"; "When a provider pays a referral fee, the app says so on that provider's plans." It does have a
  test on saved labels: "A fixture test reads every label in the fixtures and fails if any label that used to verify stops verifying."
  The README doesn't mention AI, a published accuracy rate for a reader, label words lit up or a browser extension. The app itself was not opened. — https://github.com/jacobsaenger/ratekit
- **Kilowhiz** (read Dec 23, 2026; pages say "Updated December 22, 2026") — check: "from what we read, we work out the EFL's own prices at 500, 1,000
  and 2,000 kilowatt-hours (kWh) again." / "If they don't match, we don't price the plan." / "Your assessment cites the exact
  document it priced." — https://kilowhiz.com/methodology · broker: "registered with the Public Utility Commission of Texas as an
  electricity broker, No. BR260211"; founded August 2026; "Each provider's EFL is read by code written for that provider, and a
  model reads only the ones that code can't."; "The math was checked against the bills of real Texas homes." (no rate given) —
  https://kilowhiz.com/about · money: "an unlock fee of $5 + tax, once per home per
  30-day shopping window" and "Some electricity providers pay Kilowhiz when you enroll in one of their plans through our partner
  link." — https://kilowhiz.com/how-we-make-money · usage: "15-minute, daily and monthly meter readings, up to 24 months back" —
  https://kilowhiz.com/your-data. A published accuracy rate for its reader, label words lit up per bill line and a browser extension:
  not seen on the 7 pages read (its signed-in pages and answers section were not read). When it added the check: unknown.
- **Rocket Money** — doesn't compare electricity plans; bill negotiation covers "cable and satellite tv subscriptions,
  internet service providers, cell phone and wireless plans, and home security systems" and is "included in Rocket
  Money's Premium+ tier, which costs $15 per month." — https://www.rocketmoney.com/faq
- **Power to Choose** — "you may use this feature to filter out those plans that feature minimum usage fees/credits and
  tiered rates" and "it is critical that you click the FACT SHEET link and spend time carefully reading the document" —
  https://www.powertochoose.org/en-us/Content/UserGuide · "This website is available to all electric providers to list
  their offers for free." — https://www.powertochoose.org/en-us . The results page
  opens sorted by "PRICE/kWh" (`price_kwh1000_sort`, the 1,000 kWh price) and with "Plans without a minimum usage fee/credit and
  plans without tiered pricing" ticked, so bill-credit plans are hidden until you pick "Show All Plans" (saved copy:
  test-data/ptc/results-77002.html, read Dec 22 Texas time). "The lowest advertised price" in Wattch means the lowest printed
  1,000 kWh price on its full CSV export (row 1 of the table above), not the first plan on that default page.
- **16 TAC §25.475(g)(2)(C)** — average prices "must be expressed in cents per kilowatt hour, rounded to the nearest
  one-tenth of one cent"; (g)(2)(C)(i) "For residential customers, 500, 1,000 and 2,000 kilowatt hours per month".
  (c)(4)(A): a provider's website "must prominently display the EFL for any products offered without a person having to
  enter any personal information". — https://www.law.cornell.edu/regulations/texas/16-Tex-Admin-Code-SS-25-475
- **Texas market size** — ERCOT "administers retail switching for 8 million premises in competitive choice areas" and
  serves "more than 27 million Texas customers" — https://www.ercot.com/about ("nearly 8 million premises" on
  https://www.ercot.com/about/profile). Premises include businesses: say "homes and businesses", not "families".
- Not found on any of these sites: referral fee sizes (so no dollar figure in the deck).

### NOT VERIFIED — do NOT use
- **Peltier / Lieber "$480 per family per year" / "~$4B" / "~11M families"** (ARCHITECTURE.md) — 3 searches (authors + figures + Dallas
  Morning News Watchdog) found no such study or article. Different big numbers exist (winter-storm repricing $4.2B, "$16B overcharges",
  a "$28B overpay" report) but they're about other things — don't swap them in.
- Houston "~45% Hispanic" (reason for the Spanish version) — census.gov QuickFacts blocks automated browsers (Cloudflare) and
  the Census API now needs a key, so I couldn't open the page myself. A search summary says QuickFacts shows 44.1% Hispanic or
  Latino and 47.2% speak a language other than English at home (ACS 2019–2023) for Houston city — Vedhanth: open
  census.gov/quickfacts/houstoncitytexas in a normal browser and copy the exact figures here before using them anywhere.

### Our own numbers are the headline anyway
The strongest stat is ours and is reproducible from the repo (`npx tsx scripts/headline.ts`): modeled for a home averaging 1,100 kWh a month with Houston seasons,
the Houston plan with the lowest advertised price on Power to Choose's full list (Budget Power Prime 12, 6.1¢; re-read Dec 22 2026, Houston) ranks #69 of 142 and costs $372/yr more than the best plan
(Dallas–Fort Worth: SimpleSaver 12, #105 of 137, $530). On the Nov 16 read it was Simple Saver 3, rank 69 among 143 and $378 (Dallas rank 82 among 125, $530). The Dec 22 counts are provisional: 13 labels per city
could not be opened (the provider's page blocked the download or timed out; see the Dec 22 section) and are unranked.

**Codex review fixes (job 030).** Coverage now counts interval slots at the file's own cadence (a month with missing 15-minute readings is not "complete"); the newest 12-month run is searched wherever it sits; only kWh (energy) columns count, generation columns are refused, end-only timestamps are refused; decimal commas and impossible dates/times are refused rather than guessed; the privacy line says the derived totals ride in the page link. Known and left as-is: months under 50 kWh are raised to 50 (the same floor typed months use); a daily-only import is not remembered across page loads (no `t=`, so the "label split" note is dropped after a reload).

### Dec 19 2026 re-read (job wt2-010)
Same Power to Choose CSV export, downloaded Dec 19 2026 (Houston labels last read 11:04 PM CT, Dallas 11:09 PM CT, Dec 19 in Texas time, which is what the plan pages show) by `scripts/refresh.ts --area all --apply`
(label downloads direct; Claude Haiku reads; prices rebuilt from the label's own 500/1,000/2,000 prices). Snapshots: `data/plans.json` (built 2026-12-20T05:04Z), `data/plans-dallas.json`
(2026-12-20T05:09Z). The Nov 16 snapshot is kept in `data/archive/2026-11-16/`. Every number above comes from `npx tsx scripts/refresh-numbers.ts`
(and `--archive data/archive/2026-11-16` for the Nov 16 side). AI spend about $0.21 (Haiku 5.5 list price, $0.10 / $0.50 per million tokens; the script's own estimate said $2.11 because its rates were 10 times too high).
Houston 172 listed → 141 verified / 4 mismatch / 27 unread; Dallas 170 listed → 141 / 2 / 27. All 54 unread are "Anakin.io couldn't open this page" (out of reads or HTTP 429), none because a label was unreadable.
`data/delisted.json` was rebuilt against the new list: 0 plans no longer listed (the snapshot now is the current list).

### Dec 22 2026 re-read (job wt1-060)
Same Power to Choose CSV export, downloaded Dec 22 2026 by `scripts/refresh.ts --area all --apply` (Houston first, then Dallas; label downloads direct, Anakin.io fallback, Claude Haiku reads; prices rebuilt from the label's own 500/1,000/2,000 prices).
Snapshots: `data/plans.json` (built 2026-12-22T06:01Z = 12:01 AM CT Dec 22), `data/plans-dallas.json` (06:08Z). Earlier snapshots kept in `data/archive/2026-11-16/` and `data/archive/2026-12-19/`. Every number comes from `npx tsx scripts/refresh-numbers.ts`, `scripts/headline.ts`, `scripts/video-facts.ts` and `node scripts/archive-diff.mjs <date>`.
AI spend about $0.17 (Haiku 5.5 list price, $0.10 / $0.50 per million tokens; the script's own estimate said $1.73 because its rates were 10 times too high); cap was $5.
Houston 172 listed → 157 verified / 2 mismatch / 13 unread (159 read: 153 direct, 6 through Anakin.io; median 3.5 s a label); Dallas 170 → 152 / 5 / 13 (157 read: 151 direct, 6 Anakin.io).
The lowest advertised price is now Budget Power Prime 12 in Houston (it was Simple Saver 3); in Dallas SimpleSaver 12, Simple Saver 3 and Budget Power Prime 12 tie at 6.2¢. Simple Saver 3 is still verified and ranks 79th among the 142 ranked in Houston.
Against Nov 16 (same plan id kept, price compared): Houston 28 new, 28 gone, 111 prices changed, 33 same; Dallas 25 new, 27 gone, 103 changed, 42 same. Against Dec 19: Houston 8 new, 8 gone, 12 changed, 152 same; Dallas 8 / 8 / 6 / 156.
The 13 unread Houston labels (Dallas has 13 too): Amigo Basics PTC-24 (31969), Basics PTC-36 (24621), Power Perks-12 (24328); Green Mountain e-Plus 12 (22013), 13 (39488), 18 (28131), 24 (24540), 7 (39675); Just Energy Basics PTC-60 (31957), Smart Choice-12 (24644); Tara Basics PTC-24 (31979), Basics PTC-36 (27803), Value Choice-12 (24340).
Why: Green Mountain's label address answers with a small bot-check page (Incapsula), even in a real Chrome; the Amigo, Tara and Just Energy label pages time out (curl got HTTP 522 from Just Energy). They stay "unread", are never priced, and the app says so. Their `data/text/<id>.txt` files are text saved on an earlier read (git: Nov 15 for the Houston ones checked). No price or rank uses them; the accuracy study (docs/ACCURACY.md) did read them.
`data/delisted.json` rebuilt: 0 plans gone in either city. A fresh saved Power to Choose page for ZIP 77002 (143 rows, 2026-12-22) is in `test-data/ptc/results-77002.html`; `scripts/ext-check.mjs` measured 0 of 143 listed prices changed since the read (130 same, 13 unread).
