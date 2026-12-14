// Consultes sobre les regles del catàleg Terrendis (dades/regles-terrendis.json).

export function rosca(regles, d) {
  return regles.rosques[d] ?? null;
}

// Fitxa d'accessoris d'un codi de canonada, o null si no és a les regles.
export function canonada(regles, codi) {
  const c = regles.canonades[String(codi || '').trim().toUpperCase()];
  if (!c) return null;
  return { ...c, codi, portadors: c.portadors.map(p => ({ ...p, rosca: rosca(regles, p.d) })) };
}

// Compara dues rosques ('0.75' < '1' < … < '4').
export function ordreRosca(regles, r) {
  return regles.ordre_rosques.indexOf(r);
}

// Codi de reductor mascle/femella; existeix = és al catàleg.
export function reductor(regles, gran, petita) {
  const codi = `RB${gran}/${petita}`;
  return { codi, existeix: regles.reductors.includes(codi) };
}

// Kit per jaqueta màxima ('T', 'H', 'L'): el primer que admet la jaqueta.
export function kitPerJaqueta(regles, tipus, jaqueta) {
  return regles.kits[tipus].find(k => jaqueta <= k.max_jaqueta)?.codi ?? null;
}

// Nom curt d'una canonada per als títols: H90, HD75, S32, SD50.
export function nomCurt(c) {
  return `${c.tipus}${Math.max(...c.portadors.map(p => p.d))}`;
}

// Reductors per passar de la rosca gran a la petita: directe si existeix; si no, dos encadenats (p. ex. RB2.5/1.25 + RB1.25/1).
export function reductors(regles, gran, petita) {
  const d = reductor(regles, gran, petita);
  if (d.existeix) return [d];
  // primer la rosca intermèdia que fa els dos passos més equilibrats (com Amposta: 4" → 2.1/2" → 1.1/2")
  const mitjana = Math.sqrt(Number(gran) * Number(petita));
  for (const mig of [...regles.ordre_rosques].sort((a, b) => Math.abs(Math.log(a / mitjana)) - Math.abs(Math.log(b / mitjana)))) {
    const a = reductor(regles, gran, mig), b = reductor(regles, mig, petita);
    if (a.existeix && b.existeix) return [a, b];
  }
  return [d];
}

// ---------- Edició de regles ----------
const llista = v => [...new Set(v)].join('; ');
const parts = s => String(s ?? '').split(';').map(x => x.trim()).filter(Boolean);

// Canonada → fila editable (els camps per portador, separats per «;» quan són diferents)
export function filaCanonada(codi, c) {
  const p = c.portadors;
  return { codi, tipus: c.tipus, jaqueta: c.jaqueta, tubs: c.tubs, d: llista(p.map(q => q.d)),
           hc: llista(p.map(q => q.hc)), hcx: llista(p.map(q => q.hcx ?? '')), hlc: llista(p.map(q => q.hlc ?? '')),
           fp: llista(p.map(q => q.fp)), dec: c.dec, sec: c.sec, kg_m: c.kg_m ?? null };
}

// Fila editable → canonada. Els accessoris buits s'omplen amb el patró del catàleg (HC/SC + Ø + rosca, FP + rosca).
export function canonadaDeFila(f, regles) {
  const ds = parts(f.d).map(Number);
  const doble = /D$/.test(f.tipus) || ds.length > 1;
  const nPort = doble ? 2 : 1;
  const dsP = Array.from({ length: nPort }, (_, i) => ds[i] ?? ds[0]);
  const font = /^S/.test(f.tipus) ? 'SC' : 'HC';
  const camp = (k, i, patró) => { const v = parts(f[k]); return v[i] ?? v[0] ?? patró; };
  const portadors = dsP.map((d, i) => {
    const r = regles.rosques[d];
    return { d, hc: camp('hc', i, r ? `${font}${d}/${r}M` : ''), hcx: camp('hcx', i, `${font}${d}x${d}`),
             hlc: camp('hlc', i, font === 'HC' ? `HLC${d}x${d}` : null) || null, fp: camp('fp', i, r ? `FP${r}` : '') };
  });
  return { tipus: f.tipus, jaqueta: Number(f.jaqueta), tubs: Number(f.tubs) || (doble ? 1 : 2), portadors,
           dec: f.dec || '', sec: f.sec || '', ...(Number(f.kg_m) > 0 ? { kg_m: Number(f.kg_m) } : {}) };
}

// Comprova les regles abans de desar-les.
export function validaRegles(regles, rotllos) {
  const errors = [], avisos = [];
  for (const [codi, c] of Object.entries(regles.canonades)) {
    if (!codi.trim()) errors.push('Hi ha una canonada sense codi');
    if (!(c.jaqueta > 0)) errors.push(`${codi}: falta la jaqueta`);
    for (const p of c.portadors) {
      if (!regles.rosques[p.d]) errors.push(`${codi}: el diàmetre ${p.d} no té rosca assignada`);
      if (!p.hc) errors.push(`${codi}: falta el racor`);
    }
    if (!c.dec || !c.sec) avisos.push(`${codi}: falta algun tap`);
    if (rotllos && !rotllos.jaquetes[String(c.jaqueta)]) avisos.push(`${codi}: la jaqueta ${c.jaqueta} no és a la taula de rotllos (no se'n calcularà el volum)`);
    if (rotllos && c.kg_m == null && rotllos.kg_m[codi] == null) avisos.push(`${codi}: falta el pes per metre`);
  }
  for (const x of regles.extres ?? []) if (!x.codi || !(x.qt > 0)) errors.push(`Peça extra de «${x.tipus}» sense codi o quantitat`);
  return { errors, avisos };
}
