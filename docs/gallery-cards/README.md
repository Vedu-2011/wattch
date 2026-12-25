# Wattch gallery cards (GenHacks): 1600x1000 PNGs

How to rebuild: `node docs/cards/raw-live.mjs` and `node docs/cards/raw-new-home.mjs` retake the pictures from the live site and stop if a number on screen changed. `docs/cards/raw-credit.mjs` retakes card 6. Then `node docs/cards/build-cards.mjs [filter]`. Upload order and captions: CAPTIONS.md.

| # | File | Numbers shown (Dec 22 read) | Where they come from |
|---|---|---|---|
| 1 | card-01-hook.png | $372; #69 of 142 ranked; 157 checked; $146 with 12+ month plans only | live home + /wall?kwh=1100, src/lib/headline.ts |
| 2 | card-02-phone.png | 12.9¢ vs 6.1¢; $372; $146 | raw/phone-result.png, live home |
| 3 | card-03-months.png | 12 monthly kWh numbers; 6 misses x $125 = $750 | raw/live-boxes.json, live /plan/36372?kwh=1100 |
| 4 | card-04-extension.png | $111/mo and $112/mo at 1,100 kWh | raw/ext-live-now.png, live powertochoose.org |
| 5 | card-05-switch-kit.png | plan 17287; $1,331 a year; $111 a month; 10.1¢ real, 10.2¢ sticker; $175 to leave; $49.99 fee | raw/switch-live.png, live /switch/17287?kwh=1100 |
| 6 | card-06-proof.png | -$125.00; total $79.45 | raw-credit.mjs, live site |
| 7 | card-07-usage.png | 157 of 172; 600 / 1,100 / 2,100 kWh buttons | raw/check-box.png, live home |
| 8 | card-08-accuracy.png | 255 of 342 (74.6%); 309 of 342 (90.4%) = Houston 157/172 + Dallas-Fort Worth 152/170 | docs/ACCURACY.md |
| 9 | card-09-check.png | 19.1 / 6.1 / 12.1¢, label and mine | raw/check-live.png, live /plan/36372 |
| 10 | card-10-how.png | 172 plans; 157 passed; 2 did not add up; 13 could not be read | live /how |
| 11 | card-11-action.png | $372; $1,703 vs $1,331 a year; $75; 3 months | raw/current.png, live home |
| 12 | card-12-wall.png | 172 tiles, 157 passed; tile cents = energy charge | raw/wall-tiles.png, live /wall?kwh=1100 |

No expert card. What experts told me is in docs/FEEDBACK.md.
