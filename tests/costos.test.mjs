import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculaCostos } from '../src/costos.js';

const tarifa = { articles: [{ codi: 'HD22575', pc: 50, desc: 'Calefaccion DOBLE 225/75', um: 'ML' },
                            { codi: 'HC75/2.5M', pc: 40, desc: 'Racor', um: 'UN' }] };
const P = { coef_pvp: 4.4, dto1: 60, dto2: 0, transport: 0, marge_minim: 0.25 };
const r2 = x => Math.round(x * 1000) / 1000;

test('venda Terrendis: PVP = 4,4 × PC i 60 % de descompte', () => {
  const c = calculaCostos([{ codi: 'HD22575', qt: 99, um: 'ML', grup: 'Canonada' }], tarifa, P);
  assert.equal(r2(c.linies[0].pvp), 220); assert.equal(r2(c.linies[0].venda), 88);
  assert.equal(r2(c.linies[0].marge), r2(1 - 50 / 88));
});

test('el transport es reparteix segons el pes de la venda', () => {
  const c = calculaCostos([{ codi: 'HD22575', qt: 10, um: 'ML', grup: 'Canonada' }, { codi: 'HC75/2.5M', qt: 10, um: 'UN', grup: 'Arqueta' }],
                          tarifa, { ...P, transport: 100 });
  const [a, b] = c.linies, s = a.vendaTotal + b.vendaTotal;
  assert.equal(r2(a.costTotal), r2(50 * 10 + 100 * a.vendaTotal / s));
  assert.equal(r2(c.totals.cost), r2(50 * 10 + 40 * 10 + 100));
  assert.equal(r2(c.totals.marge), r2(1 - c.totals.cost / c.totals.venda));
  assert.ok(c.totals.margeCanonada > 0 && c.totals.margeAccessoris > 0);
});

test('línia sense preu a la tarifa: cost 0 i comptada', () => {
  const c = calculaCostos([{ codi: 'TIK140/90', qt: 1, um: 'UN' }], tarifa, P);
  assert.equal(c.linies[0].senseTarifa, true); assert.equal(c.totals.senseTarifa, 1);
});

test('preus i descomptes editats a la línia', () => {
  const c = calculaCostos([{ codi: 'HC75/2.5M', qt: 2, um: 'UN', pc: 40, pvp: 200, dto1: 50 }], tarifa, P);
  assert.equal(c.linies[0].venda, 100); assert.equal(c.linies[0].costTotal, 80);
});

test('marge per sota del mínim: marcat', () => {
  const c = calculaCostos([{ codi: 'HC75/2.5M', qt: 1, um: 'UN', dto1: 80 }], tarifa, P);
  assert.equal(c.linies[0].margeBaix, true);
});

test('descompte diferent per a canonada i per a accessoris', () => {
  const c = calculaCostos([{ codi: 'HD22575', qt: 1, um: 'ML' }, { codi: 'HC75/2.5M', qt: 1, um: 'UN' }], tarifa,
                          { ...P, dto1_canonada: 64, dto1_accessoris: 50 });
  assert.equal(c.linies[0].dto1, 64); assert.equal(r2(c.linies[0].venda), r2(50 * 4.4 * 0.36));
  assert.equal(c.linies[1].dto1, 50); assert.equal(r2(c.linies[1].venda), r2(40 * 4.4 * 0.5));
});

test('oferta antiga sense descomptes separats: fa servir el general', () => {
  const c = calculaCostos([{ codi: 'HC75/2.5M', qt: 1, um: 'UN' }], tarifa, { ...P, dto1: 55 });
  assert.equal(c.linies[0].dto1, 55);
});

test('el descompte fixat a la línia mana sobre el del grup', () => {
  const c = calculaCostos([{ codi: 'HD22575', qt: 1, um: 'ML', dto1: 70 }], tarifa, { ...P, dto1_canonada: 64 });
  assert.equal(c.linies[0].dto1, 70);
});
