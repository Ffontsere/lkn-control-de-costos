import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rosca, canonada, reductors } from '../src/regles.js';
import { validaXarxa, generaMaterial, metresTram } from '../src/xarxa.js';

const regles = JSON.parse(readFileSync(new URL('../dades/regles-terrendis.json', import.meta.url)));
const P = regles.defectes;
// Converteix el material d'un punt en {codi: qt}
const qts = (mat, punt) => Object.fromEntries(mat.grups.find(g => g.punt === punt).linies.map(l => [l.codi, l.qt]));

test('rosca segons diàmetre del portador', () => {
  assert.equal(rosca(regles, 32), '1'); assert.equal(rosca(regles, 63), '2'); assert.equal(rosca(regles, 110), '4');
});

test('canonada desconeguda retorna null', () => {
  assert.equal(canonada(regles, 'Q160H25S2520'), null);
  assert.equal(canonada(regles, 'HD14040').portadors.length, 2);
});

test('entrada a edifici doble HD40: 2 racors, 2 punts fixos, 1 tap de protecció', () => {
  const x = { punts: [{ id: 'B', tipus: 'arqueta' }, { id: 'HC', tipus: 'edifici', nom: 'Hotel Comerç' }],
              trams: [{ id: 't1', de: 'B', a: 'HC', codi: 'HD14040', dist: 1 }] };
  assert.deepEqual(qts(generaMaterial(x, regles, P), 'HC'), { 'HC40/1.25M': 2, 'FP1.25': 2, 'DECD140/40': 1 });
});

test('entrada a edifici individual H200110 (anada i tornada)', () => {
  const x = { punts: [{ id: 'H', tipus: 'arqueta' }, { id: 'HB', tipus: 'edifici' }],
              trams: [{ id: 't1', de: 'H', a: 'HB', codi: 'H200110', dist: 45 }] };
  assert.deepEqual(qts(generaMaterial(x, regles, P), 'HB'), { 'HC110/4M': 2, 'FP4': 2, 'DEC200/110': 2 });
});

test('entrada amb tap retràctil si es tria', () => {
  const x = { punts: [{ id: 'A', tipus: 'arqueta' }, { id: 'E', tipus: 'edifici' }],
              trams: [{ id: 't1', de: 'A', a: 'E', codi: 'HD14040', dist: 5 }] };
  assert.deepEqual(qts(generaMaterial(x, regles, { ...P, tap_entrada: 'retractil' }), 'E'), { 'HC40/1.25M': 2, 'FP1.25': 2, 'SECD/140': 1 });
});

test('arqueta D de Canillo (H90 entra, HD75 continua, HD32 branca)', () => {
  const x = { punts: [{ id: 'C', tipus: 'arqueta' }, { id: 'D', tipus: 'arqueta' }, { id: 'E', tipus: 'arqueta' }, { id: 'OT', tipus: 'edifici' }],
              trams: [{ id: 't1', de: 'C', a: 'D', codi: 'H16090', dist: 26 }, { id: 't2', de: 'D', a: 'E', codi: 'HD22575', dist: 24 },
                      { id: 't3', de: 'D', a: 'OT', codi: 'HD14032', dist: 1 }] };
  const m = generaMaterial(x, regles, { ...P, valvules_branca: true });
  assert.deepEqual(qts(m, 'D'), { 'TP3': 2, 'HC90/3M': 2, 'SEC/160': 2, 'HC75/2.5M': 2, 'RB3/2.5': 2, 'SECD/225': 1,
                                  'HC32/1M': 2, 'RB3/1': 2, 'SECD/140': 1, 'BV1': 2 });
  assert.match(m.grups.find(g => g.punt === 'D').titol, /Arqueta D \(H90-HD75-HD32\)/);
});

test('arqueta sense vàlvules quan es desactiven', () => {
  const x = { punts: [{ id: 'A', tipus: 'arqueta', valvules: false }, { id: 'B', tipus: 'final' }, { id: 'C', tipus: 'final' }, { id: 'D', tipus: 'final' }],
              trams: [{ id: 't1', de: 'B', a: 'A', codi: 'HD22575', dist: 5 }, { id: 't2', de: 'A', a: 'C', codi: 'HD22575', dist: 5 },
                      { id: 't3', de: 'A', a: 'D', codi: 'HD16050', dist: 5 }] };
  assert.equal(qts(generaMaterial(x, regles, P), 'A').BV1, undefined);
  assert.equal(qts(generaMaterial(x, regles, P), 'A')['BV1.5'], undefined);
});

test('derivació amb kit T de 3 canonades HD63', () => {
  const x = { punts: [{ id: 'T', tipus: 'kitT' }, { id: 'a', tipus: 'final' }, { id: 'b', tipus: 'final' }, { id: 'c', tipus: 'final' }],
              trams: ['a', 'b', 'c'].map((p, i) => ({ id: 't' + i, de: 'T', a: p, codi: 'HD20063', dist: 10 })) };
  assert.deepEqual(qts(generaMaterial(x, regles, P), 'T'), { 'TIK225/140': 1, 'HC63/2M': 6, 'TP2': 2, 'SECD/200': 3 });
});

test('unió recta amb kit I: mateixa canonada', () => {
  const x = { punts: [{ id: 'U', tipus: 'unio' }, { id: 'a', tipus: 'final' }, { id: 'b', tipus: 'final' }],
              trams: [{ id: 't1', de: 'a', a: 'U', codi: 'HD16050', dist: 90 }, { id: 't2', de: 'U', a: 'b', codi: 'HD16050', dist: 40 }] };
  assert.deepEqual(qts(generaMaterial(x, regles, P), 'U'), { 'SIS160': 1, 'HC50x50': 2, 'SECD/160': 2 });
});

test('reductor que no existeix: dos encadenats (arqueta F de Canillo)', () => {
  const x = { punts: [{ id: 'F', tipus: 'arqueta' }, { id: 'a', tipus: 'final' }, { id: 'b', tipus: 'final' }, { id: 'CB', tipus: 'edifici' }],
              trams: [{ id: 't1', de: 'a', a: 'F', codi: 'HD22575', dist: 5 }, { id: 't2', de: 'F', a: 'b', codi: 'HD16050', dist: 5 },
                      { id: 't3', de: 'F', a: 'CB', codi: 'HD14032', dist: 1 }] };
  // Criteri d'Amposta: els dos passos més equilibrats (a Canillo es va fer RB2.5/1.25 + RB1.25/1)
  const q = qts(generaMaterial(x, regles, P), 'F');
  assert.equal(q['RB2.5/1.5'], 4); assert.equal(q['RB1.5/1'], 2); assert.equal(q['RB2.5/1'], undefined); // 2 per a la branca 1.1/2" i 2 cap a 1"
});

test('de 4" a 1 1/2": RB4/2.5 + RB2.5/1.5, com l\'arqueta 2.1 d\'Amposta', () => {
  const x = { punts: [{ id: 'A', tipus: 'arqueta' }, { id: 'a', tipus: 'final' }, { id: 'b', tipus: 'final' }, { id: 'c', tipus: 'final' }],
              trams: [{ id: 't1', de: 'a', a: 'A', codi: 'H200110', dist: 5 }, { id: 't2', de: 'A', a: 'b', codi: 'H200110', dist: 5 },
                      { id: 't3', de: 'A', a: 'c', codi: 'HD16050', dist: 5 }] };
  const q = qts(generaMaterial(x, regles, P), 'A');
  assert.equal(q['RB4/2.5'], 2); assert.equal(q['RB2.5/1.5'], 2);
});

test('reductor sense cap cadena possible: es manté amb avís', () => {
  const r = reductors({ ...regles, reductors: ['RB4/3'] }, '4', '1');
  assert.deepEqual(r, [{ codi: 'RB4/1', existeix: false }]);
});

test('arqueta de 4 connexions: es genera i es marca per revisar', () => {
  const x = { punts: [{ id: 'K', tipus: 'arqueta' }, ...['a', 'b', 'c', 'd'].map(id => ({ id, tipus: 'final' }))],
              trams: [{ id: 't1', de: 'a', a: 'K', codi: 'H16090', dist: 5 }, { id: 't2', de: 'K', a: 'b', codi: 'HD22575', dist: 5 },
                      { id: 't3', de: 'K', a: 'c', codi: 'HD22575', dist: 5 }, { id: 't4', de: 'K', a: 'd', codi: 'HD16050', dist: 5 }] };
  const g = generaMaterial(x, regles, P).grups.find(g => g.punt === 'K');
  assert.equal(g.linies.find(l => l.codi === 'TP3').qt, 4);
  assert.equal(g.linies.find(l => l.codi === 'NI3').qt, 2);
  assert.ok(g.revisar);
});

test('metres de canonada amb sobrant (Canillo)', () => {
  const c = cod => canonada(regles, cod);
  assert.equal(metresTram({ codi: 'H200110', dist: 7 }, c('H200110'), P), 18);
  assert.equal(metresTram({ codi: 'H200110', dist: 45 }, c('H200110'), P), 94);
  assert.equal(metresTram({ codi: 'HD22575', dist: 24 }, c('HD22575'), P), 26);
  assert.equal(metresTram({ codi: 'HD16050', dist: 1 }, c('HD16050'), P), 1.5);
  assert.equal(metresTram({ codi: 'HD16050', dist: 1, m: 3 }, c('HD16050'), P), 3);
});

test('material de canonada agrupat per codi', () => {
  const x = { punts: [{ id: 'A', tipus: 'arqueta' }, { id: 'B', tipus: 'arqueta' }, { id: 'C', tipus: 'edifici' }],
              trams: [{ id: 't1', de: 'A', a: 'B', codi: 'H16090', dist: 21 }, { id: 't2', de: 'B', a: 'C', codi: 'H16090', dist: 23 }] };
  const g = generaMaterial(x, regles, P).grups[0];
  assert.equal(g.punt, null); assert.deepEqual(g.linies.map(l => [l.codi, l.qt, l.um]), [['H16090', 96, 'ML']]);
});

test('codi de canonada sense regla: avís i cap accessori', () => {
  const x = { punts: [{ id: 'A', tipus: 'arqueta' }, { id: 'E', tipus: 'edifici' }],
              trams: [{ id: 't1', de: 'A', a: 'E', codi: 'Q160H25S2520', dist: 10 }] };
  const m = generaMaterial(x, regles, P);
  assert.ok(m.avisos.some(a => /Q160H25S2520/.test(a)));
  assert.deepEqual(m.grups.find(g => g.punt === 'E')?.linies ?? [], []);
});

test('validació de la xarxa', () => {
  const e = validaXarxa({ punts: [{ id: 'A', tipus: 'edifici' }, { id: 'A', tipus: 'arqueta' }],
                          trams: [{ id: 't1', de: 'A', a: 'Z', codi: 'HD14040', dist: 0 }] }, regles);
  assert.ok(e.some(x => /duplicat/.test(x))); assert.ok(e.some(x => /Z/.test(x))); assert.ok(e.some(x => /distància/.test(x)));
});

test('connexió a arqueta existent H90 (A7 de Canillo): racor i tap retràctil per tub', () => {
  const x = { punts: [{ id: 'A7', tipus: 'existent' }, { id: 'A', tipus: 'arqueta' }],
              trams: [{ id: 't1', de: 'A7', a: 'A', codi: 'H16090', dist: 21 }] };
  assert.deepEqual(qts(generaMaterial(x, regles, P), 'A7'), { 'SEC/160': 2, 'HC90/3M': 2 });
});

const amposta12 = () => ({ punts: [{ id: '1.2', tipus: 'arqueta' }, { id: '1.1', tipus: 'arqueta' }, { id: 'R', tipus: 'edifici' }, { id: '1.3', tipus: 'arqueta' }],
  trams: [{ id: 't4', de: '1.1', a: '1.2', codi: 'H20090', dist: 178 }, { id: 't5', de: '1.2', a: 'R', codi: 'HD20063', dist: 25 },
          { id: 't6', de: '1.2', a: '1.3', codi: 'HD22575', dist: 33 }] });

test('vàlvules a les branques: no per defecte (com Amposta)', () => {
  assert.equal(regles.defectes.valvules_branca, false);
  assert.equal(Object.keys(qts(generaMaterial(amposta12(), regles, P), '1.2')).some(k => k.startsWith('BV')), false);
});

test('arqueta 1.2 d\'Amposta: material agrupat per connexió', () => {
  const g = generaMaterial(amposta12(), regles, P).grups.find(g => g.punt === '1.2');
  const pc = k => Object.fromEntries(g.perConnexio[k].map(x => [x.codi, x.qt]));
  assert.deepEqual(pc('t4'), { 'SEC/200-S': 2, 'HC90/3M': 2 });
  assert.deepEqual(pc('t6'), { 'SECD/225': 1, 'HC75/2.5M': 2, 'RB3/2.5': 2 });
  assert.deepEqual(pc('t5'), { 'SECD/200': 1, 'HC63/2M': 2, 'RB3/2': 2 });
  assert.deepEqual(pc('centre'), { TP3: 2 });
  assert.deepEqual(g.connexions.map(c => [c.tram, c.altre]), [['t4', '1.1'], ['t6', '1.3'], ['t5', 'R']]);
});

test('previsió a l\'arqueta (VF d\'Amposta): reduccions, matxons, vàlvules i colzes', () => {
  const x = { punts: [{ id: 'VF', tipus: 'arqueta', previsions: [{ rosca: '1.5', colze: true }] }, { id: 'a', tipus: 'final' }, { id: 'b', tipus: 'final' }],
              trams: [{ id: 't11', de: 'a', a: 'VF', codi: 'H20090', dist: 10 }, { id: 't12', de: 'VF', a: 'b', codi: 'H20090', dist: 10 }] };
  const g = generaMaterial(x, regles, P).grups.find(g => g.punt === 'VF');
  const q = Object.fromEntries(g.linies.map(l => [l.codi, l.qt]));
  assert.equal(q.TP3, 2); assert.equal(q.SL3, undefined);
  assert.deepEqual(Object.fromEntries(g.perConnexio['previsio:0'].map(x => [x.codi, x.qt])), { 'RB3/1.5': 2, 'NI1.5': 4, 'BV1.5': 2, 'EL1.5': 2 });
});

test('previsió sense colze', () => {
  const x = { punts: [{ id: 'P', tipus: 'arqueta', previsions: [{ rosca: '1.25', colze: false }] }, { id: 'a', tipus: 'final' }, { id: 'b', tipus: 'final' }],
              trams: [{ id: 't1', de: 'a', a: 'P', codi: 'HD22563', dist: 10 }, { id: 't2', de: 'P', a: 'b', codi: 'HD22563', dist: 10 }] };
  const pc = Object.fromEntries(generaMaterial(x, regles, P).grups.find(g => g.punt === 'P').perConnexio['previsio:0'].map(x => [x.codi, x.qt]));
  assert.deepEqual(pc, { 'RB2/1.25': 2, 'NI1.25': 4, 'BV1.25': 2 });
});

test('tap escollit a cada entrada a edifici', () => {
  const x = { punts: [{ id: 'A', tipus: 'arqueta' }, { id: 'CT', tipus: 'edifici', tap: 'retractil' }, { id: 'EM', tipus: 'edifici' }],
              trams: [{ id: 't1', de: 'A', a: 'CT', codi: 'HD20050', dist: 5 }, { id: 't2', de: 'A', a: 'EM', codi: 'HD20050', dist: 5 }] };
  const m = generaMaterial(x, regles, P);
  assert.equal(qts(m, 'CT')['SECD/200-S'], 1); assert.equal(qts(m, 'EM')['DECD200/50'], 1);
});
