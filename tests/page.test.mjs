// Runs the page's own grading code with a stand-in for chess.js.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../knightline/index.html', import.meta.url), 'utf8');
const script = html.match(/<script>\s*\{([\s\S]*?)\r?\n\}\s*<\/script>/)[1];
const logic = script.slice(0, script.indexOf('/* ---------- drawing'));

let legal = 30;
class Chess { fen() { return 'start' } moves() { return Array(legal).fill({}) } }
const page = new Function('Chess', 'document', logic + ';return{classify,gameRating,sacrifice(h){hanging=()=>h;see=()=>h.v},swing(f){material=f},torch,setBook,bookKey,set(g){G=g},get(){return G.cls}}')(Chess, {});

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
test('missed mate in 1', () => assert.equal(label({ cp: 10000, mate: 1, pv: ['d2d4'] }, { cp: -900 }), 'Miss'));
test('mate one move late', () => {
  assert.equal(label({ cp: 10000, mate: 2, pv: ['d2d4'] }, { cp: -10000, mate: -2 }), 'Good');
  assert.equal(label({ cp: 10000, mate: 4, pv: ['d2d4'] }, { cp: -10000, mate: -4 }), 'Excellent');
});

test('bookmark code compiles', () => {
  const code = html.match(/<textarea id="bmcode"[^>]*>([\s\S]*?)<\/textarea>/)[1]
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
  new Function(code);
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
test('a real blunder is never hidden by the book', () => assert.equal(bookLabel(e4, 900).c, 'Mistake'));
