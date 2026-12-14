// Xarxa Terrendis (trams i punts) → material (canonada + accessoris per punt).
import { canonada, ordreRosca, reductors, kitPerJaqueta, nomCurt } from './regles.js';

export const TIPUS_PUNT = {
  edifici: 'Entrada a edifici', arqueta: 'Arqueta', kitT: 'Derivació kit T', kitH: 'Derivació kit H',
  kitL: 'Colze kit L', unio: 'Unió recta', cambra: "Cambra d'inspecció", final: 'Final de línia', existent: 'Connexió a arqueta existent'
};
// Connexions que espera cada tipus de punt ([mínim, màxim])
const CONNEXIONS = { edifici: [1, 99], final: [1, 1], existent: [1, 99], unio: [2, 2], kitL: [2, 2], kitT: [3, 3], kitH: [4, 4], arqueta: [2, 99], cambra: [2, 6] };

// Metres de canonada d'un tram: anada i tornada si és individual (2 tubs), més el sobrant.
export function metresTram(t, c, P) {
  if (Number(t.m) > 0) return Number(t.m);
  const tubs = Number(t.tubs) || c?.tubs || 1;
  const d = Number(t.dist) || 0;
  return tubs * (d <= P.tram_curt_m ? P.tram_curt_long_m : d + P.sobrant_m);
}

export function validaXarxa(x, regles) {
  const err = [], ids = new Set();
  for (const p of x.punts) {
    if (!p.id) err.push('Hi ha un punt sense identificador');
    else if (ids.has(p.id)) err.push(`Punt ${p.id} duplicat`);
    ids.add(p.id);
    if (!TIPUS_PUNT[p.tipus]) err.push(`Punt ${p.id}: tipus «${p.tipus}» desconegut`);
  }
  for (const t of x.trams) {
    const nom = `Tram ${t.de || '?'}–${t.a || '?'}`;
    for (const e of [t.de, t.a]) if (!ids.has(e)) err.push(`${nom}: el punt «${e ?? ''}» no existeix`);
    if (!(Number(t.dist) > 0) && !(Number(t.m) > 0)) err.push(`${nom}: falta la distància`);
    if (!canonada(regles, t.codi)) err.push(`${nom}: la canonada «${t.codi}» no té regles d'accessoris`);
  }
  for (const p of x.punts) {
    const n = x.trams.filter(t => t.de === p.id || t.a === p.id).length, r = CONNEXIONS[p.tipus];
    if (r && (n < r[0] || n > r[1])) err.push(`${TIPUS_PUNT[p.tipus]} ${p.id}: té ${n} connexions i n'espera ${r[0] === r[1] ? r[0] : `${r[0]} o més`}`);
  }
  return err;
}

// Llista d'extrems de portador d'una connexió: un per portador i per tub.
const extremsPortador = e => Array.from({ length: e.tubs }, () => e.c.portadors).flat();

export function generaMaterial(x, regles, P) {
  const avisos = [], grups = [];
  // --- Canonada agrupada per codi
  const tub = new Map();
  for (const t of x.trams) {
    const c = canonada(regles, t.codi);
    if (!c) avisos.push(`Tram ${t.de}–${t.a}: la canonada «${t.codi}» no té regles; no se'n generen accessoris`);
    const k = String(t.codi || '').trim().toUpperCase();
    const l = tub.get(k) ?? { codi: k, qt: 0, um: 'ML', regla: 'Σ trams (distància + sobrant)', trams: [] };
    l.qt += metresTram(t, c, P); l.trams.push(t.id); tub.set(k, l);
  }
  grups.push({ titol: 'Canonada', punt: null, linies: [...tub.values()] });

  // --- Accessoris per punt
  for (const p of x.punts) {
    const ends = x.trams.filter(t => t.de === p.id || t.a === p.id)
      .map(t => ({ t, c: canonada(regles, t.codi) })).filter(e => e.c)
      .map(e => ({ ...e, tubs: Number(e.t.tubs) || e.c.tubs }))
      .sort((a, b) => Math.max(...b.c.portadors.map(q => q.d)) - Math.max(...a.c.portadors.map(q => q.d)) || b.c.jaqueta - a.c.jaqueta);
    const g = grup(p, ends);
    if (!ends.length) { grups.push(g); continue; }
    // conn: a quina connexió pertany la peça (id del tram, 'centre' o 'previsio:i'), per a les fitxes
    const add = (codi, qt, regla, avis, conn = 'centre') => {
      if (!codi || !qt) return;
      const l = g.linies.find(l => l.codi === codi);
      if (l) { l.qt += qt; if (avis && !l.avis) l.avis = avis; }
      else g.linies.push({ codi, qt, um: 'UN', regla, ...(avis ? { avis } : {}) });
      const pc = g.perConnexio[conn] ??= [];
      const x = pc.find(x => x.codi === codi); if (x) x.qt += qt; else pc.push({ codi, qt });
    };
    const r = CONNEXIONS[p.tipus];
    if (r && (ends.length < r[0] || ends.length > r[1])) g.revisar = `té ${ends.length} connexions`;
    receptes[p.tipus]?.({ p, ends, add, g, regles, P });
    // Peces extra definides a les regles per a aquest tipus de punt
    for (const x of regles.extres ?? []) if (x.tipus === p.tipus) {
      const n = x.per === 'connexio' ? ends.length : x.per === 'tub' ? ends.reduce((s, e) => s + e.tubs, 0) : 1;
      add(x.codi, x.qt * n, 'Peça extra de les regles', null, 'centre');
    }
    grups.push(g);
  }
  return { grups, avisos };
}

function grup(p, ends) {
  const nom = p.nom ? `${p.id} – ${p.nom}` : p.id;
  const tit = ends.length ? ` (${ends.map(e => nomCurt(e.c)).join('-')})` : '';
  return { titol: `${TIPUS_PUNT[p.tipus] ?? p.tipus} ${nom}${tit}`, punt: p.id, tipus: p.tipus, nom, sufix: tit, linies: [], perConnexio: {},
           connexions: ends.map(e => ({ tram: e.t.id, codi: e.c.codi, altre: e.t.de === p.id ? e.t.a : e.t.de, tubs: e.tubs })) };
}

// Unió de portadors dins d'arquetes, cambres i kits: tes, unions i reductors per circuit (anada i tornada).
function connectaCircuits({ p, ends, add, regles, valvules, g }) {
  const prev = (p.previsions ?? []).filter(x => x?.rosca);
  const n = ends.length + prev.length;
  const llistes = ends.map(extremsPortador);
  const circuits = Math.max(2, ...llistes.map(l => l.length));
  // Tram principal: les dues connexions més grans; la resta són branques
  const branques = new Set(ends.slice(2));
  if (n > 3) g.revisar = g.revisar || `${n} connexions: comprova l'encadenament de tes`;
  for (let k = 0; k < circuits; k++) {
    const pes = llistes.map((l, i) => ({ q: l[k], e: ends[i] })).filter(x => x.q);
    if (!pes.length) continue;
    const rosques = [...pes.map(x => x.q.rosca), ...prev.map(x => x.rosca)];
    const T = rosques.reduce((m, r) => ordreRosca(regles, r) > ordreRosca(regles, m) ? r : m, rosques[0]);
    for (const { q, e } of pes) add(q.hc, 1, 'Racor PE-X per portador', null, e.t.id);
    if (n === 2) add(`SL${T}`, 1, 'Maniguet entre racors');
    else { add(`TP${T}`, n - 2, 'Te per circuit'); if (n > 3) add(`NI${T}`, n - 3, 'Unió entre tes'); }
    for (const { q, e } of pes) {
      if (q.rosca !== T) afegeixReductors(add, regles, T, q.rosca, e.t.id);
      if (valvules && branques.has(e)) add(`BV${q.rosca}`, 1, 'Vàlvula de bola a la branca', null, e.t.id);
    }
    // Previsió de connexió futura: reducció, matxons, vàlvula d'esfera i, si cal, colze (sense canonada)
    prev.forEach((x, i) => {
      const c = `previsio:${i}`;
      if (x.rosca !== T) afegeixReductors(add, regles, T, x.rosca, c);
      add(`NI${x.rosca}`, 2, 'Matxons de la previsió', null, c);
      add(`BV${x.rosca}`, 1, 'Vàlvula d\'esfera de la previsió', null, c);
      if (x.colze) add(`EL${x.rosca}`, 1, 'Colze de la previsió', null, c);
    });
  }
}

const tapsRetractils = (ends, add) => { for (const e of ends) add(e.c.sec, e.tubs, 'Tap retràctil per tub', null, e.t.id); };

const receptes = {
  edifici({ p, ends, add, P }) {
    const ret = (p.tap ?? P.tap_entrada) === 'retractil';
    for (const e of ends) {
      add(ret ? e.c.sec : e.c.dec, e.tubs, ret ? 'Tap retràctil per tub' : 'Tap de protecció per tub', null, e.t.id);
      for (const q of extremsPortador(e)) { add(q.hc, 1, 'Racor PE-X per portador', null, e.t.id); add(q.fp, 1, 'Punt fix per portador', null, e.t.id); }
    }
  },
  final({ ends, add }) {
    tapsRetractils(ends, add);
    for (const q of extremsPortador(ends[0])) { add(q.hc, 1, 'Racor PE-X per portador', null, ends[0].t.id); add(`PL${q.rosca}`, 1, 'Tap roscat', null, ends[0].t.id); }
  },
  existent({ ends, add }) {
    tapsRetractils(ends, add);
    for (const e of ends) for (const q of extremsPortador(e)) add(q.hc, 1, 'Racor PE-X per portador', null, e.t.id);
  },
  arqueta(o) {
    tapsRetractils(o.ends, o.add);
    connectaCircuits({ ...o, valvules: o.p.valvules ?? o.P.valvules_branca });
  },
  cambra(o) {
    const { regles, ends, add } = o;
    add(regles.kits.cambra.codi, 1, 'Cambra d\'inspecció');
    for (const e of ends) {
      const m = regles.kits.cambra.maniguets[e.c.jaqueta];
      add(m ?? `SSL?${e.c.jaqueta}`, 1, 'Maniguet de contracció per entrada', m ? null : `Cap maniguet per a jaqueta ${e.c.jaqueta}`, e.t.id);
    }
    receptes.arqueta(o);
  },
  kitT(o) { kit(o, 'T'); },
  kitH(o) { kit(o, 'H'); },
  unio({ ends, add, regles, g }) {
    const jaq = Math.max(...ends.map(e => e.c.jaqueta));
    const k = regles.kits.I[jaq];
    add(k ?? `SIS?${jaq}`, 1, 'Kit d\'aïllament recte', k ? null : `Cap kit I per a jaqueta ${jaq}`);
    tapsRetractils(ends, add);
    unioDirecta({ ends, add, regles, g }, 'hcx', 'SL');
  },
  kitL({ ends, add, regles, g }) {
    const jaq = Math.max(...ends.map(e => e.c.jaqueta));
    const k = kitPerJaqueta(regles, 'L', jaq);
    add(k ?? `LIK?${jaq}`, 1, 'Kit d\'aïllament en L', k ? null : `Cap kit L per a jaqueta ${jaq}`);
    tapsRetractils(ends, add);
    unioDirecta({ ends, add, regles, g }, 'hlc', 'EL');
  }
};

function kit(o, tipus) {
  const { ends, add, regles } = o;
  const jaq = Math.max(...ends.map(e => e.c.jaqueta));
  const k = kitPerJaqueta(regles, tipus, jaq);
  add(k ?? `${tipus}IK?${jaq}`, 1, `Kit d'aïllament en ${tipus}`, k ? null : `Cap kit ${tipus} per a jaqueta ${jaq}`);
  tapsRetractils(ends, add);
  connectaCircuits({ ...o, valvules: o.p.valvules ?? false });
}

// Dues canonades: si el portador és igual, una peça PE-X×PE-X; si no, racors + peça roscada + reductor.
function unioDirecta({ ends, add, regles }, peca, roscada) {
  const [a, b] = ends.map(extremsPortador);
  for (let k = 0; k < Math.max(a.length, b.length); k++) {
    const qa = a[k], qb = b[k];
    if (!qa || !qb) continue;
    if (qa.d === qb.d && qa[peca]) { add(qa[peca], 1, peca === 'hcx' ? 'Unió PE-X×PE-X' : 'Colze PE-X×PE-X'); continue; }
    const T = ordreRosca(regles, qa.rosca) >= ordreRosca(regles, qb.rosca) ? qa.rosca : qb.rosca;
    add(qa.hc, 1, 'Racor PE-X per portador', null, ends[0].t.id); add(qb.hc, 1, 'Racor PE-X per portador', null, ends[1].t.id);
    add(`${roscada}${T}`, 1, roscada === 'SL' ? 'Maniguet roscat' : 'Colze roscat');
    for (const [q, e] of [[qa, ends[0]], [qb, ends[1]]]) if (q.rosca !== T) afegeixReductors(add, regles, T, q.rosca, e.t.id);
  }
}

function afegeixReductors(add, regles, T, t, conn) {
  const rs = reductors(regles, T, t);
  for (const rb of rs) add(rb.codi, 1, rs.length > 1 ? 'Reductors encadenats a la rosca del portador' : 'Reductor a la rosca del portador',
                           rb.existeix ? null : `${rb.codi} no existeix al catàleg`, conn);
}
