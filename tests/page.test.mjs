// Runs the page's own grading code with a stand-in for chess.js.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../knightline/index.html', import.meta.url), 'utf8');
const script = html.match(/<script>\s*\{([\s\S]*?)\r?\n\}\s*<\/script>/)[1];
const logic = script.slice(0, script.indexOf('/* ---------- drawing'));

let legal = 30;
class Chess { fen() { return 'start' } moves() { return Array(legal).fill({}) } }
const page = new Function('Chess', 'document', logic + ';return{classify,gameRating,readReview,reviewGame,sacrifice(h){hanging=()=>h;see=()=>h.v},swing(f){material=f},torch,setBook,bookKey,linkEnd,bookMoves,set(g){G=g},get(){return G.cls}}')(Chess, {});

const mv = { from: 'e2', to: 'e4', color: 'w' };
page.swing(() => 0);
function label(before, after, n = 30, elo = 1000) {
  legal = n;
  page.set({ fens: ['a', 'b'], moves: [mv], res: [before, after], cls: [], head: { WhiteElo: String(elo), BlackElo: String(elo) } });
  page.classify();
  return page.get()[0].c;
}

test('whole page script compiles', () => { new Function(script) });
test('best move', () => assert.equal(label({ cp: 20, pv: ['e2e4'] }, { cp: -20 }), 'Best'));
test('game rating', () => {
  assert.equal(page.gameRating(90, 1600, 1500, 1), 1900);
  assert.equal(page.gameRating(30, 266, 266, 0), 100);
  assert.ok(page.gameRating(80, 400, 400, 1) > page.gameRating(80, 400, 400, 0));
  assert.ok(page.gameRating(90, 2300, 2300, 1) > page.gameRating(90, 2300, 700, 1));
});
test('the only good move is Great, unless it is a capture', () => {
  const r = { cp: 20, pv: ['e2e4'], cp2: -300 };
  assert.equal(label(r, { cp: -20 }), 'Great');
  assert.equal(label({ ...r, cp2: 0 }, { cp: -20 }), 'Best');
  mv.captured = 'p';
  try { assert.equal(label(r, { cp: -20 }), 'Best') } finally { delete mv.captured }
});
test('a sacrifice is Brilliant only when the game was not won already', () => {
  page.sacrifice({ v: 5, p: 'r' });
  try {
    assert.equal(label({ cp: 300, pv: ['e2e4'], cp2: 100 }, { cp: -300 }), 'Brilliant');
    assert.equal(label({ cp: 774, pv: ['d2d4'], cp2: 762 }, { cp: -760 }), 'Excellent');
  } finally { page.sacrifice({ v: 0, p: null }) }
});
test('only legal move', () => assert.equal(label({ cp: 20, pv: ['e2e4'] }, { cp: -20 }, 1), 'Forced'));
test('a huge loss is a Blunder only if material goes, otherwise a Mistake', () => {
  page.swing(() => -3);
  try { assert.equal(label({ cp: 20, pv: ['d2d4'] }, { cp: 900 }), 'Blunder') } finally { page.swing(() => 0) }
  assert.equal(label({ cp: 20, pv: ['d2d4'] }, { cp: 900 }), 'Mistake');
});
test('the same loss is worse for stronger players', () => {
  const at = elo => label({ cp: 0, pv: ['d2d4'] }, { cp: 100 }, 30, elo);
  assert.deepEqual([at(400), at(1000), at(2500)], ['Inaccuracy', 'Inaccuracy', 'Mistake']);
  const small = elo => label({ cp: 0, pv: ['d2d4'] }, { cp: 45 }, 30, elo);
  assert.deepEqual([small(400), small(2500)], ['Good', 'Inaccuracy']);
});
test('losing more material in a lost game is a Mistake', () => {
  page.swing((fen, line) => line[0] === 'e2e4' ? -5 : 0);
  try { assert.equal(label({ cp: -900, pv: ['d2d4'] }, { cp: 1100 }, 30, 1500), 'Mistake') } finally { page.swing(() => 0) }
  assert.equal(label({ cp: -900, pv: ['d2d4'] }, { cp: 1100 }, 30, 1500), 'Excellent');
});
test('a Miss lets the opponent off after their error, without losing material', () => {
  const reply = { from: 'd7', to: 'd5', color: 'b' };
  const second = drop => {
    page.set({ fens: ['a', 'b', 'c'], moves: [reply, mv], res: [{ cp: 0, pv: ['e7e5'] }, { cp: drop, pv: ['d2d4'] }, { cp: 0, pv: ['a7a6'] }], cls: [], head: {} });
    legal = 30; page.classify(); return page.get()[1].c;
  };
  assert.equal(second(400), 'Miss');
  page.swing(() => -3);
  try { assert.equal(second(400), 'Blunder') } finally { page.swing(() => 0) }
});
test('beginners get Great more easily, as on chess.com', () => {
  const error = { from: 'd7', to: 'd5', color: 'b' };
  const reply = (elo, captured, cp2) => {
    page.swing(() => 3);
    page.set({ fens: ['a', 'b', 'c'], moves: [error, { ...mv, captured }], res: [{ cp: 0, pv: ['e7e5'] }, { cp: 600, pv: ['e2e4'], cp2 }, { cp: -600, pv: ['a7a6'] }], cls: [], head: { WhiteElo: String(elo), BlackElo: String(elo) } });
    legal = 30; page.classify(); page.swing(() => 0); return page.get()[1].c;
  };
  assert.equal(reply(400, 'n', 0), 'Great');
  assert.equal(reply(2000, 'n', 0), 'Best');
  assert.equal(reply(400, undefined, 590), 'Great');
  assert.equal(reply(2000, undefined, 590), 'Best');
});
test('a move as good as the engine choice is Best', () => {
  assert.equal(label({ cp: 20, pv: ['d2d4'] }, { cp: -25 }), 'Best');
  assert.equal(label({ cp: 20, pv: ['d2d4'] }, { cp: -15 }), 'Excellent');
});
test('walking into mate', () => {
  const into = (cp, mate) => label({ cp, pv: ['d2d4'] }, { cp: 10000, mate });
  assert.equal(into(0, 2), 'Blunder');
  assert.equal(into(-1500, 2), 'Mistake');
  assert.equal(into(-1500, 6), 'Good');
});
test('Stockfish scores map to chess.com scores in order', () => {
  let last = -1; for (let cp = 0; cp <= 3000; cp += 10) { const t = page.torch(cp); assert.ok(t >= last && page.torch(-cp) === -t || cp === 0); last = t }
  assert.equal(page.torch(175), 191);
});
test('material along a line counts captures and promotions for the side to move', () => {
  const script_ = { a1a8: { captured: 'r' }, b7b8: { captured: 'q' }, c7c8q: { promotion: 'q' } };
  class Board { constructor() { this.t = 'w' } turn() { return this.t } fen() { return '' } move(m) { const r = script_[m.from + m.to + (m.promotion === 'q' && m.from === 'c7' ? 'q' : '')]; if (!r) return null; this.t = this.t === 'w' ? 'b' : 'w'; return r } }
  const material = new Function('Chess', 'document', logic + ';return material')(Board, {});
  assert.equal(material('x', ['a1a8']), 5);
  assert.equal(material('x', ['a1a8', 'b7b8']), -4);
  assert.equal(material('x', ['a1a8', 'b7b8', 'c7c8q']), 4);
  assert.equal(material('x', ['a1a8', 'h1h2', 'c7c8q']), 5);
});
/* The trained grader. Its trees are flat lists of [feature, limit, right branch] and [-1, value, 0]. */
const learned = model => new Function('Chess', 'document', logic + ';return{vote:x=>{model=M;return vote(x)},relabel(features,cls,on=true,bk={end:null,on:cls.map((c,i)=>i<2)}){moveFeatures=()=>features;bookMoves=()=>bk;model=on?M:null;G={res:features.map(()=>({l:[],h:[[14]]})),moves:features.map(()=>({from:"e2",to:"e4"})),cls};relabel();return G.cls}}'.replace(/\bM\b/g, JSON.stringify(model)))(Chess, {});
const pickTree = (feature, label) => Array.from({ length: 12 }, (_, k) => [feature, .5, 2, -1, 0, 0, -1, k === label ? 5 : 0, 0]);
test('a tree sends a move left or right by its limit', () => {
  const m = learned({ k: 12, trees: pickTree(0, 9) });
  assert.equal(m.vote([.5])[9], 0); assert.equal(m.vote([.6])[9], 5);
});
test('trained labels keep Forced, and Book only on book positions', () => {
  const cls = () => [{ c: 'Best', raw: .2, loss: .2 }, { c: 'Forced', raw: 0, loss: 0 }, { c: 'Good', raw: .3, loss: .3 }, { c: 'Good', raw: .4, loss: .4 }];
  const book = pickTree(0, 10).map((t, k) => k === 4 ? [-1, 1, 0] : t), m = learned({ k: 12, trees: book });
  assert.deepEqual(m.relabel([[1], [1], [0], [1]], cls()).map(c => c.c), ['Book', 'Forced', 'Excellent', 'Excellent']);
  assert.deepEqual(m.relabel([[1], [1], [0], [1]], cls()).map(c => c.loss), [0, 0, .3, .4]);
  assert.deepEqual(m.relabel([[1], [1], [0], [1]], cls(), false).map(c => c.c), ['Best', 'Forced', 'Good', 'Good']);
  assert.deepEqual(m.relabel([[0], [1], [1], [1]], cls(), true, { end: 3, on: [true, true, true, false] }).map(c => c.c), ['Excellent', 'Forced', 'Book', 'Excellent']);
  const harsh = learned({ k: 12, trees: pickTree(0, 9).map((t, k) => k === 4 ? [-1, 1, 0] : t) }), one = best => harsh.relabel([[1]], [{ c: 'Best', best, raw: 0, loss: 0 }])[0].c;
  assert.deepEqual([one('d2d4'), one('e2e4')], ['Blunder', 'Excellent']);
});

test('the shipped model gives the same answers as the training code', () => {
  const m = new Function('Chess', 'document', logic + ';return{set:setModel,trees:x=>share(vote(x)),nets:rows=>model.net.nets.map(n=>think(rows,n))}')(Chess, {});
  m.set(JSON.parse(readFileSync(new URL('../knightline/labels.json', import.meta.url), 'utf8')));
  // Values from a run that matched the Python training code to 0.0005 on 4,490 moves.
  const rows = [0, 1, 2].map(i => [2, ...Array.from({ length: 82 }, (_, j) => (i + j) % 5)]), near = (a, b) => assert.ok(Math.abs(a - b) < .002, `${a} is not ${b}`);
  const [a, b] = m.nets(rows); near(a[0][2], .501); near(a[2][2], .712); near(b[0][4], .392); near(b[2][2], .876);
  near(m.trees(rows[0])[2], .635); near(m.trees(rows[0])[4], .205);
  for (const r of [...a, ...b]) near(r.reduce((x, y) => x + y), 1);
});

test('missed mate in 1', () => assert.equal(label({ cp: 10000, mate: 1, pv: ['d2d4'] }, { cp: -900 }), 'Miss'));
test('mate one move late', () => {
  assert.equal(label({ cp: 10000, mate: 2, pv: ['d2d4'] }, { cp: -10000, mate: -2 }), 'Good');
  assert.equal(label({ cp: 10000, mate: 4, pv: ['d2d4'] }, { cp: -10000, mate: -4 }), 'Excellent');
});

test('both bookmarks compile and open the real site', () => {
  for (const id of ['bmcode', 'bm2code']) {
    const code = html.match(new RegExp(`<textarea id="${id}"[^>]*>([\\s\\S]*?)</textarea>`))[1]
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
    new Function(code);
    assert.ok(code.includes("location.href='https://noamb15.github.io/knightline/#"), id);
  }
});
test('every button id the script uses exists', () => {
  for (const [, id] of script.matchAll(/\$\('(\w+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

/* chess.com's two-characters-per-move format, with a board that only knows the pieces each case needs. */
const decodeSrc = script.match(/const TCN=.*;/)[0] + script.slice(script.indexOf('function decode'), script.indexOf('function ago'));
function decoded(tcn, pieces = {}) {
  const out = [];
  class Board { fen() { return '' } get(s) { return pieces[s] || null } history() { return out } move(m) { out.push(m.from + m.to + (m.promotion || '')); return m } }
  return new Function('Chess', decodeSrc + ';return decode')(Board)(tcn).moves.join(' ');
}
const K = { type: 'k', color: 'w' }, R = { type: 'r', color: 'w' };
test('normal moves', () => assert.equal(decoded('mC0K'), 'e2e4 e7e5'));
test('castling written as king takes rook', () => {
  assert.equal(decoded('eh', { e1: K, h1: R }), 'e1g1');
  assert.equal(decoded('ea', { e1: K, a1: R }), 'e1c1');
});
test('castling written as a king move', () => assert.equal(decoded('eg', { e1: K, h1: R }), 'e1g1'));
test('promotion', () => assert.equal(decoded('W~'), 'a7a8q'));

test('the move count of a listed game comes from its PGN', () => {
  const count = new Function(script.match(/function moveCount.*/)[0] + ';return moveCount')();
  const head = '[Event "Live Chess"]\n[Date "2022.12.01"]\n\n';
  assert.equal(count(head + '1. e4 {[%clk 0:00:59.9]} 1... e5 {[%clk 0:00:58.1]} 2. Nf3 {[%clk 0:00:57]} 1-0\n'), 2);
  assert.equal(count(head + '1. d4 d5 2. c4 e6 1/2-1/2'), 2);
  assert.equal(count(head + '0-1'), 0);
});

/* Opening book, using real positions and the shipped book file. */
const bookFile = JSON.parse(readFileSync(new URL('../knightline/openings.json', import.meta.url), 'utf8'));
const e4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
const odd = 'rnbqkbnr/1ppppppp/p7/8/8/7P/PPPPPPP1/RNBQKBNR w KQkq - 0 2';
function bookLabel(fen, after) {
  legal = 30; page.setBook(bookFile);
  page.set({ fens: ['a', fen], moves: [mv], res: [{ cp: 20, pv: ['d2d4'] }, { cp: after }], cls: [] });
  page.classify(); page.setBook({ names: [], pos: '' });
  return page.get()[0];
}
test('opening move is Book and has a name', () => {
  const r = bookLabel(e4, 70);
  assert.equal(r.c, 'Book'); assert.equal(r.opening, "King's Pawn Game");
  assert.equal(r.loss, 0);
});
test('a position outside the book is graded normally', () => {
  assert.equal(bookLabel(odd, 20).c, 'Good');
  assert.equal(bookLabel(odd, 70).c, 'Inaccuracy');
});
const sans = 'd4 Nf6 Nf3 e6 Bg5 h6 Bh4 O-O O-O'.split(' ').map(san => ({ ...mv, san })), link = x => 'https://www.chess.com/openings/' + x;
test('the opening link gives the last book move', () => {
  const end = x => page.linkEnd(x && link(x), sans);
  assert.equal(end('Indian-Game-2.Nf3-e6-3.Bg5'), 5);
  assert.equal(end('Indian-Game-2.Nf3-e6'), 4);
  assert.equal(end('Indian-Game...3.Bg5-h6-4.Bh4-O-O'), 8);
  assert.equal(end('Indian-Game-1...Nf6'), 2);
  assert.equal(end('Undefined'), 0);
  assert.equal(end('Indian-Game'), null); assert.equal(end('Indian-Game-3.Bf4'), null); assert.equal(end('Indian-Game-9.Bf4'), null); assert.equal(end(''), null);
});
test('book moves follow the link, and can come back without it', () => {
  const fens = ['s', 'a', 'b', 'c', 'd'], k = page.bookKey, on = ECOUrl => { page.set({ fens, moves: sans.slice(0, 4), head: { ECOUrl } }); return page.bookMoves().on };
  page.setBook({ names: [], pos: [k('a'), k('c')].join(' '), off: k('b') });
  assert.deepEqual(on(''), [true, false, true, false]);
  assert.deepEqual(on(link('Indian-Game-2.Nf3-e6')), [true, false, true, true]);
  assert.deepEqual(on(link('Indian-Game-1.d4')), [true, false, false, false]);
  page.setBook({ names: [], pos: '' });
});
test('a real blunder is never hidden by the book', () => assert.equal(bookLabel(e4, 900).c, 'Mistake'));

/* Importing chess.com's own review. The message is built here field by field, in the same format chess.com sends. */
const varint = n => { const o = []; do { o.push(n % 128 + (n > 127 ? 128 : 0)); n = Math.floor(n / 128) } while (n); return o };
const num = (f, n) => [...varint(f * 8), ...varint(n)];
const msg = (f, ...parts) => { const b = parts.flat(3); return [...varint(f * 8 + 2), ...varint(b.length), ...b] };
const str = (f, t) => msg(f, [...new TextEncoder().encode(t)]);
const float = (f, x) => [f * 8 + 5, ...new Uint8Array(new Float32Array([x]).buffer)];
const square = s => 'abcdefgh'.indexOf(s[0]) + 1 + (s[1] - 1) * 8;
const moveMsg = u => [...num(1, square(u)), ...num(2, square(u.slice(2))), ...(u[4] ? num(3, ' nbrq'.indexOf(u[4])) : [])];
const cp = n => num(1, n < 0 ? -2 * n - 1 : 2 * n);
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const played = (u, label, score, { alt, altLine = [], next, after = [] } = {}) => msg(3,
  msg(2, msg(1, moveMsg(u)), num(3, label), msg(4, msg(1, score))),
  alt ? msg(3, msg(1, moveMsg(alt))) : [], after.map(x => msg(7, msg(2, msg(1, moveMsg(x))))),
  next ? msg(8, moveMsg(next)) : [], altLine.map(x => msg(9, msg(2, msg(1, moveMsg(x))))));
const review = (moves, start = START) => new Uint8Array(msg(2, msg(2,
  msg(2, msg(3, float(1, 73.85), float(2, 76.28)), msg(5, msg(1, num(4, 550)), msg(2, num(4, 1050)))),
  msg(3, str(2, start), ...moves), msg(4, num(1, 2)), msg(6, str(1, 'Test Opening')))));

test('an imported review keeps every label, score, accuracy and rating', () => {
  const rec = page.readReview(review([
    played('e2e4', 1, cp(32), { next: 'e7e5', after: ['e2e4', 'e7e5'] }),
    played('f7f6', 8, cp(-150), { alt: 'e7e5', altLine: ['e7e5', 'g1f3'], next: 'd2d4' }),
    played('d2d4', 3, cp(0)), played('g7g5', 9, num(2, 1)), played('d1h5', 20, num(3, 2)), played('a2a1q', 11, num(2, 0)),
  ]));
  assert.deepEqual(rec.moves.map(m => m[1]), ['Book', 'Mistake', 'Great', 'Blunder', 'Tricky', 'Forced']);
  assert.deepEqual(rec.moves.map(m => m[2]), [32, -150, 0, [1], [-2], [0]]);
  assert.deepEqual(rec.moves[1].slice(3), [['e7e5', 'g1f3'], ['d2d4']]);
  assert.deepEqual(rec.moves[0].slice(3), [null, ['e7e5']]);
  assert.equal(rec.moves[5][0], 'a2a1q');
  assert.deepEqual([rec.rating, rec.opening, rec.result], [[550, 1050], 'Test Opening', '0-1']);
  assert.ok(Math.abs(rec.acc[0] - 73.85) < 1e-4 && Math.abs(rec.acc[1] - 76.28) < 1e-4);
});
test('imported scores are turned to the side to move, and the better move is shown', () => {
  const list = [];
  class Board { fen() { return START } move(m) { list.push({ ...m, color: list.length % 2 ? 'b' : 'w' }); return m } history() { return list } }
  const { reviewGame, readReview } = new Function('Chess', 'document', logic + ';return{reviewGame,readReview}')(Board, {});
  const g = reviewGame(readReview(review([played('e2e4', 4, cp(30)), played('f7f6', 8, cp(150), { alt: 'e7e5' }), played('d2d4', 4, num(2, 3)), played('g7g5', 4, num(2, 0))])));
  assert.deepEqual(g.res.map(r => r.cp), [30, -30, 150, -10000, -10000]);
  assert.deepEqual(g.res.map(r => r.mate), [null, null, null, -3, 0]);
  assert.deepEqual(g.cls.map(c => c.c), ['Best', 'Mistake', 'Best', 'Best']);
  assert.equal(g.cls[1].best, 'e7e5');
  assert.deepEqual(g.cls.map(c => c.punish), [false, false, true, false]);
});
test('a broken or unusual review is refused', () => {
  const good = review([played('e2e4', 4, cp(30))]);
  assert.throws(() => page.readReview(good.slice(0, 40)));
  assert.throws(() => page.readReview(new Uint8Array([1, 2, 3])));
  assert.throws(() => page.readReview(new Uint8Array(msg(3, num(1, 1)))));
  assert.throws(() => page.readReview(review([played('e2e4', 15, cp(30))])));
  assert.throws(() => page.readReview(review([played('e2e4', 4, cp(30))], '8/8/8/8/8/8/8/K1k5 w - - 0 1')));
});
