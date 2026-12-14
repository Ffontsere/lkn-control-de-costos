import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canonada, filaCanonada, canonadaDeFila, validaRegles } from '../src/regles.js';
import { generaMaterial } from '../src/xarxa.js';
import { calculaVolums } from '../src/volums.js';

const regles = JSON.parse(readFileSync(new URL('../dades/regles-terrendis.json', import.meta.url)));
const rotllos = JSON.parse(readFileSync(new URL('../dades/rotllos.json', import.meta.url)));
const sense = c => { const { codi, ...r } = c; for (const p of r.portadors) delete p.rosca; return r; };

test('fila editable i tornada: la canonada queda igual', () => {
  for (const codi of ['HD14040', 'H16090', 'SD1605025', 'S9032']) {
    const c = regles.canonades[codi];
    assert.deepEqual(canonadaDeFila(filaCanonada(codi, c), regles), c, codi);
  }
});

test('canonada nova: els accessoris buits s\'omplen amb el patró del catàleg', () => {
  const c = canonadaDeFila({ codi: 'HD20075', tipus: 'HD', jaqueta: 200, d: '75', dec: 'DECD200/75', sec: 'SECD/200', kg_m: 6.1 }, regles);
  assert.deepEqual(c.portadors[0], { d: 75, hc: 'HC75/2.5M', hcx: 'HC75x75', hlc: 'HLC75x75', fp: 'FP2.5' });
  assert.equal(c.portadors.length, 2); assert.equal(c.tubs, 1); assert.equal(c.kg_m, 6.1);
});

test('canonada afegida a les regles: genera accessoris i volum', () => {
  const r = structuredClone(regles);
  r.canonades.HD20075 = canonadaDeFila({ tipus: 'HD', jaqueta: 200, d: '75', dec: 'DECD200/75', sec: 'SECD/200', kg_m: 6.1 }, r);
  const x = { punts: [{ id: 'A', tipus: 'arqueta' }, { id: 'E', tipus: 'edifici' }], trams: [{ id: 't', de: 'A', a: 'E', codi: 'HD20075', dist: 10 }] };
  const g = generaMaterial(x, r, r.defectes).grups.find(g => g.punt === 'E');
  assert.deepEqual(Object.fromEntries(g.linies.map(l => [l.codi, l.qt])), { 'DECD200/75': 1, 'HC75/2.5M': 2, 'FP2.5': 2 });
  assert.equal(calculaVolums([{ codi: 'HD20075', m: 12 }], rotllos, r, 0).kg, 12 * 6.1);
});

test('peces extra per tipus de punt', () => {
  const r = { ...regles, extres: [{ tipus: 'edifici', codi: 'CINTA', qt: 1, per: 'punt' }, { tipus: 'edifici', codi: 'MANGA', qt: 2, per: 'tub' }] };
  const x = { punts: [{ id: 'A', tipus: 'arqueta' }, { id: 'E', tipus: 'edifici' }], trams: [{ id: 't', de: 'A', a: 'E', codi: 'H16090', dist: 10 }] };
  const q = Object.fromEntries(generaMaterial(x, r, r.defectes).grups.find(g => g.punt === 'E').linies.map(l => [l.codi, l.qt]));
  assert.equal(q.CINTA, 1); assert.equal(q.MANGA, 4);
});

test('validació de regles', () => {
  const r = structuredClone(regles);
  r.canonades.X1 = { tipus: 'HD', jaqueta: 300, tubs: 1, portadors: [{ d: 99, hc: '', fp: '' }], dec: '', sec: '' };
  r.extres = [{ tipus: 'arqueta', codi: '', qt: 1 }];
  const v = validaRegles(r, rotllos);
  assert.ok(v.errors.some(e => /X1: el diàmetre 99/.test(e))); assert.ok(v.errors.some(e => /sense codi/.test(e)));
  assert.ok(v.avisos.some(e => /jaqueta 300/.test(e)));
  assert.deepEqual(validaRegles(regles, null).errors, []);
});
