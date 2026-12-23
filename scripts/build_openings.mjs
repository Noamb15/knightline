// Builds knightline/openings.json: names from the lichess opening list (CC0), book positions from chess.com's opening links.
//
// Usage: put a.tsv to e.tsv from https://github.com/lichess-org/chess-openings and
// chess.js 0.10.3 (https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.10.3/chess.js) in one folder, make book.json there with
// scripts/chesscom_book.mjs, then run
//   node scripts/build_openings.mjs <folder>
// Without book.json only the lichess list counts as book. The shipped file uses 202,719 public chess.com games.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('Usage: node scripts/build_openings.mjs <folder>'); process.exit(1) }
const Chess = new Function(readFileSync(join(dir, 'chess.js'), 'utf8') + ';return Chess')();

// Must match bookKey() in knightline/index.html.
const bookKey = fen => { let h = 0x811c9dc5; for (const c of fen.split(' ').slice(0, 2).join(' ')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36) };

const names = [], index = new Map(), pos = new Map(), seen = new Map();
for (const f of 'abcde') {
  for (const row of readFileSync(join(dir, f + '.tsv'), 'utf8').trim().split(/\r?\n/).slice(1)) {
    const [, name, pgn] = row.split('\t'), g = new Chess();
    const sans = pgn.split(/\s+/).filter(t => !/^\d+\.+$/.test(t));
    sans.forEach((san, i) => {
      if (!g.move(san)) throw new Error(`Bad move ${san} in ${name}`);
      const epd = g.fen().split(' ').slice(0, 2).join(' '), key = bookKey(epd);
      if (seen.has(key) && seen.get(key) !== epd) throw new Error('Two positions share the key ' + key);
      seen.set(key, epd);
      // Only the last position of a line carries the name. The ones before it are just "in book".
      if (i === sans.length - 1) { if (!index.has(name)) { index.set(name, names.length); names.push(name) } pos.set(key, index.get(name)) }
      else if (!pos.has(key)) pos.set(key, -1);
    });
  }
}
const listed = pos.size, off = new Set(), file = join(dir, 'book.json');
if (existsSync(file)) {
  const b = JSON.parse(readFileSync(file, 'utf8')), not = new Set([...b.off, ...b.out]);
  // A named position that chess.com does not count keeps its name for the title.
  for (const [k, n] of [...pos]) if (not.has(k)) { if (n < 0) pos.delete(k); else off.add(k) }
  for (const k of b.book) if (!pos.has(k)) pos.set(k, -1);
  for (const k of b.off) off.add(k);
}
writeFileSync(new URL('../knightline/openings.json', import.meta.url), JSON.stringify({ names, pos: [...pos].map(([k, n]) => n < 0 ? k : k + ':' + n).join(' '), off: [...off].join(' ') }));
console.log(`${names.length} names, ${listed} positions from the list, ${pos.size} in the file, ${off.size} marked as not book`);
