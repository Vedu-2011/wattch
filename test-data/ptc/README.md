# Saved Power to Choose page (for the extension check)

- `results-77002.html`: the real results page at https://www.powertochoose.org/en-us/Plan/Results for ZIP 77002
  with "See all" picked (143 plans), saved Dec 21 2026 (10:19 PM PT, Dec 22 in Texas) from a headless browser. The page's own
  default filter is on ("Plans without a minimum usage fee/credit and plans without tiered pricing"), so bill-credit plans aren't in it. Scripts, comments and inline
  event handlers were stripped so it can't run anything; the table markup is untouched.
- `site/Content/...`: the page's own CSS and images from powertochoose.org (provider logos and web fonts left out).

Used by `node scripts/ext-check.mjs`, which loads `extension/` unpacked and serves this copy instead of the
real site. `node scripts/ext-live.mjs` runs the same extension on the live site.
