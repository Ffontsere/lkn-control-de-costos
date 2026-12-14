// Xarxa real de Canillo (0012027), sense dades del client ni preus
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { llegeix } from '../src/fitxer.js';
import { validaXarxa, generaMaterial } from '../src/xarxa.js';

const f = new URL('./fixtures/canillo.lknof', import.meta.url);
const regles = JSON.parse(readFileSync(new URL('../dades/regles-terrendis.json', import.meta.url)));
test('Canillo: xarxa vàlida i arquetes com a l\'oferta 0012027', { skip: !existsSync(f) }, () => {
  const o = llegeix(readFileSync(f, 'utf8'));
  assert.deepEqual(validaXarxa(o.xarxa, regles), []);
  const m = generaMaterial(o.xarxa, regles, o.params);
  const q = id => Object.fromEntries(m.grups.find(g => g.punt === id).linies.map(l => [l.codi, l.qt]));
  // Arqueta H de l'oferta: TP4, HC110 ×4, SEC/200-S ×4, HC75 ×2, RB4/2.5 ×2, SECD/225
  assert.deepEqual({ ...q('H'), BV2: undefined, 'BV2.5': undefined },
    { TP4: 2, 'HC110/4M': 4, 'SEC/200-S': 4, 'HC75/2.5M': 2, 'RB4/2.5': 2, 'SECD/225': 1, BV2: undefined, 'BV2.5': undefined });
  assert.deepEqual(q('OT'), { 'DECD140/32': 1, 'HC32/1M': 2, 'FP1': 2 });
  assert.deepEqual(m.avisos, []);
});
