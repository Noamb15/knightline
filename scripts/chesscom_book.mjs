// Works out chess.com's opening book from public games and writes <folder>/book.json for build_openings.mjs.
//
// Every public game carries an opening link such as ".../openings/Queens-Pawn-Opening-Zukertort-Variation-3.Bf4-Nf6-4.e3".
// The last move in it is the last move chess.com counts as book, so all positions after it are not book.
// Checked against 143 Game Reviews whose links end in a move of the game: the last Book label was that move every time.
//
// Usage (chess.js 0.10.3 in the folder, see build_openings.mjs):
//   node scripts/chesscom_book.mjs collect <folder> <minutes>   adds public games to <folder>/games.jsonl, one request at a time
//   node scripts/chesscom_book.mjs book <folder>                reads them and writes <folder>/book.json
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const lines = f => existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean) : [];
const wait = ms => new Promise(r => setTimeout(r, ms));

async function get(path) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch('https://api.chess.com/pub/' + path, { headers: { 'User-Agent': 'knightline-openings/1.0' } });
    if (r.ok) return r.json();
    if (r.status !== 429) return null;
    await wait(20000 * (i + 1));
  }
  return null;
}
async function collect(dir, minutes) {
  const out = join(dir, 'games.jsonl'), doneFile = join(dir, 'players.txt'), end = Date.now() + minutes * 6e4;
  const seen = new Set(lines(out).map(l => JSON.parse(l)[0])), done = new Set(lines(doneFile)), groups = [];
  const some = (list, n) => list.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  for (const t of ['GM', 'IM', 'WGM', 'FM', 'CM', 'NM']) groups.push(some((await get('titled/' + t))?.players || [], 250));
  for (const c of ['US', 'GB', 'IN', 'CA', 'DE', 'FR', 'BR', 'IL', 'AU', 'PH', 'ES', 'IT', 'PL', 'MX']) groups.push(some((await get(`country/${c}/players`))?.players || [], 400));
  for (let i = 0; i < 400 && Date.now() < end; i++) for (const group of groups) {
    const user = group[i]; if (!user || done.has(user) || Date.now() > end) continue;
    const months = (await get(`player/${user}/games/archives`))?.archives || [], pick = months.slice(-1);
    if (months.length > 6) pick.push(months[Math.floor(months.length * .7)]);
    for (const m of pick) for (const g of ((await get(m.split('/pub/')[1]))?.games || []).slice(-150)) {
      const id = g.url.split('/').pop(), link = g.pgn?.match(/\[ECOUrl "[^"]*\/openings\/([^"]+)"/)?.[1];
      if (!link || g.rules !== 'chess' || /\[SetUp/.test(g.pgn) || seen.has(id)) continue;
      const moves = g.pgn.split('\n\n').pop().replace(/\{[^}]*\}/g, '').replace(/\d+\.+/g, ' ').split(/\s+/).filter(x => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x));
      seen.add(id); appendFileSync(out, JSON.stringify([id, link, moves.slice(0, 36).join(' ')]) + '\n');
    }
    appendFileSync(doneFile, user + '\n');
  }
  console.log(seen.size, 'games');
}

/* What a link says about a game: how many half-moves are book, or null when it names no move of this game. */
const bare = s => s.replace(/[+#=]/g, '');
export function linkEnd(link, moves) {
  const m = link.match(/(\d+)(\.\.\.|\.)([^.]+)$/); if (!m) return link === 'Undefined' ? 0 : null;
  const i = 2 * m[1] - 2, t = bare(m[3]), w = moves[i] && bare(moves[i]), b = moves[i + 1] && bare(moves[i + 1]);
  return m[2] === '...' ? (b === t ? i + 2 : null) : w === t ? i + 1 : w && b && w + '-' + b === t ? i + 2 : null;
}
/* games: [{link, moves, keys}], keys being the position after each move. */
export function findBook(games) {
  const at = new Map(), add = (link, key) => { if (!at.has(link)) at.set(link, new Set()); at.get(link).add(key) };
  for (const g of games) {
    g.end = linkEnd(g.link, g.moves); if (!g.end) continue;
    add(g.link, g.keys[g.end - 1]);
    /* "Name-5.Nf3-Nh6" also says where "Name" alone ends: just before the first listed move. "..." means moves were left out. */
    const s = g.link.match(/(-|\.\.\.)(\d+)(\.\.\.|\.)/), start = !s || s[1] === '...' ? 0 : 2 * s[2] - (s[3] === '...' ? 1 : 2);
    if (start > 0 && start < g.end) add(g.link.slice(0, s.index), g.keys[start - 1]);
  }
  const place = () => { for (const g of games) if (g.end === null) { const k = at.get(g.link); for (let i = g.keys.length - 1; k && i >= 0; i--) if (k.has(g.keys[i])) { g.end = i + 1; break } } };
  place();
  /* Names still without a position: the deepest position that at least 80% of the games with that name share. */
  const left = new Map(); for (const g of games) if (g.end === null) left.set(g.link, [...(left.get(g.link) || []), g]);
  for (const [link, list] of left) {
    if (list.length < 3) continue; const n = new Map(), depth = new Map(); let best = null;
    for (const g of list) g.keys.forEach((k, i) => { if (g.keys.indexOf(k) === i) { n.set(k, (n.get(k) || 0) + 1); depth.set(k, (depth.get(k) || 0) + i) } });
    for (const [k, c] of n) if (c >= .8 * list.length && (best === null || depth.get(k) / c > depth.get(best) / n.get(best))) best = k;
    if (best !== null) add(link, best);
  }
  place();
  const ends = new Map(), before = new Map(), after = new Map(), count = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const g of games) if (g.end !== null) g.keys.forEach((k, i) => count(i + 1 === g.end ? ends : i + 1 < g.end ? before : after, k));
  const book = [], off = [], out = [];
  for (const k of new Set([...ends.keys(), ...before.keys(), ...after.keys()])) {
    const e = ends.get(k) || 0, a = after.get(k) || 0;
    if (e ? e >= a : !a) book.push(k); else (e || before.has(k) ? off : out).push(k);
  }
  return { book, off, out };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , what, dir, minutes] = process.argv;
  if (what === 'collect' && +minutes > 0) await collect(dir, +minutes);
  else if (what === 'book' && dir) {
    const Chess = new Function(readFileSync(join(dir, 'chess.js'), 'utf8') + ';return Chess')(), g = new Chess(), line = [], keys = [];
    // Must match bookKey() in knightline/index.html.
    const bookKey = fen => { let h = 0x811c9dc5; for (const c of fen.split(' ').slice(0, 2).join(' ')) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36) };
    // Sorted games share their first moves, so only step back to where they part.
    const games = lines(join(dir, 'games.jsonl')).map(l => JSON.parse(l)).sort((a, b) => a[2] < b[2] ? -1 : 1).map(([, link, text]) => {
      const moves = text.split(' '); let i = 0;
      while (i < line.length && line[i] === moves[i]) i++;
      while (line.length > i) { g.undo(); line.pop(); keys.pop() }
      for (; i < moves.length && g.move(moves[i], { sloppy: true }); i++) { line.push(moves[i]); keys.push(bookKey(g.fen())) }
      return { link, moves, keys: [...keys] };
    });
    const b = findBook(games); writeFileSync(join(dir, 'book.json'), JSON.stringify(b));
    console.log(`${games.length} games: ${b.book.length} book positions, ${b.off.length} positions between book positions that are not book`);
  } else { console.error('Usage: node scripts/chesscom_book.mjs collect <folder> <minutes> | book <folder>'); process.exit(1) }
}
