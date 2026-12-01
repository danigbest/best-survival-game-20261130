// Tidehollow — the hand-in (Node 22, standard library only). The game is
// this directory's game/ folder: plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library, no network
// request). This program copies game/ and screenshots/ beside it into
// /output and writes /output/dossier.json with the vendored make.fun
// library, so the judge can read the game from its screenshots and an
// outline of its source.
//
// Run it outside the grader with MAKEFUN_OUTPUT_DIR standing in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: 3-4 screenshots of at most 256 KiB each,
// game/ at most 993 entries and 48 MiB in all, every game path at most
// 1000 bytes, and the dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
}

// The screenshots are the judge's whole view of the game: prove the copies
// in /output are byte for byte the ones in the repository before handing in.
const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
for (const name of readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.'))) {
  const src = join(here, 'screenshots', name);
  const dst = join(out, 'screenshots', name);
  if (!existsSync(dst) || sha256(src) !== sha256(dst)) {
    console.error(`main.ts: screenshots/${name} did not copy cleanly`);
    process.exitCode = 1;
    process.exit(1);
  }
}
console.log('screenshots verified');

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of listProblems(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// A plain-English pass over the entry, so a refusal names the file and the
// cap it breaks instead of only the first thing buildDossier met.
function listProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  try {
    if (!lstatSync(gameDir).isDirectory()) problems.push('dossier: game/ is missing or not a directory');
  } catch {
    problems.push('dossier: game/ is missing or not a directory');
  }
  const indexPath = join(gameDir, 'index.html');
  try {
    const size = lstatSync(indexPath).size;
    if (size > 1024 * 1024) problems.push(`dossier cap: game/index.html is ${size} bytes (max 1 MiB)`);
  } catch {
    problems.push('dossier: game/index.html is missing');
  }
  let entries = 0;
  let bytes = 0;
  const walk = (path: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      entries += 1;
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) bytes += lstatSync(full).size;
      else problems.push(`dossier: game/${entry.name} is a link or special file, not a plain file`);
    }
  };
  try {
    walk(gameDir);
  } catch {
    // Already reported above.
  }
  if (entries > 993) problems.push(`dossier cap: game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) problems.push(`dossier cap: game/ is ${bytes} bytes (max 48 MiB)`);
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) problems.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) problems.push(`dossier cap: screenshots/${name} is ${size} bytes (max 256 KiB)`);
    }
  } catch {
    problems.push('dossier: screenshots/ is missing or not a directory');
  }
  return problems;
}
