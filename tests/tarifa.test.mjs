import { test } from 'node:test';
import assert from 'node:assert/strict';
import { llegeixTarifa } from '../src/tarifa.js';

// Mateixa estructura que la llista NUP que envia Terrendis (valors inventats)
const nup = [{ nom: 'LKN Sistemes NUP 2026-05-01', files: [
  [], [], [null, 'Lista de precios válida a partir del 1 de mayo de 2026'],
  ['No. Art.', 'Descripción', 'Ud.', 'Precio unit.\nneto\n2026-05-01'],
  [null, 'Terrendis Calefacción DOBLE', null, '[Euro]'],
  ['HD14040', 'Calefacción DOBLE 140/40x3.7', 'M', 11.11],
  [null, 'Terrendis Racores PE-X', null, null],
  ['HC40/1.25M', 'PE-X Racor macho 40', 'PCS', 22.22],
  ['HC40X40', 'PE-X x PE-X manguito 40x40', 'PCS', 33.33],
  [null, null, null, null]
] }];

test('llista NUP de Terrendis: codis, unitats, preu net i data de validesa', () => {
  const t = llegeixTarifa(nup, '2604_NUP_LKN_Sistemes_2026-05-01.xlsx');
  assert.equal(t.format, 'NUP Terrendis'); assert.equal(t.data, '2026-05-01');
  assert.deepEqual(t.articles.map(a => [a.codi, a.um, a.pc, a.familia]),
    [['HD14040', 'ML', 11.11, 'Terrendis Calefacción DOBLE'], ['HC40/1.25M', 'UN', 22.22, 'Terrendis Racores PE-X'], ['HC40X40', 'UN', 33.33, 'Terrendis Racores PE-X']]);
});

test('els codis A3 (PF) es conserven de la tarifa anterior', () => {
  const anterior = { articles: [{ codi: 'HD14040', pf: 'PF-325728', pc: 10 }, { codi: 'HC40x40', pf: 'PF-1', pc: 1 }] };
  const t = llegeixTarifa(nup, 'nup.xlsx', anterior);
  assert.equal(t.articles[0].pf, 'PF-325728'); assert.equal(t.articles[2].pf, 'PF-1');
  assert.equal(t.articles[1].pf, null);
  assert.deepEqual(t.canvis, { nous: 1, pujen: 2, baixen: 0, iguals: 0 });
});

test('Excel d\'oferta OFERTA_Costos Terrendis (columnes F, G, X)', () => {
  const fila = []; fila[4] = 'PF-325728'; fila[5] = 'HD14040'; fila[6] = 'Calefaccion DOBLE'; fila[11] = 'ML'; fila[23] = 20;
  const t = llegeixTarifa([{ nom: 'v0', files: [[], fila] }], 'oferta.xlsx');
  assert.equal(t.format, 'Oferta OFERTA_Costos'); assert.equal(t.articles[0].pc, 20); assert.equal(t.articles[0].pf, 'PF-325728');
});

test('Excel genèric amb capçaleres Codi i Preu compra', () => {
  const t = llegeixTarifa([{ nom: 'Full1', files: [['Codi', 'Descripció', 'Preu compra'], ['TP3', 'Te 3"', 70]] }], 'x.xlsx');
  assert.equal(t.format, 'Genèric'); assert.equal(t.articles[0].pc, 70);
});

test('Excel sense cap format conegut: error entenedor', () => {
  assert.throws(() => llegeixTarifa([{ nom: 'Full1', files: [['a', 'b'], [1, 2]] }], 'x.xlsx'), /no s'hi reconeix/);
});
