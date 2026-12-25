# What if you just paste the label into an AI?

Written by `npx tsx scripts/plain-baseline.ts report` from the saved files. Don't edit it by hand.

**Result: one plain prompt came within 1% of Wattch's yearly cost on 273 of 309 (88.3%; 84.3%–91.5%) of the labels, and within 5% on 278 of 309 (90.0%; 86.1%–92.8%).**
Multiplying the label's own 1,000 kWh price by the kWh, with no AI, came within 1% on 281 of 309 (90.9%; 87.2%–93.7%) and within 5% on 286 of 309 (92.6%; 89.1%–95.0%).

**So a plain prompt does well when Wattch didn't have to add a delivery charge (within 1% on 242 of 248, 97.6%). It falls to 31 of 61 (50.8%) when it did, because the label doesn't print it; the label's own average price already includes delivery, so simple multiplying gets 56 of 61 there. Multiplying fails on plans with a usage credit or a minimum-use fee: 1 of 22, against 18 for the prompt.**

## Read this first
- **The answer key is Wattch's own engine**, checked against the three prices printed on each label. It is not a real bill.
- **Only plans Wattch could verify are in the test.** That favors Wattch, so this is not a score for Wattch. It only measures the plain prompt and the simple rules.
- The answer key counts autopay and paperless-billing credits, like the site does. 27 plans have one, and the prompt doesn't mention them. Taking the year with or without those credits as right, the plain prompt is within 1% on 275 of 309 (89.0%; 85.0%–92.0%).
- One model (`claude-haiku-5-5`, the same one the app's reader uses), one prompt, one run. Another model, prompt or run could do better or worse.
- The labels are public, and I saw them while building Wattch. This is not a held-out set.
- I asked about all 309 verified plans that have saved label text. Verified plans left out because no text was saved: 0.

## The prompt
Frozen in commit `3b53ba3f02606cbbd61bfb7bae42c636b893e608` with the scoring rules, before the first call (2026-12-25T08:09:03.758Z). Last reply: 2026-12-25T08:14:00.962Z.

```text
Here is the Electricity Facts Label for a Texas electricity plan:

{label}

A home uses this much electricity each month:
{months}

What would this home pay for the year? End with ANSWER: $<number>
```

`{label}` is the full saved label text. `{months}` is the site's default home, 1,100 kWh a month on average, shaped like that city's year. The other settings were the API's defaults, with room for 16,000 output tokens. Every label got one reply; a call was only sent again if no reply came back (0 needed that). Replies cut off at the token limit: 0.

## All labels
A label with no usable number counts as a miss. The middle error is the median gap in dollars a year, over the labels that got a number.

**Both cities**

| Who answers | Gave a number | Within 1% (95% range) | Within 5% (95% range) | Middle error |
|---|---|---|---|---|
| Plain prompt | 309 of 309 | 273 of 309 (88.3%; 84.3%–91.5%) | 278 of 309 (90.0%; 86.1%–92.8%) | $0.01 |
| Label price × kWh | 309 of 309 | 281 of 309 (90.9%; 87.2%–93.7%) | 286 of 309 (92.6%; 89.1%–95.0%) | $7.93 |

**Houston**

| Who answers | Gave a number | Within 1% (95% range) | Within 5% (95% range) | Middle error |
|---|---|---|---|---|
| Plain prompt | 157 of 157 | 143 of 157 (91.1%; 85.6%–94.6%) | 145 of 157 (92.4%; 87.1%–95.6%) | $0.01 |
| Label price × kWh | 157 of 157 | 141 of 157 (89.8%; 84.1%–93.6%) | 145 of 157 (92.4%; 87.1%–95.6%) | $6.68 |

**Dallas–Fort Worth**

| Who answers | Gave a number | Within 1% (95% range) | Within 5% (95% range) | Middle error |
|---|---|---|---|---|
| Plain prompt | 152 of 152 | 130 of 152 (85.5%; 79.1%–90.2%) | 133 of 152 (87.5%; 81.3%–91.8%) | $0.01 |
| Label price × kWh | 152 of 152 | 140 of 152 (92.1%; 86.7%–95.4%) | 141 of 152 (92.8%; 87.5%–95.9%) | $8.13 |

The plain prompt was more than 1% too low on 32 labels and more than 1% too high on 4.

## Where it goes wrong
Groups picked before the run.

**Labels where the site did not have to add a delivery charge**

| Who answers | Gave a number | Within 1% (95% range) | Within 5% (95% range) | Middle error |
|---|---|---|---|---|
| Plain prompt | 248 of 248 | 242 of 248 (97.6%; 94.8%–98.9%) | 246 of 248 (99.2%; 97.1%–99.8%) | $0.01 |
| Label price × kWh | 248 of 248 | 225 of 248 (90.7%; 86.5%–93.7%) | 229 of 248 (92.3%; 88.3%–95.0%) | $7.96 |

**Labels where the site had to add the area's delivery charge, taken from other verified labels (the prompt was not told it)**

| Who answers | Gave a number | Within 1% (95% range) | Within 5% (95% range) | Middle error |
|---|---|---|---|---|
| Plain prompt | 61 of 61 | 31 of 61 (50.8%; 38.6%–62.9%) | 32 of 61 (52.5%; 40.2%–64.5%) | $9.09 |
| Label price × kWh | 61 of 61 | 56 of 61 (91.8%; 82.2%–96.4%) | 57 of 61 (93.4%; 84.3%–97.4%) | $7.28 |

24 of those labels are filled-in forms whose numbers came out of the PDF as run-together text, so part of the trouble there is my text copy, not the model. On those 24 alone, the plain prompt came within 1% on 14 of 24 (58.3%; 38.8%–75.5%) and within 5% on 15 of 24 (62.5%; 42.7%–78.8%).

**Plans with a usage credit or a minimum-use fee**

| Who answers | Gave a number | Within 1% (95% range) | Within 5% (95% range) | Middle error |
|---|---|---|---|---|
| Plain prompt | 22 of 22 | 18 of 22 (81.8%; 61.5%–92.7%) | 18 of 22 (81.8%; 61.5%–92.7%) | $0.01 |
| Label price × kWh | 22 of 22 | 1 of 22 (4.5%; 0.8%–21.8%) | 1 of 22 (4.5%; 0.8%–21.8%) | $893.96 |

**Plans without either**

| Who answers | Gave a number | Within 1% (95% range) | Within 5% (95% range) | Middle error |
|---|---|---|---|---|
| Plain prompt | 287 of 287 | 255 of 287 (88.9%; 84.7%–92.0%) | 260 of 287 (90.6%; 86.7%–93.5%) | $0.01 |
| Label price × kWh | 287 of 287 | 280 of 287 (97.6%; 95.1%–98.8%) | 285 of 287 (99.3%; 97.5%–99.8%) | $7.53 |

## Why the 36 misses missed
I read these replies by hand after the run. Sorting them changes no score.

| What happened | Labels |
|---|---|
| It left out a delivery charge the label doesn't print, so the answer is far too low. Every one of these replies says so. (Three of them, dallas/29302, 29361 and 29295, also misread a base charge that was run together with the energy price in my text copy.) | 28 |
| It treated a credit you have to sign up for or claim differently than Wattch: a $200 claim-it-yourself credit that Wattch leaves out (SmartEnergy), or an autopay credit it counted once instead of every month (Octopus). These answers are about as fair as mine. | 4 |
| The label's numbers were run together in my text copy, and it guessed which was which. | 2 |
| It read the right numbers and then added two of them wrong. | 2 |
| **Total** | **36** |

## The plan each one would call cheapest
Among the plans the site ranks in that city. "Extra" is Wattch's yearly cost for that pick minus Wattch's lowest yearly cost, so Wattch's own extra is $0 by definition.

**Houston**

| Who picks | Plan it calls cheapest | Real place | Extra a year |
|---|---|---|---|
| Plain prompt | Discount Power, Saver 7 (2 tied) | #42 of 142 | $272.57 |
| Lowest advertised 1,000 kWh price | Budget Power, Prime 12 | #69 of 142 | $372.08 |
| Label price × kWh | Budget Power, Prime 12 | #69 of 142 | $372.08 |

**Dallas–Fort Worth**

| Who picks | Plan it calls cheapest | Real place | Extra a year |
|---|---|---|---|
| Plain prompt | SOUTHERN FEDERAL POWER LLC, SoFed Try Us Out - 3 | #24 of 137 | $264.01 |
| Lowest advertised 1,000 kWh price | AP GAS & ELECTRIC (TX) LLC, SimpleSaver 12 (3 tied) | #105 of 137 | $529.93 |
| Label price × kWh | AP GAS & ELECTRIC (TX) LLC, SimpleSaver 12 (3 tied) | #105 of 137 | $529.93 |

This is one pick per city, so read it as an example, not a rate. The real #1 in both cities is a 3-month plan, priced as if its rate lasted all year.

The prompt's picks come from replies that say delivery is left out. Someone who read those warnings and skipped those 28 answers would get: Houston, JUST ENERGY Sustainable Living Bundle - 3 (#1, $0.00 extra a year); Dallas–Fort Worth, Companion Energy Companion Pro + Perks 3 (#6, $25.25 extra a year).

## Speed and cost
- One plain call took 4.6 s at the median and 10.5 s at the 95th percentile, with 6 calls at a time. The Mac was running other jobs too: load average 28.41–44.4 (middle 32.9).
- The whole run cost $0.2438, or $0.00079 a label, at $0.1 in and $0.5 out per million tokens. The median reply used 1,052 output tokens, thinking included.
- The saved accuracy study is a different job (the app's own reader): it started all 172 Houston labels within 66 s with 6 at a time (first label start to last label start, run 1). The plain call's time is not the app reader's time.

## The labels the app's AI reader missed on its own
From the saved 3-run accuracy study: 87 of 342 labels were not verified in at least 2 of 3 runs. 70 of those 87 are verified in the site's data (read 2026-12-22). This table only describes them; nothing in the reader was changed.

| Cause | Labels | One real plan (what the site does with it) | What the live app does with the group |
|---|---|---|---|
| No label text saved: nothing readable at the label link | 12 | GREEN MOUNTAIN ENERGY COMPANY, Pollution Free e-Plus 13 Choice, Houston (not verified: no label text to read) | 12 not verified: no label text to read |
| The prices the AI gave are not in the label's text | 26 | Ranchero Power, No Contract Advantage, Houston (verified: code reads it (form-field reader)) | 24 verified: code reads it (form-field reader); 2 verified: the live build's own AI read passed |
| The label does not print the delivery charge | 37 | CIRRO ENERGY, Smart Simple 12, Houston (verified: code adds the utility's delivery charge) | 37 verified: code adds the utility's delivery charge |
| Other price mismatch, cause not known from the saved rows | 12 | PRONTO POWER, Power To Choose, Houston (not verified: the math still doesn't match) | 5 not verified: the math still doesn't match; 4 verified: the live build's own AI read passed; 2 verified: code reads it (Pronto label reader); 1 verified: AI read plus a code fix |
| **Total** | **87** | | |

## Files
- `data/study/plain/replies.jsonl`: every raw reply with tokens, dollars and milliseconds
- `data/study/plain/summary.json`: every number above, plus one row per plan
- `data/study/plain/misses.json`: the 87 missed labels, one row each
- `data/study/plain/miss-notes.json`: the misses of the plain prompt, sorted by hand
- `data/study/plain/run.log` and `sessions.json`: what the run printed, with the commit it checked against
- `src/lib/study/plainBaseline.ts`: the prompt and the scoring rules
