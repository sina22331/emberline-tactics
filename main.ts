// Emberline's make.fun entry program (Node 22, standard library only).
// The game itself is the static site under game/ — plain files a desktop
// browser plays offline. This program hands it in: it copies game/ and
// screenshots/ from beside this file into the output directory and writes
// dossier.json, the summary the judge reads, using the kit's vendored
// buildDossier. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output, so a local check looks like:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: a 160 KiB dossier text budget, at most four
// screenshots of 256 KiB each, and generous file/size ceilings for game/.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Emberline handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused — ${err.message}`);
    console.error('Fix the named file (screenshot count/size and game/ limits are the usual suspects) and run again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
