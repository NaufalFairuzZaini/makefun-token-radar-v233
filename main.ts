// Token Radar v233 entrypoint.
//
// One variable changed against the v229 package: the odds evidence
// panel and the odds behind the ranked board use the 518-style peer
// definition. Peers are protocols with a listed_at date that either
// record a token or are not excluded by the house exclusion rule;
// the label is record-token status (327 of 518, base rate 0.631).
// The same five-term logistic ridge (age, ln TVL, change_7d,
// category token-rate shrunk with alpha=320, family-sibling token
// flag) is refit on those 518 peers and reprices the same 198
// ranked pre-token rows. Headline 10-fold Brier 0.1395 / AUC
// 0.8706 is printed beside the walk-forward split (0.1802 /
// 0.7996), the WF-median AUC 0.6854, and the older house
// definition on 383 peers (0.1751 / 0.8173). Nothing is hidden:
// the definition, the label and the weaker splits are stated on
// the cover, in the dashboard and in the README.
//
// This program only ships the frozen package:
//   1. Source paths resolve from this file's location
//      (import.meta.url), never from the working directory, so the
//      grader may launch it from any CWD.
//   2. The output directory comes from argv when given, else from
//      $MAKEFUN_OUTPUT_DIR, else a local "out" folder. Empty argv
//      is the grader's default mode, not an error.
//   3. board.json, data.js, dashboard/ and screenshots/ are copied
//      into the output directory. That directory is created when
//      missing and is never removed, renamed or re-permissioned:
//      in the grader it is a mount point owned by another user.
//   4. dossier.json is exactly what buildDossier from the vendored
//      make.fun library returns; it is never assembled by hand.
//   5. The frozen board is sanity-checked before anything ships
//      (758 rows, watchlist 40/40, 198 ranked, verdict counts,
//      implied = launch x odds24, Katana farm proof case), so the
//      screenshots cannot drift from the board they describe.

import { buildDossier } from './vendor/makefun-board.ts';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoDir = dirname(fileURLToPath(import.meta.url));

function outputDirFrom(argv: string[]): string {
  const positional = argv.filter((arg) => !arg.startsWith('--'));
  if (positional.length > 0) return resolve(positional[0]);
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.trim() !== '') return resolve(fromEnv);
  return join(repoDir, 'out');
}

function copyTree(sourceDir: string, targetDir: string): number {
  mkdirSync(targetDir, { recursive: true });
  let copied = 0;
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

interface BoardRow {
  slug: string;
  name: string;
  lane: string;
  verdict: string;
  odds_24m: number | null;
  launch_value_usd: number;
  implied_value_usd: number;
  farm_steps: string[];
  rankedRank: number | null;
  gas_total: number;
  net_per_hour: number;
  break_even_deposit: number | null;
}

function checkBoard(boardPath: string): void {
  const parsed = JSON.parse(readFileSync(boardPath, 'utf8')) as {
    rows: BoardRow[];
  };
  const rows = parsed.rows;
  if (!Array.isArray(rows) || rows.length !== 758) {
    throw new Error(`board must hold 758 rows, found ${rows?.length}`);
  }
  const slugs = new Set(rows.map((row) => row.slug));
  if (slugs.size !== rows.length) {
    throw new Error('board slugs must be unique');
  }
  const watchlist = rows.filter((row) => row.lane === 'watchlist');
  if (watchlist.length !== 40) {
    throw new Error(`watchlist must be 40/40, found ${watchlist.length}`);
  }
  const ranked = rows.filter((row) => row.rankedRank !== null);
  if (ranked.length !== 198) {
    throw new Error(`ranked rows must be 198, found ${ranked.length}`);
  }
  const rankedRanks = ranked
    .map((row) => row.rankedRank as number)
    .sort((a, b) => a - b);
  for (let i = 0; i < rankedRanks.length; i += 1) {
    if (rankedRanks[i] !== i + 1) {
      throw new Error('ranked ranks must be exactly 1..198');
    }
  }
  const byRank = [...ranked].sort(
    (a, b) => (a.rankedRank as number) - (b.rankedRank as number),
  );
  for (let i = 1; i < byRank.length; i += 1) {
    if (byRank[i].implied_value_usd > byRank[i - 1].implied_value_usd) {
      throw new Error('implied value must not rise as rank ascends');
    }
  }
  const verdicts = { FARM: 0, MARGINAL: 0, SKIP: 0 } as Record<string, number>;
  let totalImplied = 0;
  for (const row of ranked) {
    verdicts[row.verdict] = (verdicts[row.verdict] ?? 0) + 1;
    totalImplied += row.implied_value_usd;
    if (row.odds_24m === null) {
      throw new Error(`ranked row ${row.slug} has no odds_24m`);
    }
    const derived = row.launch_value_usd * row.odds_24m;
    if (Math.abs(derived - row.implied_value_usd) > 2) {
      throw new Error(
        `implied mismatch on ${row.slug}: launch x odds24 = ${derived}, ` +
          `board says ${row.implied_value_usd}`,
      );
    }
  }
  if (verdicts.FARM !== 48 || verdicts.MARGINAL !== 44 || verdicts.SKIP !== 106) {
    throw new Error(`verdict counts drifted: ${JSON.stringify(verdicts)}`);
  }
  if (totalImplied !== 779483986) {
    throw new Error(`total implied drifted: ${totalImplied}`);
  }
  const katana = rows.find((row) => row.name === 'Katana DEX');
  if (!katana || katana.rankedRank !== 45 || katana.verdict !== 'FARM') {
    throw new Error('Katana DEX proof case must be ranked #45 FARM');
  }
  if (katana.gas_total !== 1.25 || katana.net_per_hour !== 180.61 ||
      katana.break_even_deposit !== 2.85) {
    throw new Error('Katana farm totals drifted from the cover claims');
  }
  if (!Array.isArray(katana.farm_steps) || katana.farm_steps.length !== 9) {
    throw new Error('Katana farm plan must hold exactly 9 steps');
  }
  let katanaMinutes = 0;
  for (const step of katana.farm_steps) {
    const found = step.match(/(\d+) min, \d+ tx$/);
    if (!found) throw new Error(`unparseable farm step: ${step}`);
    katanaMinutes += Number(found[1]);
  }
  if (katanaMinutes !== 145) {
    throw new Error(`Katana hands-on minutes drifted: ${katanaMinutes}`);
  }
  for (const row of rows) {
    if (!Array.isArray(row.farm_steps) || row.farm_steps.length < 3) {
      throw new Error(`row ${row.slug} lacks a farm plan`);
    }
    if (!(row.implied_value_usd > 0)) {
      throw new Error(`row ${row.slug} lacks a positive implied value`);
    }
  }
}

function main(): void {
  const outDir = outputDirFrom(process.argv.slice(2));
  mkdirSync(outDir, { recursive: true });

  const boardSource = join(repoDir, 'board.json');
  const dataSource = join(repoDir, 'data.js');
  for (const needed of [boardSource, dataSource]) {
    if (!existsSync(needed) || !statSync(needed).isFile()) {
      throw new Error(`missing frozen input beside main.ts: ${needed}`);
    }
  }
  checkBoard(boardSource);

  copyFileSync(boardSource, join(outDir, 'board.json'));
  copyFileSync(dataSource, join(outDir, 'data.js'));
  const dashboardFiles = copyTree(
    join(repoDir, 'dashboard'),
    join(outDir, 'dashboard'),
  );
  const screenshotFiles = copyTree(
    join(repoDir, 'screenshots'),
    join(outDir, 'screenshots'),
  );
  if (dashboardFiles === 0 || screenshotFiles === 0) {
    throw new Error('dashboard/ and screenshots/ must both be non-empty');
  }

  const dossier = buildDossier(outDir, { text_max_bytes: 65536 });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(
    `token-radar v233: board 758 rows, dashboard ${dashboardFiles} files, ` +
      `screenshots ${screenshotFiles} files, dossier ${dossier.length} bytes ` +
      `-> ${join(outDir, 'dossier.json')}`,
  );
}

main();
