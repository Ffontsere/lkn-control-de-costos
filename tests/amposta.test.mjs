// Amposta (0011416), document de referència 20241021_Esquema_canonades_LKN_v7 (xarxa real, sense dades del client ni preus)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { llegeix } from '../src/fitxer.js';
import { validaXarxa, generaMaterial } from '../src/xarxa.js';

const f = new URL('./fixtures/amposta.lknof', import.meta.url);
const regles = JSON.parse(readFileSync(new URL('../dades/regles-terrendis.json', import.meta.url)));
test('Amposta: arquetes com al document de referència', { skip: !existsSync(f) }, () => {
  const o = llegeix(readFileSync(f, 'utf8'));
  assert.deepEqual(validaXarxa(o.xarxa, regles), []);
  const m = generaMaterial(o.xarxa, regles, o.params);
  const q = id => Object.fromEntries(m.grups.find(g => g.punt === id).linies.map(l => [l.codi, l.qt]));
  assert.deepEqual(q('1.1'), { 'SEC/225': 2, 'SEC/200-S': 4, 'HC125/4M': 2, 'HC110/4M': 2, 'HC90/3M': 2, TP4: 2, 'RB4/3': 2 });
  assert.deepEqual(q('1.3'), { 'SECD/225': 2, 'SECD/200-S': 1, 'HC75/2.5M': 2, 'HC63/2M': 2, 'HC50/1.5M': 2, 'TP2.5': 2, 'RB2.5/2': 2, 'RB2.5/1.5': 2 });
  const a21 = q('2.1'); assert.equal(a21['RB4/2.5'], 2); assert.equal(a21['RB2.5/1.5'], 2); assert.equal(a21.TP4, 2);
  const a23 = q('2.3'); assert.equal(a23['NI2.5'], 4); assert.equal(a23['BV2.5'], 2); assert.equal(a23['EL2.5'], 2); assert.equal(a23['RB3/2.5'], 4);
  assert.deepEqual(q('EM'), { 'DECD200/50': 1, 'HC50/1.5M': 2, 'FP1.5': 2 });
  assert.deepEqual(q('CT'), { 'SECD/200-S': 1, 'HC50/1.5M': 2, 'FP1.5': 2 });
  assert.equal(q('SC')['HC125/4M'], 2); assert.equal(q('SC')['DECD200/50'], 1);
});
