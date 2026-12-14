import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { distribueix, svgEsquema } from '../src/esquema.js';
import { generaMaterial } from '../src/xarxa.js';

const regles = JSON.parse(readFileSync(new URL('../dades/regles-terrendis.json', import.meta.url)));
const T = (de, a, codi, dist = 10) => ({ id: `${de}-${a}`, de, a, codi, dist });
const P = (id, tipus = 'arqueta') => ({ id, tipus });

test('un sol ramal: el troncal (Ø més gran) va recte i les derivacions baixen', () => {
  const x = { punts: [P('S', 'existent'), P('A'), P('B'), P('E1', 'edifici'), P('E2', 'edifici'), P('F', 'final')],
              trams: [T('S', 'A', 'H16090'), T('A', 'E1', 'HD14040'), T('A', 'B', 'HD22575'), T('B', 'E2', 'HD14032'), T('B', 'F', 'HD20063')] };
  const [c] = distribueix(x, regles).components;
  const n = Object.fromEntries(c.nodes.map(k => [k.id, [k.col, k.fila]]));
  assert.equal(c.arrel, 'S');
  assert.deepEqual(n.S, [0, 0]); assert.deepEqual(n.A, [1, 0]); assert.deepEqual(n.B, [2, 0]); assert.deepEqual(n.F, [3, 0]);
  assert.ok(n.E2[1] > 0 && n.E2[0] === 3); assert.ok(n.E1[1] > n.E2[1] && n.E1[0] === 2);
});

test('trams independents: un ramal per xarxa connectada', () => {
  const x = { punts: [P('A'), P('E1', 'edifici'), P('B'), P('E2', 'edifici'), P('E3', 'edifici')],
              trams: [T('A', 'E1', 'HD14040'), T('B', 'E2', 'HD16050'), T('B', 'E3', 'HD14032')] };
  const cs = distribueix(x, regles).components;
  assert.equal(cs.length, 2);
  assert.deepEqual(cs.map(c => c.nodes.length).sort(), [2, 3]);
});

test('un tram que tanca un anell es marca i no trenca la disposició', () => {
  const x = { punts: [P('A'), P('B'), P('C')], trams: [T('A', 'B', 'HD16050'), T('B', 'C', 'HD16050'), T('C', 'A', 'HD16050')] };
  const [c] = distribueix(x, regles).components;
  assert.equal(c.arestes.filter(a => a.anell).length, 1); assert.equal(c.nodes.length, 3);
});

test('punts sense trams i trams amb punts inexistents no peten', () => {
  const x = { punts: [P('A'), P('SOL')], trams: [T('A', 'Z', 'HD16050')] };
  const d = distribueix(x, regles);
  assert.ok(d.components.some(c => c.nodes.some(n => n.id === 'SOL')));
});

test('SVG amb material: cada punt té la seva llista', () => {
  const x = { punts: [P('S', 'existent'), P('A'), P('E1', 'edifici')], trams: [T('S', 'A', 'H16090', 21), T('A', 'E1', 'HD14040', 1)] };
  const mat = generaMaterial(x, regles, regles.defectes);
  const svg = svgEsquema(distribueix(x, regles), mat, x, regles, { material: true });
  assert.match(svg, /^<svg/); assert.match(svg, /H16090/); assert.match(svg, /21 m/);
  assert.match(svg, /2 × HC40\/1\.25M/); assert.match(svg, /1 × DECD140\/40/);
  assert.doesNotMatch(svg, /undefined|NaN/);
});
