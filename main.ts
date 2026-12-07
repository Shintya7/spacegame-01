// Emberlight — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into /output and writes
// /output/dossier.json with buildDossier from the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program runs twice and both runs must write the same bytes: it reads
// nothing but the files beside it, writes in a fixed order, and the dossier
// builder sorts everything it lists, so the output is deterministic.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this competition: the dossier text is capped at
// 160 KiB; at most 4 screenshots of 256 KiB each; game/ holds at most
// 993 files and directories and 48 MiB in all; no path over 1000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isPngOrJpeg(path) {
  const head = readFileSync(path).subarray(0, 8);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return head.equals(png) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}

// My own pre-flight walk: list every problem buildDossier would refuse,
// instead of stopping at the first one, so a local run shows them all.
function preflight() {
  const problems = [];
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  let entries = 0;
  let bytes = 0;
  const walk = (dir, rel) => {
    let items;
    try {
      items = readdirSync(dir, { withFileTypes: true });
    } catch {
      problems.push(`game/${rel || ''} cannot be read`);
      return;
    }
    for (const item of items) {
      const path = rel ? `${rel}/${item.name}` : item.name;
      if (Buffer.byteLength(path) > CAPS.game_path_max_bytes) {
        problems.push(`game/${path} is a path of ${Buffer.byteLength(path)} bytes (max ${CAPS.game_path_max_bytes})`);
      }
      entries += 1;
      const full = join(dir, item.name);
      const st = lstatSync(full);
      if (item.isDirectory()) walk(full, path);
      else if (item.isFile()) bytes += st.size;
      else problems.push(`game/${path} is a link or special file (game/ holds plain files only)`);
    }
  };
  if (!existsSync(gameDir)) problems.push('game/ is missing');
  else walk(gameDir, '');
  if (entries > CAPS.game_max_files) problems.push(`game/ has ${entries} files and directories (max ${CAPS.game_max_files})`);
  if (bytes > CAPS.game_max_bytes) problems.push(`game/ files total ${bytes} bytes (max ${CAPS.game_max_bytes})`);
  const index = join(gameDir, 'index.html');
  if (!existsSync(index)) problems.push('game/index.html is missing');
  else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) problems.push('game/index.html is over 1 MiB');

  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > Math.min(CAPS.screenshots.max, DOSSIER_MAX_IMAGES)) {
      problems.push(`screenshots/ has ${shots.length} files (max ${CAPS.screenshots.max})`);
    }
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: bad name (letters, digits, . _ -, not starting with . or -)`);
      }
      if (lstatSync(full).size > Math.min(CAPS.screenshots.max_bytes, DOSSIER_MAX_BYTES)) {
        problems.push(`screenshots/${name} is over 256 KiB`);
      }
      if (!isPngOrJpeg(full)) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  console.error(`main.ts: entry refused (${problems.length} problem${problems.length === 1 ? '' : 's'}):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
    console.log(`main.ts: wrote ${out}/dossier.json`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    } else throw err;
  }
}
