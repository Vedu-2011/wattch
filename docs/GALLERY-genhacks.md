# GenHacks gallery plan — Wattch (10 designed cards)

**The cards are built. Use docs/gallery-cards/CAPTIONS.md for the final order and captions; this file is the older plan.**

wt2 job 020, Dec 19 2026. Playbook P2 + 3.1: designed cards (big caption on the image, one idea per card, same style), first card = the hook.
Build them AFTER the wt1 redesign merges, from fresh screenshots (375 + 1440). Read `_coord/design/DESIGN-GUIDE.md` and use Wattch's own
palette and font pair from section 6; no hairlines, no card grids. Numbers marked ⟲ are from the Dec 22 re-read (scripts/refresh-numbers.ts; provisional, 13 labels per city unread). Screenshots in docs/gallery* are the Nov 16 live site: retake after fresh-dec22 is deployed.
Existing raw shots (docs/gallery/, docs/gallery-final/) are only the source, not the final cards.

| # | Shows | Caption (≤12 words) | Source page |
|---|---|---|---|
| 1 | HOOK: huge "$372 ⟲ more a year" with the #69 plan name (Budget Power Prime 12) under it | The Houston plan with the lowest advertised price costs $372 more a year. (Small line: modeled for a home averaging 1,100 kWh a month) | /results (the reveal) |
| 2 | The first screen: pick your plan and usage, "Check my plan" | Pick your usage. Wattch checked 157 of 172 Houston plans. | / |
| 3 | The wall: tiles stamped ✓ one by one | Every tile is a real plan's fine print being checked. | /wall |
| 4 | Proof: hover the $125 credit, number lights up in the label text | Hover a bill line. Its number lights up on the label. | /plan/36372?kwh=1100 |
| 5 | The three-price check table (label vs rebuilt) | The AI reads. My code must rebuild the label's prices. | /plan/33633 |
| 6 | HOW IT WORKS diagram: list → label PDF → Claude reads → code checks → rank | AI reads. Code decides. Nothing ranks unless it checks out. | new diagram (docs, drawn for the card) |
| 7 | The year bars: months that miss the 1,000 kWh credit | Six months a year this home misses the credit. | /results |
| 8 | Phone view (375): the answer card in a phone frame | Your plan's real price, on your phone. | / at 375, after "Check my plan" |
| 9 | Action: "Already on a plan?" → switch now / wait | Already on a plan? Wattch says switch or wait. | /results#current-plan |
| 10 | Expert line slot (only if a real, quote-approved reply exists); otherwise swap for Español card: "más al año" | [Expert by role] or: Every page works in Spanish. | /how or ?lang=es |

Optional if time: Dallas–Fort Worth card ("Lowest advertised price, $530 ⟲ more in Dallas") as card 11.

## Thumbnail idea (video + Devpost cover)
Dark/solid field, the words "$372 more a year?" huge on the left with "modeled for a home averaging 1,100 kWh a month" small under it, the year bars cropped on the right with the 1,000 kWh line, small "Wattch" mark
bottom-left, no AI-art, no gradient. Same type and colors as card 1 so the cover, the video thumbnail and the first gallery card read as one.

## Build notes
- Export 1920×1080 PNG (Devpost shows ~3:2; keep the caption and number in the centre 80%).
- Order = the order above; the numbers in captions must match the live site on the day (re-run headline.ts first).
- Captions and alt text go in the Devpost caption field too.
- No template leftovers: nothing says lorem, TODO or "[Your name]".
