import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { proposaRotllos, calculaVolums, rotllosDelTram } from '../src/volums.js';

const regles = JSON.parse(readFileSync(new URL('../dades/regles-terrendis.json', import.meta.url)));
const rotllos = JSON.parse(readFileSync(new URL('../dades/rotllos.json', import.meta.url)));

test('volums de Canillo: 11 rotllos → 8.810 mm, 2.430 mm, 2.760,64 kg', () => {
  const r = [['H200110', 18], ['H200110', 94], ['H16090', 94], ['H16090', 100], ['H16090', 76], ['HD22575', 99], ['HD22575', 40],
             ['HD20063', 25], ['HD16050', 64], ['HD14040', 10], ['HD14032', 10]].map(([codi, m]) => ({ codi, m }));
  const v = calculaVolums(r, rotllos, regles, 0);
  assert.equal(v.amplada, 8810); assert.equal(v.alcada, 2430); assert.equal(Math.round(v.kg * 100) / 100, 2760.64);
  assert.deepEqual(v.rotllos.slice(0, 2).map(x => [x.amplada, x.alcada]), [[600, 1947], [1400, 2293]]);
  assert.deepEqual(v.avisos, []);
});

test('el pes dels accessoris se suma al total', () => {
  const v = calculaVolums([{ codi: 'HD14040', m: 10 }], rotllos, regles, 12.5);
  assert.equal(Math.round(v.kg * 100) / 100, Math.round((10 * rotllos.kg_m.HD14040 + 12.5) * 100) / 100);
});

test('rotllo més llarg que la taula: avís', () => {
  const v = calculaVolums([{ codi: 'HD22575', m: 120 }], rotllos, regles, 0);
  assert.ok(v.avisos.some(a => /120/.test(a)));
});

test('proposta de rotllos: first-fit decreixent dins del màxim', () => {
  const r = proposaRotllos([{ codi: 'H16090', id: 'a', m: 46 }, { codi: 'H16090', id: 'b', m: 50 }, { codi: 'H16090', id: 'c', m: 56 },
                            { codi: 'H16090', id: 'd', m: 20 }, { codi: 'HD14040', id: 'e', m: 1.5 }], 100);
  const h = r.filter(x => x.codi === 'H16090').map(x => x.m).sort((a, b) => a - b);
  assert.deepEqual(h, [76, 96]);
  assert.equal(r.find(x => x.codi === 'HD14040').m, 1.5);
  assert.equal(r.find(x => x.m === 96).talls, 1);
});

test('tram més llarg que un rotllo: es parteix i avisa', () => {
  const r = proposaRotllos([{ codi: 'HD22575', id: 'a', m: 130 }], 100);
  assert.deepEqual(r.map(x => x.m), [100, 30]);
  assert.ok(r[0].avis);
});

test('rotllos de cada tram, com la taula d\'Amposta', () => {
  // Tram 3 (H200110, 35 m) i tram 9 (H200110, 55 m): individuals, un tub d'anada i un de tornada
  const r = proposaRotllos([{ codi: 'H200110', id: 't3', m: 35 }, { codi: 'H200110', id: 't3', m: 35 }, { codi: 'H200110', id: 't9', m: 55 }, { codi: 'H200110', id: 't9', m: 55 }], 100);
  assert.equal(rotllosDelTram(r, 't3'), '2 rotllos de 90 m: cal tallar a obra (55+35 m)');
  const u = proposaRotllos([{ codi: 'HD20050', id: 't1', m: 100 }], 100);
  assert.equal(rotllosDelTram(u, 't1'), 'rotllo de 100 m');
  assert.equal(rotllosDelTram(u, 'x'), '');
});
