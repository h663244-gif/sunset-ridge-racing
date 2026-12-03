// Sunset Ridge GP entry: copies game/ and screenshots/ beside this file
// into /output and writes /output/dossier.json with the vendored make.fun
// library, so the judge can read the game from its pictures and text.
// Node 22, standard library only. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Refuse early, with a plain message, when the entry is incomplete:
// the scorer would refuse the same entry, and a local run is where the
// maker reads about it.
const gameDir = join(here, 'game');
if (!existsSync(join(gameDir, 'index.html')) || !statSync(join(gameDir, 'index.html')).isFile()) {
  console.error('main.ts: game/index.html is missing (the page a browser opens, at game/\'s root)');
  process.exitCode = 1;
} else {
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    console.error('main.ts: screenshots/ is missing (it holds the 3 or 4 screenshots, the first by name the cover)');
    process.exitCode = 1;
  } else {
    mkdirSync(out, { recursive: true });
    cpSync(gameDir, join(out, 'game'), { recursive: true });
    mkdirSync(join(out, 'screenshots'), { recursive: true });
    cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

    // The scorer's caps for this competition: the source text cap shapes
    // the dossier's bytes; the rest refuse an entry the scorer would
    // refuse (more than 4 screenshots or one over 256 KiB; game/ over
    // 993 entries or 48 MiB in all, or a path under game/ over 1,000
    // bytes).
    const caps: DossierCaps = {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    };

    try {
      writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    } catch (err) {
      if (err instanceof DossierError) {
        console.error(`main.ts: no dossier.json written: ${err.message}`);
        process.exitCode = 1;
      } else {
        throw err;
      }
    }
  }
}
