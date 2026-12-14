import { test } from 'node:test';
import assert from 'node:assert/strict';
import { novaOferta, serialitza, llegeix, ESQUEMA } from '../src/fitxer.js';

const defectes = { coef_pvp: 4.4, dto1: 60 };

test('nova oferta Terrendis amb els defectes', () => {
  const o = novaOferta('terrendis', defectes);
  assert.equal(o.plantilla, 'terrendis'); assert.equal(o.params.coef_pvp, 4.4); assert.deepEqual(o.xarxa, { punts: [], trams: [] });
});

test('desar i tornar a obrir dona la mateixa oferta', () => {
  const o = novaOferta('terrendis', defectes); o.capcalera.obra = '0012027 Canillo';
  assert.deepEqual(llegeix(serialitza(o)), o);
  assert.equal(JSON.parse(serialitza(o)).esquema, ESQUEMA);
});

test('fitxer malmès: error entenedor', () => {
  assert.throws(() => llegeix('{no és json'), /no és una oferta vàlida/);
  assert.throws(() => llegeix('{"a":1}'), /no és una oferta/);
});

test('fitxer d\'una versió més nova: error entenedor', () => {
  const o = JSON.parse(serialitza(novaOferta('terrendis', defectes))); o.esquema = ESQUEMA + 1;
  assert.throws(() => llegeix(JSON.stringify(o)), /versió més nova/);
});
