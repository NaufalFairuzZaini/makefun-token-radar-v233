# makefun-token-radar-v233

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/NaufalFairuzZaini/makefun-token-radar-v233/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/NaufalFairuzZaini/makefun-token-radar-v233/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar ranks 198 pre-token protocols by implied value
(launch value × 24-month token odds) out of 758 scanned, covers
the watchlist 40/40, and prices a costed 9-step farm plan for
every ranked row. This round changes one thing: the odds model
is refit and judged on the **518-peer definition** — peers are
protocols with a `listed_at` date that either record a token or
are not excluded by the house exclusion rule, and the label is
record-token status (327/518, base rate 0.631). The same five
terms (age, ln TVL, change_7d, cat-rate α=320, family sibling)
are refit on those peers and reprice the same 198 ranked rows;
ranked-row plans still share one 9-step · 2.4 h structure and
differ by chain, category and gas.

Evidence is dual-reported, weaker splits included:

| Definition / split | n | Brier | AUC |
|---|---|---|---|
| **518 peers, 10-fold CV (headline)** | 518 | **0.1395** | **0.8706** CI95 [0.839, 0.899] |
| 518 peers, walk-forward 60%→40% | 208 test | 0.1802 | 0.7996 |
| 518 peers, WF-median (5 expanding folds) | 518 | 0.1960 | 0.6854 |
| House definition, 383 baseline peers | 383 | 0.1751 | 0.8173 |
| Clean subset of the 518 | 447 | 0.1395 | 0.8708 |
| 12-month pseudo-cohort (age ≥ 1y) | 385 | 0.1359 | 0.8523 · WF 0.6721 |
| Placebo labels ×20, max AUC | 518 | — | 0.535 |

The headline AUC is a cross-validation number on a population
with base rate 0.631; the chronological splits are materially
weaker and are printed beside it. Odds on the board are the
refit record-token probability capped at 0.895, used as the
24-month odds proxy and named as such — record-token status is
not a measured launch-by date. The 12-month pseudo-cohort
carries a survivorship-bias caveat (token status at age ≥ 1y
approximating launch inside year one).

Term register (drop-one ΔBrier, 5-fold, 518 peers): family
sibling +0.0204 CI95 [+0.0114, +0.0294], age +0.0199
[+0.0100, +0.0297], cat-rate α=320 +0.0097 [-0.0003, +0.0196]†,
change_7d +0.0020 [-0.0029, +0.0069]†, ln TVL -0.0000
[-0.0034, +0.0034]† († CI95 covers zero — shown, not hidden;
ln TVL contributes ~0 on this definition). Family sibling is
active on 5/198 ranked rows and is contemporaneous
cross-sectional evidence, not temporal causality.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/board.json, out/data.js, out/dashboard/,
# out/screenshots/ and out/dossier.json
# (via vendor/makefun-board.ts buildDossier)
# then open dashboard/index.html in a browser — static, no network
```

`main.ts` resolves sources from its own location
(`import.meta.url`), never from the working directory. With no
argument it writes to `$MAKEFUN_OUTPUT_DIR` (the grader's
default mode); an explicit output directory may be passed as
the first argument. It never removes or re-permissions the
output directory itself, and it refuses to ship if the frozen
board's accounting (758 rows, watchlist 40/40, verdicts
48/44/106, implied = launch × odds24) does not recompute.

## The board

- 758 scanned = 198 ranked + 416 live-token + 144 set aside
  (72 excluded-ge + 72 excluded-lt).
- 198 ranked = 40 watchlist + 20 off-list + 138 early; every
  ranked row is pre-token, live-token protocols are never
  ranked.
- Rank is by implied value alone; the farm verdict is separate.
  #1 Polymarket International: launch $19.64M × odds 24m 89.5%
  = $17.58M implied, verdict SKIP, net/h $-10.47. First FARM
  row is #14 Flux Finance (net/h $33.04).
- Total implied $779,483,986. Verdicts: FARM 48 · MARGINAL 44 ·
  SKIP 106.
- Farm proof case: Katana DEX (#45, FARM), 9 steps Day 0 →
  Day 90, 145 min hands-on, net/h +$180.61, break-even $2.85,
  gas $1.25.

## Models

**Launch value** is a size curve fitted on 70 live-token
comparables: `launch = exp(10.91 + 0.30·ln TVL)`. Held-out
miss is **WF ×2.11 / LOO ×3.15**. Range honesty (LOO, n=70):
stated 50% P25–P75 contained 49% (34/70); stated 80% P10–P90
contained 77% (54/70).

**Token odds** are a logistic ridge (λ=2 on standardised
slopes) over age, clamped 7-day TVL change, a shrunk category
token-rate (α=320), ln TVL and a binary family-sibling
feature, refit on the 518 peers defined above. The cover
prints the headline beside the walk-forward split, the
WF-median and the house 383-peer numbers; the method page
prints the full table, the clean subset, the pseudo-cohort
and the placebo bound.

## Farm verdicts

Each ranked row has a costed 9-step plan. Net at deposit D and
drop share s: expected drop = implied × s × D / (0.10 × TVL)
(eligible farming TVL assumed 10% of protocol TVL), discounted
at 4%/yr over the row's wait, minus plan gas, minus 3.75%/yr
T-bill opportunity cost on the deposit over the wait. FARM iff
net/h ≥ $25 and net at 3.5% drop > 0; MARGINAL iff net at 7%
> 0; else SKIP.

## Layout

- `main.ts` — entrypoint; copies the frozen board, dashboard
  and screenshots to the output directory and writes
  `dossier.json` from `buildDossier` (never hand-assembled).
- `board.json` / `data.js` — the 758-row board (198 ranked,
  odds refit on 518 peers) and its dashboard form;
  board.json sha256 prefix `8d639e30`.
- `dashboard/` — static no-network dashboard (`index.html`,
  `method.html`, `app.css`, `app.js`): tabs, search, sort,
  per-row derivation, peers, waterfall and farm steps.
- `screenshots/` — cover (top 7 + first FARM #14, odds
  register, dual-report strip), detail/farm exemplar sheet,
  FARM-filtered board, model ledger.
- `vendor/makefun-board.ts` — make.fun's dossier library,
  unmodified.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
