// Lectura de tarifes en Excel. Rep els fulls ja convertits en files (array d'arrays) perquè es pugui provar sense navegador.
// Formats: llista NUP de Terrendis, Excel d'oferta OFERTA_Costos_04 (columnes F, G, X) i Excel genèric (Codi + Preu compra).
const MESOS = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
                gener: 1, febrer: 2, març: 3, maig: 5, juny: 6, juliol: 7, agost: 8, setembre: 9, novembre: 11, desembre: 12 };
const iso = (a, m, d) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const umDe = u => /^(m|ml|mts?)$/i.test(String(u ?? '').trim()) ? 'ML' : 'UN';
const clau = c => String(c).trim().toUpperCase();

function dataDe(textos, nomFitxer) {
  for (const t of textos) {
    const m = String(t ?? '').toLowerCase().match(/(\d{1,2}) de ([a-zç]+) de (\d{4})/);
    if (m && MESOS[m[2]]) return iso(m[3], MESOS[m[2]], m[1]);
  }
  for (const t of [...textos, nomFitxer]) { const m = String(t ?? '').match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return iso(m[1], m[2], m[3]); }
  return null;
}

function nup(fulls) {
  for (const { files } of fulls) {
    const h = files.findIndex(r => r?.some(c => /^no\.?\s*art/i.test(String(c ?? ''))) && r.some(c => /precio\s*unit/i.test(String(c ?? ''))));
    if (h < 0) continue;
    const cap = files[h].map(c => String(c ?? ''));
    const ci = cap.findIndex(c => /^no\.?\s*art/i.test(c)), di = cap.findIndex(c => /descrip/i.test(c)),
          ui = cap.findIndex(c => /^ud\.?$|unidad/i.test(c.trim())), pi = cap.findIndex(c => /precio\s*unit/i.test(c));
    const articles = []; let familia = null;
    for (const r of files.slice(h + 1)) {
      if (!r) continue;
      if (!r[ci] && r[di]) { familia = String(r[di]).trim(); continue; }
      if (r[ci] && typeof r[pi] === 'number')
        articles.push({ codi: String(r[ci]).trim(), pf: null, desc: String(r[di] ?? '').trim(), um: umDe(r[ui]), pc: r[pi], familia });
    }
    return { format: 'NUP Terrendis', articles, data: dataDe([...files.slice(0, h + 1).flat()], '') };
  }
  return null;
}

function oferta(fulls) {
  const m = new Map();
  for (const { files } of fulls) for (const r of files) {
    const codi = r?.[5], desc = r?.[6], pc = r?.[23];
    if (typeof codi === 'string' && desc && typeof pc === 'number' && !m.has(clau(codi)))
      m.set(clau(codi), { codi: codi.trim(), pf: r[4] ? String(r[4]).trim() : null, desc: String(desc).trim(), um: r[11] ? umDe(r[11]) : 'UN', pc, familia: null });
  }
  return m.size ? { format: 'Oferta OFERTA_Costos', articles: [...m.values()], data: null } : null;
}

function generic(fulls) {
  for (const { files } of fulls) {
    const h = files.findIndex(r => r?.some(c => /^c[oó]di/i.test(String(c ?? ''))) && r.some(c => /preu.*compra|precio.*compra|^pc$/i.test(String(c ?? ''))));
    if (h < 0) continue;
    const cap = files[h].map(c => String(c ?? '').toLowerCase());
    const ci = cap.findIndex(c => /^c[oó]di/.test(c)), pi = cap.findIndex(c => /preu.*compra|precio.*compra|^pc$/.test(c));
    const di = cap.findIndex(c => /descrip/.test(c)), ai = cap.findIndex(c => /a3|^pf/.test(c)), ui = cap.findIndex(c => /^um$|^ud|unitat|unidad/.test(c));
    const articles = files.slice(h + 1).filter(r => r?.[ci] && typeof r[pi] === 'number')
      .map(r => ({ codi: String(r[ci]).trim(), pf: ai >= 0 && r[ai] ? String(r[ai]) : null, desc: di >= 0 ? String(r[di] ?? '') : '', um: ui >= 0 ? umDe(r[ui]) : 'UN', pc: r[pi], familia: null }));
    if (articles.length) return { format: 'Genèric', articles, data: null };
  }
  return null;
}

// fulls: [{nom, files}]; anterior: tarifa carregada abans (per conservar els codis A3 i comparar preus).
export function llegeixTarifa(fulls, nomFitxer, anterior = null) {
  const t = nup(fulls) ?? oferta(fulls) ?? generic(fulls);
  if (!t) throw new Error("no s'hi reconeix cap format de tarifa (llista NUP de Terrendis, oferta OFERTA_Costos o columnes «Codi» i «Preu compra»)");
  const ant = new Map((anterior?.articles ?? []).map(a => [clau(a.codi), a]));
  const canvis = { nous: 0, pujen: 0, baixen: 0, iguals: 0 };
  for (const a of t.articles) {
    const v = ant.get(clau(a.codi));
    if (!a.pf && v?.pf) a.pf = v.pf;
    if (!v) canvis.nous++; else if (a.pc > v.pc + 1e-9) canvis.pujen++; else if (a.pc < v.pc - 1e-9) canvis.baixen++; else canvis.iguals++;
  }
  return { proveidor: 'Terrendis', format: t.format, data: t.data ?? dataDe([], nomFitxer), origen: nomFitxer, articles: t.articles,
           ...(anterior ? { canvis } : {}) };
}
