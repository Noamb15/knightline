// Downloads Stockfish.js into knightline/engine/. The files are too big to keep in the repo.
//
// Usage: node scripts/get_engine.mjs
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_TGZ = 'https://registry.npmjs.org/stockfish/-/stockfish-19.0.2.tgz';
const SHA512 = '07S8KS41u7LbhlI3cgdl//zeJtBk9/ul3Q2FId9gWXNRXCoNn3D+iURp8DxYDEZtXhrx8lk6MeZR/jg46/eKIA==';
const FILES = {
  'bin/stockfish-19-single.js': 'stockfish-19-single.js',
  'bin/stockfish-19-single.wasm': 'stockfish-19-single.wasm',
  'bin/stockfish-19-lite-single.js': 'stockfish-19-lite-single.js',
  'bin/stockfish-19-lite-single.wasm': 'stockfish-19-lite-single.wasm',
  'Copying.txt': 'Copying.txt',
};

const out = fileURLToPath(new URL('../knightline/engine/', import.meta.url));
if (Object.values(FILES).every(f => existsSync(join(out, f)))) { console.log('The engine is already in knightline/engine/.'); process.exit(0) }

console.log('Downloading Stockfish.js 19.0.2...');
const res = await fetch(URL_TGZ);
if (!res.ok) throw new Error('Download failed: HTTP ' + res.status);
const tgz = Buffer.from(await res.arrayBuffer());
if (createHash('sha512').update(tgz).digest('base64') !== SHA512) throw new Error('The download does not match the expected checksum.');

const tmp = mkdtempSync(join(tmpdir(), 'knightline-'));
try {
  writeFileSync(join(tmp, 'sf.tgz'), tgz);
  // Run inside the folder: GNU tar on Windows reads "C:" in a path as a remote host.
  execFileSync('tar', ['-xzf', 'sf.tgz'], { cwd: tmp });
  mkdirSync(out, { recursive: true });
  for (const [from, to] of Object.entries(FILES)) copyFileSync(join(tmp, 'package', from), join(out, to));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log('Done: knightline/engine/');
