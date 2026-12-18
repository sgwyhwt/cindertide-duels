// main.ts — hands Cindertide Duels in: copies game/ and screenshots/ into
// the output directory and writes dossier.json with the kit's buildDossier.
// Runs on Node's standard library only, twice, byte-identical both times.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// The output directory itself may be a mount point the runner cannot
// remove, so empty it entry by entry instead of deleting it. Stale
// entries from an earlier run may be read-only; make them writable first.
function clearDirectory(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    try {
      chmodSync(path, statSync(path).isDirectory() ? 0o755 : 0o644);
    } catch {
      // A vanished entry needs no clearing; rmSync below reports real errors.
    }
    rmSync(path, { recursive: true, force: true });
  }
}

// Copy a tree in sorted order with fixed modes, so two runs of this
// program produce exactly the same bytes regardless of checkout modes.
function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  chmodSync(to, 0o755);
  for (const name of readdirSync(from).sort()) {
    const source = join(from, name);
    const target = join(to, name);
    if (statSync(source).isDirectory()) {
      copyTree(source, target);
    } else {
      copyFileSync(source, target);
      chmodSync(target, 0o644);
    }
  }
}

function handIn(): void {
  for (const part of ['game', 'screenshots']) {
    if (!existsSync(join(REPO_ROOT, part))) {
      throw new Error(`missing ${part}/ beside main.ts`);
    }
  }
  clearDirectory(OUTPUT_DIR);
  copyTree(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  copyTree(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUTPUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  console.log(`Cindertide Duels handed in: dossier.json is ${dossier.length} bytes.`);
}

handIn();
