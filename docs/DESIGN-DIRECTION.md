# Wattch: design direction (redesign-ui, Dec 19 2026)

> **Dec 24 2026, branch `winner-pattern` (wins over anything older below).** First screen, in this order: the headline
> number, one plain sentence, one button that checks the headline's own plan as a sample, and that plan's real label as the
> picture. Your own plan is one scroll down. Everything is flat: no glow, no 3D, no pinned or sideways scrolling, no
> count-ups, no smooth-scroll library. The one moving thing is the marker stroke crossing the costly line of the label.
> The label, the marker yellow, the fonts and every number are unchanged.

Source: `~/Hackathons/_coord/design/DESIGN-GUIDE.md` (section 6, row "Wattch"). This file refines it; it does not replace it.

## The artifact
**The Electricity Facts Label under a yellow highlighter.**
Every Texas power plan must publish an Electricity Facts Label (EFL). It looks like a Nutrition Facts panel: black type,
thick black bars between sections, a small table of "Average price per kWh" at 500 / 1,000 / 2,000 kWh, and a list of
price components. The catch is always one line of that list (a bill credit that only kicks in at 1,000 kWh, a minimum
usage fee). Wattch is a person who read the label with a highlighter in hand. So the site is built from:

- the label box itself: white stock, black type, thick black rules (2 to 10 px, never thin gray hairlines),
- one fluorescent yellow marker stroke over the line that costs you money,
- monospaced figures for every ¢ and kWh, like the label's table.

## Palette (CSS variables in `src/app/globals.css`; each color has ONE job)
| Token | Hex | Its one job |
|---|---|---|
| `--ink` | `#111110` | Label black: all type and every rule/bar of a label box. |
| `--paper` | `#ffffff` | Label stock: the surface of a label, a form or a panel. |
| `--page` | `#e8e9e5` | The counter the labels lie on (page background). Neutral concrete, not cream. |
| `--tint` | `#f2f3ef` | Quiet fill inside a label: inputs, chips, table stripes. |
| `--ink-2` | `#4a4a45` | Secondary text (about 9:1 on white). |
| `--marker` | `#ffe500` | The highlighter: "read this line" (the costly fine print) and the one main action. |
| `--marker-2` | `#fff3a0` | A lighter highlighter pass: other numbers found in the label, hover. |
| `--loss` | `#c42612` | Money you lose: the real price, months that miss a credit, ✕. |
| `--loss-2` | `#fbe2dc` | Background of a "you lose money here" note. |
| `--ok` | `#0d6e45` | Only ✓: the math rebuilt the label's own prices / money saved. |
| `--ok-2` | `#dcefe3` | Background of a "this checks out" note. |

Old tokens removed: `--volt`, `--volt-2`, `--over`, `--over-2`, `--good`, `--good-2`, `--card`, `--paper-2`, `--sky`
(and the cream `#f5efe3` page).

## Type (next/font/google)
- **Libre Franklin**: label heads and UI. Display at 900 with tight tracking (the EFL / Nutrition Facts title face family);
  body UI at 400 to 500. Huge jumps: hero 4.5 to 6rem vs 1rem body.
- **Source Serif 4**: fine print and long reading text (method page, explanations, the label's small print).
- **DM Mono**: every kWh, ¢ and $ (with `tabular-nums`).
Not used by any other of his projects (guide section 6).

## Signature move
**The marker swipe.** A fluorescent yellow stroke with a slightly ragged, tilted edge lands on the exact line of a real
label that costs money (on home: "Residential Usage Credit $125 per billing cycle when usage >= 1000 kWh"), and a margin
note in plain words explains it. It swipes left to right once on load (instant with reduced motion). Same mark is used
on the plan page's label text, the traps guide and the share card.

## Home first screen
- Hero = the real EFL of the plan with the biggest sticker-vs-real gap in the app's own data (Houston today: Chariot
  Energy GridPlus 12; Dallas: its Oncor twin), drawn from `data/plans*.json` through `heroStats` + the plan's pricing.
  Nothing typed by hand.
- Next to it, one result line: "Advertised 6.9¢ → really 13.7¢" and the 12 months as a meter strip (months under the
  credit line in red).
- ONE action: "See what your plan really costs" → the usage form.
- Nav: Traps, How it works, Sources + language (3 links + language).

## What I remove from today's home page
1. The green pill "171 of 172 labels check out · read 33 days ago" in the header on phones (still on desktop as plain text; full counts on /how).
2. The yellow pill "172 Houston plans · fine print read Nov 16" (becomes the label's own caption).
3. The 3 rounded stat cards (172 / 171 / 17): now one plain ruled facts row below the first screen.
4. The pink rounded carousel card: now a ruled list "More fine print I caught" below the first screen.
5. The capybara with a magnifier floating over the form (Kapi stays as the small logo mark only).
6. The 4-line gray paragraph under the headline: moves below the first screen, set in serif.
7. Rounded white cards with soft shadows everywhere: panels become label boxes (black rule, square corners); cards stay only on clickable things and forms.
8. Pills (rounded-full chips): square-cornered chips.
9. Cream background + Bricolage Grotesque + Inter + JetBrains Mono.
Every caveat stays: long ones live on /how (method) and the plan pages.

## Slop check (DESIGN-GUIDE section 5)
Checked Dec 19, 2026 on the redesign-ui branch, item by item.

| # | Check | Result | What I saw / did |
|---|---|---|---|
| 1 | Squint test | PASS | Blurred, the home page is a white box with thick black bars and one yellow stripe on a cool gray page, next to a huge black headline. It reads as a printed facts label, not "cream page with a number". |
| 2 | Swap test | PASS | The hero is a Texas Electricity Facts Label for GridPlus 12 with CenterPoint delivery lines and a bill-credit line under the marker. Put By the Book, Second Look or Owed on it and it makes no sense. |
| 3 | Zero section-2 tells | PASS (after fixes) | Grep of the diff and of all of src/ for `indigo\|violet\|purple\|Inter\|border-gray-200\|gray-N00\|hairline`: no hits in code (the only hits are two lines in this doc that describe what was removed). Fixed on the way: pills (rounded-full chips, the green freshness pill) made square or plain text; tiny ALL-CAPS eyebrows (traps "Real example", Pipeline, Wall, Demo) now normal case; the numbered "1, 2, 3" yellow circles on /how removed, steps are ruled rows; the trap guide's white-tiles-in-a-tint-box-in-a-card (nested cards) is now one ruled panel; the stat cards and auto-playing pink carousel on home are gone (stats are a ruled list, other traps are a ruled link list). Cards stay only where the box is clickable or holds a form (usage picker, plan-page panels that hold the check button and the bill). |
| 4 | Hero = real data + one action | PASS | The label is built from the app's own data (`heroLabel()` in src/lib/heroLabel.ts, unit-tested against heroStats card 0), and the marked line is the verbatim line from the plan's own label text. One action: "See what your plan really costs". The "See the fine print" text link is secondary. |
| 5 | Under 25 words of small text on the first screen | PASS | Small text on home first screen: award link (6) + label caption (6, "The plan's own Electricity Facts Label") + header freshness line (9) = 21. The usage line moved up to body size. The label itself is the artifact, not caption text. |
| 6 | Before/after shots 375 + 1440 | see handoff | Before: _coord/design/before/wattch-{375,1440}.jpg. After: _coord/design/after/wattch-{375,1440}.jpg (step 9). |
| 7 | Tests, typecheck, lint, Playwright + axe | see handoff | Gate results with the real output lines are in the handoff (step 8). |

Home caveats: the old home had no long caveat block of its own (the "Prices before taxes / open the fine print" line is in the footer on every page and stays there). Nothing was cut from /how; the expert section was added to it.
