// Runs the page's own grading code with a stand-in for chess.js.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../knightline/index.html', import.meta.url), 'utf8');
const script = html.match(/<script>\s*\{([\s\S]*?)\r?\n\}\s*<\/script>/)[1];
const logic = script.slice(0, script.indexOf('/* ---------- drawing'));

let legal = 30;
class Chess { fen() { return 'start' } moves() { return Array(legal).fill({}) } }
const page = new Function('Chess', 'document', logic + ';return{classify,set(g){G=g},get(){return G.cls}}')(Chess, {});

const mv = { from: 'e2', to: 'e4', color: 'w' };
function label(before, after, n = 30) {
  legal = n;
  page.set({ fens: ['a', 'b'], moves: [mv], res: [before, after], cls: [] });
  page.classify();
  return page.get()[0].c;
}

test('whole page script compiles', () => { new Function(script) });
test('best move', () => assert.equal(label({ cp: 20, pv: ['e2e4'] }, { cp: -20 }), 'Best'));
test('only legal move', () => assert.equal(label({ cp: 20, pv: ['e2e4'] }, { cp: -20 }, 1), 'Forced'));
test('blunder', () => assert.equal(label({ cp: 20, pv: ['d2d4'] }, { cp: 900 }), 'Blunder'));
test('missed mate in 1', () => assert.equal(label({ cp: 10000, mate: 1, pv: ['d2d4'] }, { cp: -900 }), 'Miss'));
test('mate one move late', () => assert.equal(label({ cp: 10000, mate: 2, pv: ['d2d4'] }, { cp: -10000, mate: -2 }), 'Excellent'));
