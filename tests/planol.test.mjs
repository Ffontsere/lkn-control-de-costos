import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recorregut, longitudPlanol, llocEtiqueta, escalaDe, planolBuit } from '../src/planol.js';

const pl = { ...planolBuit(), escala: { px: 100, m: 20 }, punts: { A: [0, 0], B: [300, 400] }, rutes: { t1: [[300, 0]] } };

test('longitud sobre el plànol: segueix el recorregut i aplica l\'escala', () => {
  assert.equal(longitudPlanol(pl, { id: 't1', de: 'A', a: 'B' }), (300 + 400) * 0.2);
  assert.equal(longitudPlanol(pl, { id: 't2', de: 'A', a: 'B' }), 500 * 0.2);
});

test('sense escala o sense punt: null', () => {
  assert.equal(longitudPlanol({ ...pl, escala: null }, { id: 't2', de: 'A', a: 'B' }), null);
  assert.equal(longitudPlanol(pl, { id: 't3', de: 'A', a: 'C' }), null);
  assert.equal(recorregut(pl, { id: 't3', de: 'A', a: 'C' }), null);
});

test('etiqueta al segment més llarg i mai cap per avall', () => {
  const e = llocEtiqueta([[0, 0], [300, 0], [300, 400]]);
  assert.deepEqual([e.x, e.y, Math.round(e.ang)], [300, 200, 90]);
  assert.equal(Math.round(llocEtiqueta([[100, 0], [0, 0]]).ang), 0);
});

test('escala: dos punts i la distància real', () => {
  assert.deepEqual(escalaDe([0, 0], [30, 40], 10), { px: 50, m: 10 });
  assert.throws(() => escalaDe([0, 0], [0, 0], 10), /dos punts diferents/);
});
