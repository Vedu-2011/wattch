# Label refresh — Dec 19/20 2026 (job wt2-010) — STEP 1 ONLY (dry run). Full refresh NOT done yet.

Dry run = `npx tsx scripts/refresh.ts --area all` and `npx tsx scripts/delisted.ts --dry`, run Dec 19 2026 evening PT. Free, nothing written to data/.
Last read in the repo: Houston 2026-11-16T07:03Z (171 verified, 1 mismatch of 172), Dallas 2026-11-16T08:32Z (154 verified, 16 unread, 2 mismatch of 172).

| | Nov 16 snapshot | Power to Choose now (dry-run output) |
|---|---|---|
| Houston plans in snapshot no longer listed | 12 (data/delisted.json) | 29 of 172 (17 newly gone, 0 came back) |
| Houston new plans not in snapshot | — | 29 |
| Houston advertised price (1,000 kWh) changed | — | 108 |
| Houston fine-print link moved | — | 83 |
| Dallas–Fort Worth no longer listed | 13 | 28 of 172 (15 newly gone, 0 back) |
| Dallas new plans | — | 26 |
| Dallas price changed / link moved | — | 102 / 81 |
| Labels the AI reader must re-read | — | 150 Houston + (Dallas count printed by the script) — about $1.01 at the script's estimate for Houston |

Examples the script printed (advertised 1,000 kWh price): Reliant Power On 13 15.2¢ → 13.6¢; Simple Value 12 (TXU) 18.5¢ → 14.5¢; Speedy 13 (Express) 15.2¢ → 12.3¢.

## Why it stopped
`--apply` needs ANTHROPIC_API_KEY. The job says to copy `.env.local` from the home folder, but that copy is blocked by a deny rule in this session
(`cp ... .env.local was blocked by a deny rule`), and the key is not in the shell environment. I did not work around the block.

## To finish (one command once a key is available)
```
cd ~/Hackathons/_worktrees/wattch--data
cp "$HOME/Hackathons/Triple H/.env.local" .env.local        # Vedhanth, or any tab not under this deny rule
npx tsx --env-file=.env.local scripts/refresh.ts --area all --apply   # ≈ $1 Houston + Dallas, under the $5 cap
npx tsx scripts/delisted.ts      # rebuild delisted.json after the new snapshot
npx tsx scripts/headline.ts
```
Then steps 3–7 of the job (headline, docs, gate, push).

---
## Dec 19 2026 ~9 PM PT — full refresh attempt (step 2): BLOCKED, $0 spent
Ran `npx tsx --env-file=.env.local scripts/refresh.ts --area all --apply` and stopped it after ~30 labels.
- Claude reader: every call returned `401 authentication_error: invalid x-api-key` (15 of the first ~31 labels). The key in
  this worktree's .env.local (only line: ANTHROPIC_API_KEY) is rejected by Anthropic: wrong, revoked or expired.
- Anakin.io fetcher: "Out of Anakin.io reads for now" (12) and HTTP 429 (4). No ANAKIN key is in .env.local either;
  the Anakin credits look used up or rate-limited.
- Nothing was written: data/plans.json, plans-dallas.json and delisted.json are unchanged (verified with git status).
  The few data/text/*.txt files the run touched were restored with `git restore`.
- Nov 16 snapshot copied (not moved) to data/archive/2026-11-16/ (plans.json, plans-dallas.json, delisted.json; 680 KB), untracked.
- Paid spend: $0.00 (no successful Claude call).
To unblock: a working ANTHROPIC_API_KEY in .env.local AND Anakin credits/key (ask Vedhanth to check both dashboards), then re-queue job 010 from step 2.

---
## Dec 19 2026 ~11 PM CT — full re-read DONE (replaces the BLOCKED notes above)
Commands: `npx tsx --env-file=.env.local scripts/refresh.ts --area all --apply`, then `npx tsx scripts/delisted.ts`, `npx tsx scripts/headline.ts`, `npx tsx scripts/refresh-numbers.ts`.
AI spend about $0.21 at Haiku 5.5's list price (the script printed $1.073 + $1.036 = $2.11 with rates 10 times too high). Nothing hand-typed.
Unread = never guessed or carried over from Nov 16. Retry: `npx tsx --env-file=.env.local scripts/ingest.ts --area houston --redo-failed` (and dallas).

### Houston: 141 verified, 4 mismatch, 27 unread (of 172)
Unread only because of Anakin.io (no reads / 429): 27 of 27.
- mismatch · 17330 · AMIGO ENERGY — Sustainable Simply Days - 3 · 10.3¢ · Our math didn't match the label.
- mismatch · 24638 · JUST ENERGY — Sustainable Days Bundle - 3 · 10.2¢ · Our math didn't match the label.
- mismatch · 33670 · PRONTO POWER — Power To Choose · 15.9¢ · Our math didn't match the label.
- mismatch · 36326 · PRONTO POWER — Pronto Saver One · 19.8¢ · Our math didn't match the label.
- unread · 31969 · AMIGO ENERGY — Basics PTC - 24 · 15.5¢ · Anakin.io couldn't open this page (429).
- unread · 24621 · AMIGO ENERGY — Basics PTC - 36 · 15.5¢ · Out of Anakin.io reads for now.
- unread · 24328 · AMIGO ENERGY — Power Perks - 12 · 8.9¢ · Out of Anakin.io reads for now.
- unread · 36619 · Express Energy — Flash Value 12 · 7¢ · Out of Anakin.io reads for now.
- unread · 39531 · Express Energy — Flash Value 18 · 7¢ · Anakin.io couldn't open this page (429).
- unread · 21212 · Express Energy — Speedy 12 · 12¢ · Out of Anakin.io reads for now.
- unread · 38979 · Express Energy — Speedy 13 · 12.2¢ · Out of Anakin.io reads for now.
- unread · 35884 · FRONTIER UTILITIES — Frontier Power Saver 12 · 12.4¢ · Out of Anakin.io reads for now.
- unread · 22013 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 12 Choice · 13.9¢ · Out of Anakin.io reads for now.
- unread · 39488 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 13 Choice · 13.9¢ · Anakin.io couldn't open this page (429).
- unread · 28131 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 18 Choice · 13.9¢ · Anakin.io couldn't open this page (429).
- unread · 24540 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 24 Choice · 14.2¢ · Out of Anakin.io reads for now.
- unread · 39675 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 7 Choice · 13.1¢ · Anakin.io couldn't open this page (429).
- unread · 31957 · JUST ENERGY — Basics PTC - 60 · 15.5¢ · Anakin.io couldn't open this page (429).
- unread · 24644 · JUST ENERGY — Smart Choice - 12 · 8.9¢ · Out of Anakin.io reads for now.
- unread · 26302 · Octopus Energy — Octo Simple 12 · 11.9¢ · Out of Anakin.io reads for now.
- unread · 35724 · Octopus Energy — Octo Simple 14 · 11.9¢ · Out of Anakin.io reads for now.
- unread · 35736 · Octopus Energy — Octo Simple 18 · 13.5¢ · Out of Anakin.io reads for now.
- unread · 35859 · Octopus Energy — Octo Simple 3 · 10.3¢ · Out of Anakin.io reads for now.
- unread · 37239 · Octopus Energy — Octo Simple 6 · 10.9¢ · Out of Anakin.io reads for now.
- unread · 31979 · TARA ENERGY — Basics PTC - 24 · 15.5¢ · Anakin.io couldn't open this page (429).
- unread · 27803 · TARA ENERGY — Basics PTC - 36 · 15.5¢ · Out of Anakin.io reads for now.
- unread · 24340 · TARA ENERGY — Value Choice - 12 · 8.9¢ · Out of Anakin.io reads for now.
- unread · 31495 · TRIEAGLE ENERGY LP — Simple Savings 12 · 14.2¢ · Out of Anakin.io reads for now.
- unread · 36599 · TXU ENERGY — Simple Value 12 · 13.9¢ · Out of Anakin.io reads for now.
- unread · 38991 · Veteran Energy — Basic 11 · 12.2¢ · Out of Anakin.io reads for now.
- unread · 36630 · Veteran Energy — Basic 12 · 12¢ · Out of Anakin.io reads for now.

### Dallas–Fort Worth: 141 verified, 2 mismatch, 27 unread (of 170)
Unread only because of Anakin.io (no reads / 429): 26 of 27.
- mismatch · 33671 · PRONTO POWER — Power To Choose · 16.9¢ · Our math didn't match the label.
- mismatch · 36762 · PRONTO POWER — Pronto Fall 2026 · 16.5¢ · The label's own charges (16.6¢ per kWh plus a $0.39 daily fee) come to 18.9¢ / 17.8¢ / 17.2¢, not the 18.2¢ / 16.6¢ / 15.8¢ it prints.
- unread · 31967 · AMIGO ENERGY — Basics PTC - 24 · 15.5¢ · Out of Anakin.io reads for now.
- unread · 24338 · AMIGO ENERGY — Basics PTC - 36 · 15.5¢ · Out of Anakin.io reads for now.
- unread · 22774 · AMIGO ENERGY — Power Perks - 12 · 10.3¢ · Out of Anakin.io reads for now.
- unread · 36618 · Express Energy — Flash Value 12 · 7.1¢ · Out of Anakin.io reads for now.
- unread · 39519 · Express Energy — Flash Value 18 · 7.1¢ · Out of Anakin.io reads for now.
- unread · 21211 · Express Energy — Speedy 12 · 12.1¢ · Out of Anakin.io reads for now.
- unread · 38982 · Express Energy — Speedy 13 · 12.3¢ · Out of Anakin.io reads for now.
- unread · 22010 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 12 Choice · 14.1¢ · Anakin.io couldn't open this page (429).
- unread · 39486 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 13 Choice · 14.1¢ · Out of Anakin.io reads for now.
- unread · 28133 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 18 Choice · 14.1¢ · Anakin.io couldn't open this page (429).
- unread · 24534 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 24 Choice · 14.4¢ · Anakin.io couldn't open this page (429).
- unread · 39673 · GREEN MOUNTAIN ENERGY COMPANY — Pollution Free e-Plus 7 Choice · 13.4¢ · Out of Anakin.io reads for now.
- unread · 31955 · JUST ENERGY — Basics PTC - 60 · 15.5¢ · Out of Anakin.io reads for now.
- unread · 24642 · JUST ENERGY — Smart Choice - 12 · 10.3¢ · Out of Anakin.io reads for now.
- unread · 31355 · Octopus Energy — Octo Simple 12 · 12.2¢ · Out of Anakin.io reads for now.
- unread · 35727 · Octopus Energy — Octo Simple 14 · 12.2¢ · Out of Anakin.io reads for now.
- unread · 35740 · Octopus Energy — Octo Simple 18 · 13.7¢ · Out of Anakin.io reads for now.
- unread · 35861 · Octopus Energy — Octo Simple 3 · 11.3¢ · Out of Anakin.io reads for now.
- unread · 37292 · Octopus Energy — Octo Simple 6 · 11.4¢ · Out of Anakin.io reads for now.
- unread · 36329 · PRONTO POWER — Pronto Saver One · 21¢ · The label's prices aren't readable in this copy of the fine print.
- unread · 31977 · TARA ENERGY — Basics PTC - 24 · 15.5¢ · Out of Anakin.io reads for now.
- unread · 24348 · TARA ENERGY — Basics PTC - 36 · 15.5¢ · Out of Anakin.io reads for now.
- unread · 22764 · TARA ENERGY — Value Choice - 12 · 10.3¢ · Out of Anakin.io reads for now.
- unread · 31494 · TRIEAGLE ENERGY LP — Simple Savings 12 · 15.2¢ · Out of Anakin.io reads for now.
- unread · 36601 · TXU ENERGY — Simple Value 12 · 14.5¢ · Anakin.io couldn't open this page (429).
- unread · 38993 · Veteran Energy — Basic 11 · 12.3¢ · Out of Anakin.io reads for now.
- unread · 36629 · Veteran Energy — Basic 12 · 12.1¢ · Anakin.io couldn't open this page (429).
