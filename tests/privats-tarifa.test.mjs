// La llista NUP real (privat/, fora del repo). Se salta si no hi és.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import XLSX from 'xlsx';
import { llegeixTarifa } from '../src/tarifa.js';

const f = new URL('../privat/2604_NUP_LKN_Sistemes_2026-05-01.xlsx', import.meta.url);
test('NUP real: 381 articles i mateixos preus que la tarifa de les ofertes', { skip: !existsSync(f) }, () => {
  const wb = XLSX.read(readFileSync(f));
  const fulls = wb.SheetNames.map(nom => ({ nom, files: XLSX.utils.sheet_to_json(wb.Sheets[nom], { header: 1, raw: true, defval: null }) }));
  const anterior = JSON.parse(readFileSync(new URL('../privat/tarifa-terrendis.json', import.meta.url)));
  const t = llegeixTarifa(fulls, 'nup.xlsx', anterior);
  assert.equal(t.articles.length, 381); assert.equal(t.data, '2026-05-01');
  const idx = new Map(t.articles.map(a => [a.codi.toUpperCase(), a]));
  for (const a of anterior.articles) { const n = idx.get(a.codi.toUpperCase()); if (n) assert.equal(n.pc, a.pc, a.codi); }
  // La tarifa extreta de les ofertes té 217 codis A3; tots els que són a la NUP s'han de conservar
  const ambPf = anterior.articles.filter(a => a.pf && idx.has(a.codi.toUpperCase()));
  for (const a of ambPf) assert.equal(idx.get(a.codi.toUpperCase()).pf, a.pf, a.codi);
  assert.ok(ambPf.length > 150);
});
