// Runs the page's own grading code with a stand-in for chess.js.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../knightline/index.html', import.meta.url), 'utf8');
const script = html.match(/<script>\s*\{([\s\S]*?)\r?\n\}\s*<\/script>/)[1];
const logic = script.slice(0, script.indexOf('/* ---------- drawing'));

let legal = 30;
class Chess { fen() { return 'start' } moves() { return Array(legal).fill({}) } }
const page = new Function('Chess', 'document', logic + ';return{classify,gameRating,sacrifice(h){hanging=()=>h},setBook,bookKey,set(g){G=g},get(){return G.cls}}')(Chess, {});

const mv = { from: 'e2', to: 'e4', color: 'w' };
function label(before, after, n = 30) {
  legal = n;
  page.set({ fens: ['a', 'b'], moves: [mv], res: [before, after], cls: [] });
  page.classify();
  return page.get()[0].c;
}

test('whole page script compiles', () => { new Function(script) });
test('best move', () => assert.equal(label({ cp: 20, pv: ['e2e4'] }, { cp: -20 }), 'Best'));
test('game rating', () => {
  assert.equal(page.gameRating(90, 1600, 1500, 1), 2000);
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
test('a sacrifice is Brilliant only when it was needed to win', () => {
  page.sacrifice({ v: 5, p: 'r' });
  try {
    assert.equal(label({ cp: 300, pv: ['e2e4'], cp2: 100 }, { cp: -300 }), 'Brilliant');
    assert.equal(label({ cp: 774, pv: ['d2d4'], cp2: 762 }, { cp: -760 }), 'Excellent');
  } finally { page.sacrifice({ v: 0, p: null }) }
});
test('only legal move', () => assert.equal(label({ cp: 20, pv: ['e2e4'] }, { cp: -20 }, 1), 'Forced'));
test('blunder', () => assert.equal(label({ cp: 20, pv: ['d2d4'] }, { cp: 900 }), 'Blunder'));
test('missed mate in 1', () => assert.equal(label({ cp: 10000, mate: 1, pv: ['d2d4'] }, { cp: -900 }), 'Miss'));
test('mate one move late', () => assert.equal(label({ cp: 10000, mate: 2, pv: ['d2d4'] }, { cp: -10000, mate: -2 }), 'Excellent'));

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
  assert.equal(bookLabel(odd, 30).c, 'Good');
  assert.equal(bookLabel(odd, 70).c, 'Inaccuracy');
});
test('a real blunder is never hidden by the book', () => assert.equal(bookLabel(e4, 900).c, 'Blunder'));
