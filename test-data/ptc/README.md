# Saved Power to Choose page (for the extension check)

- `results-77002.html`: the real results page at https://www.powertochoose.org/en-us/Plan/Results for ZIP 77002
  with "See all" picked (144 plans), saved Dec 20 2026 from a headless browser. Scripts, comments and inline
  event handlers were stripped so it can't run anything; the table markup is untouched.
- `site/Content/...`: the page's own CSS and images from powertochoose.org (provider logos and web fonts left out).

Used by `node scripts/ext-check.mjs`, which loads `extension/` unpacked and serves this copy instead of the
real site. `node scripts/ext-live.mjs` runs the same extension on the live site.
