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
