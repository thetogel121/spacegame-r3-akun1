// Starlight Salvage entrypoint: copies game/ and screenshots/ into the
// output directory and writes dossier.json from them, using the vendored
// make.fun game library. Deterministic: two runs produce identical bytes.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyClean(src, dest) {
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
}

mkdirSync(out, { recursive: true });
copyClean(join(root, 'game'), join(out, 'game'));
copyClean(join(root, 'screenshots'), join(out, 'screenshots'));

writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
}));

// Final line: the entrypoint is done once the dossier is on disk.
console.log('starlight salvage dossier written to ' + join(out, 'dossier.json'));
