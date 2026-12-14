// Rotllos i volum de transport (taula Terrendis «short cut coils»).
import { canonada } from './regles.js';

// peces: [{codi, id, m}] (un per tram). Agrupa per codi en rotllos ≤ maxM (first-fit decreixent).
export function proposaRotllos(peces, maxM) {
  const perCodi = new Map();
  for (const p of peces) {
    let m = Number(p.m) || 0;
    const llista = perCodi.get(p.codi) ?? [];
    // Un tram més llarg que un rotllo es parteix: caldrà una unió a obra
    while (m > maxM) { llista.push({ id: p.id, m: maxM, partit: true }); m -= maxM; }
    if (m > 0) llista.push({ id: p.id, m, partit: m !== Number(p.m) });
    perCodi.set(p.codi, llista);
  }
  const out = [];
  for (const [codi, llista] of perCodi) {
    const rotllos = [];
    for (const p of llista.sort((a, b) => b.m - a.m)) {
      const r = rotllos.find(r => r.m + p.m <= maxM + 1e-9);
      if (r) { r.m += p.m; r.trams.push(p.id); r.peces.push({ id: p.id, m: p.m }); if (p.partit) r.partit = true; }
      else rotllos.push({ codi, m: p.m, trams: [p.id], peces: [{ id: p.id, m: p.m }], partit: !!p.partit });
    }
    for (const r of rotllos) {
      out.push({ codi, m: Math.round(r.m * 100) / 100, trams: [...new Set(r.trams)], peces: r.peces, talls: r.peces.length - 1,
                 ...(r.partit ? { avis: 'Tram més llarg que un rotllo: cal una unió a obra' } : {}) });
    }
  }
  return out;
}

// rotllos: [{codi, m}]; dades: dades/rotllos.json; kgAccessoris: pes total dels accessoris.
export function calculaVolums(rotllos, dades, regles, kgAccessoris = 0) {
  const avisos = [];
  const res = rotllos.map(r => {
    const c = canonada(regles, r.codi);
    const taula = c && dades.jaquetes[String(c.jaqueta)];
    const fila = taula?.find(f => Number(r.m) <= f.max_m);
    if (!c) avisos.push(`${r.codi}: canonada sense regles, no es pot calcular el volum`);
    else if (!fila) avisos.push(`${r.codi} de ${r.m} m: més llarg que la taula de rotllos (jaqueta ${c.jaqueta})`);
    const kgm = c?.kg_m ?? dades.kg_m[r.codi];
    if (kgm == null) avisos.push(`${r.codi}: pes per metre desconegut`);
    return { ...r, jaqueta: c?.jaqueta ?? null, amplada: fila?.amplada ?? 0, alcada: fila?.alcada ?? 0, kg: (kgm ?? 0) * Number(r.m) };
  });
  return {
    rotllos: res,
    amplada: res.reduce((s, r) => s + r.amplada, 0),
    alcada: Math.max(0, ...res.map(r => r.alcada)),
    kg: res.reduce((s, r) => s + r.kg, 0) + kgAccessoris,
    kgCanonada: res.reduce((s, r) => s + r.kg, 0),
    kgAccessoris,
    avisos
  };
}

// Com surt cada tram dels rotllos, com a la taula d'Amposta: «2 rotllos de 90 m: cal tallar a obra (35+55 m)»
export function rotllosDelTram(rotllos, tramId) {
  const fmt = v => (Math.round(v * 10) / 10).toLocaleString('ca-ES');
  const seus = rotllos.filter(r => (r.peces ?? []).some(p => p.id === tramId));
  if (!seus.length) return '';
  const desc = seus.map(r => r.peces.length === 1 ? `rotllo de ${fmt(r.m)} m` : `rotllo de ${fmt(r.m)} m: cal tallar a obra (${r.peces.map(p => fmt(p.m)).join('+')} m)`);
  const iguals = desc.every(d => d === desc[0]);
  return iguals && desc.length > 1 ? `${desc.length} ${desc[0].replace('rotllo', 'rotllos')}` : desc.join(' · ');
}
