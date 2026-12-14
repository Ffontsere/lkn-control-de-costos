// Esquema de principi de la xarxa: disposició automàtica i dibuix SVG (sense geografia).
// Cada xarxa connectada és un ramal. Dins del ramal, el troncal (el tram de Ø més gran) continua recte
// i cada derivació baixa una fila; les derivacions d'una derivació fan el mateix.
import { canonada } from './regles.js';
import { TIPUS_PUNT } from './xarxa.js';

const dMax = (regles, codi) => Math.max(0, ...(canonada(regles, codi)?.portadors.map(p => p.d) ?? [0]));

export function distribueix(xarxa, regles) {
  const ids = new Set(xarxa.punts.map(p => p.id));
  const trams = xarxa.trams.filter(t => ids.has(t.de) && ids.has(t.a) && t.de !== t.a);
  const veins = new Map([...ids].map(id => [id, []]));
  for (const t of trams) { veins.get(t.de).push({ t, altre: t.a }); veins.get(t.a).push({ t, altre: t.de }); }
  const tipus = new Map(xarxa.punts.map(p => [p.id, p.tipus]));
  const vist = new Set(), components = [];
  // Arrel: connexió a xarxa existent; si no, extrem del tram de Ø més gran; si no, el primer punt
  const ordre = [...ids].sort((a, b) => {
    const pa = tipus.get(a) === 'existent' ? 2 : veins.get(a).length === 1 ? 1 : 0, pb = tipus.get(b) === 'existent' ? 2 : veins.get(b).length === 1 ? 1 : 0;
    const da = Math.max(0, ...veins.get(a).map(v => dMax(regles, v.t.codi))), db = Math.max(0, ...veins.get(b).map(v => dMax(regles, v.t.codi)));
    return pb - pa || db - da;
  });
  for (const arrel of ordre) {
    if (vist.has(arrel)) continue;
    // Arbre per amplada; els trams que tornen a un punt ja vist tanquen un anell
    const fills = new Map(), arestes = [], usats = new Set(), cua = [arrel]; vist.add(arrel);
    while (cua.length) {
      const id = cua.shift(); fills.set(id, []);
      for (const { t, altre } of veins.get(id)) {
        if (usats.has(t)) continue; usats.add(t);
        if (vist.has(altre)) { arestes.push({ tram: t, de: id, a: altre, anell: true }); continue; }
        vist.add(altre); cua.push(altre); fills.get(id).push({ id: altre, t }); arestes.push({ tram: t, de: id, a: altre, anell: false });
      }
    }
    const mida = id => 1 + fills.get(id).reduce((s, f) => s + mida(f.id), 0);
    const pos = new Map();
    const posa = (id, col, fila) => {
      pos.set(id, { id, col, fila });
      const fs = [...fills.get(id)].sort((a, b) => dMax(regles, b.t.codi) - dMax(regles, a.t.codi) || mida(b.id) - mida(a.id));
      let max = fila;
      fs.forEach((f, i) => { max = posa(f.id, col + 1, i === 0 ? fila : max + 1); });
      return max;
    };
    posa(arrel, 0, 0);
    components.push({ arrel, nodes: [...pos.values()], arestes });
  }
  return { components };
}

// ---------- Dibuix ----------
const COLORS = { 20: '#7a8b99', 25: '#5d7a8c', 32: '#2f7fb5', 40: '#1f9d8b', 50: '#3c9a3f', 63: '#a3a12a', 75: '#d08a1e', 90: '#d0571e', 110: '#b8323a', 125: '#7d2d6b' };
export const colorDiametre = d => COLORS[d] ?? '#444';
// Un color per codi de canonada (com el document d'Amposta): ordenats per Ø, colors ben diferents
const PALETA = ['#e8a400', '#d4148e', '#d6201f', '#1aa3c4', '#7bc043', '#1f4e79', '#7b3fa0', '#00843d', '#8c5a2b', '#5e6862', '#e0661b', '#2b6cb0'];
export const ROSCA_TXT = { '0.75': '3/4"', '1': '1"', '1.25': '1.1/4"', '1.5': '1.1/2"', '2': '2"', '2.5': '2.1/2"', '3': '3"', '4': '4"' };

export function descripcioCanonada(c) {
  const ds = c.portadors.map(p => p.d), doble = c.portadors.length > 1;
  return `canonada ${doble ? 'doble' : 'individual'} de diàmetre interior ${ds.join('+')} i diàmetre corrugat exterior de ${c.jaqueta} mm`;
}

export function estilCanonades(xarxa, regles) {
  const codis = [...new Set(xarxa.trams.map(t => String(t.codi || '').toUpperCase()).filter(Boolean))]
    .sort((a, b) => dMax(regles, a) - dMax(regles, b) || a.localeCompare(b));
  return new Map(codis.map((codi, i) => {
    const c = canonada(regles, codi);
    return [codi, { color: PALETA[i % PALETA.length], individual: (c?.portadors.length ?? 1) === 1, desc: c ? descripcioCanonada(c) : 'canonada sense regles' }];
  }));
}

// Traç d'un tram: doble = una línia gruixuda; individual (anada i tornada) = doble línia
export function tracTram(d, est, w, extra = '') {
  const col = est?.color ?? '#444';
  return est?.individual
    ? `<path d="${d}" stroke="${col}" stroke-width="${w * 1.7}" fill="none" stroke-linejoin="round" ${extra}/><path d="${d}" stroke="#fff" stroke-width="${w * 0.55}" fill="none" stroke-linejoin="round"/>`
    : `<path d="${d}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linejoin="round" ${extra}/>`;
}

export const numTram = (xarxa, t) => xarxa.trams.indexOf(t) + 1;
const escS = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = v => (Math.round(v * 10) / 10).toLocaleString('ca-ES');

export function simbol(tipus, x, y, s = 7) {
  const st = 'stroke="#1d2320" stroke-width="1.6"';
  switch (tipus) {
    case 'edifici': return `<path d="M${x - s} ${y + s}V${y - s / 3}L${x} ${y - s - 2}L${x + s} ${y - s / 3}V${y + s}Z" fill="#fff" ${st}/>`;
    case 'existent': return `<circle cx="${x}" cy="${y}" r="${s}" fill="#fff" ${st}/><path d="M${x - s * .7} ${y - s * .7}L${x + s * .7} ${y + s * .7}M${x + s * .7} ${y - s * .7}L${x - s * .7} ${y + s * .7}" ${st}/>`;
    case 'cambra': return `<rect x="${x - s - 2}" y="${y - s - 2}" width="${2 * s + 4}" height="${2 * s + 4}" fill="#fff" ${st}/><rect x="${x - s + 2}" y="${y - s + 2}" width="${2 * s - 4}" height="${2 * s - 4}" fill="none" ${st}/>`;
    case 'kitT': case 'kitH': case 'kitL': return `<path d="M${x} ${y - s}L${x + s} ${y}L${x} ${y + s}L${x - s} ${y}Z" fill="#1d2320" ${st}/>`;
    case 'unio': return `<rect x="${x - s * 0.8}" y="${y - s * 1.1}" width="${s * 1.6}" height="${s * 2.2}" rx="${s * 0.5}" fill="#fff" ${st}/>`;
    case 'arqueta': {
      const pts = Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? s * 0.55 : s * 1.25, a = Math.PI * i / 8; return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`; });
      return `<polygon points="${pts.join(' ')}" fill="#1d2320"/>`;
    }
    case 'final': return `<path d="M${x} ${y - s}V${y + s}" stroke="#1d2320" stroke-width="3.5"/>`;
    default: return `<rect x="${x - s}" y="${y - s}" width="${2 * s}" height="${2 * s}" fill="#fff" ${st}/>`;
  }
}

// Llista de material d'un punt, en línies «2 × HC40/1.25M»
export function liniesMaterial(mat, punt) {
  const g = mat.grups.find(g => g.punt === punt);
  return (g?.linies ?? []).filter(l => !l.esborrada).map(l => `${fmt(l.qt)} × ${l.codi}`);
}

export function svgEsquema(disp, mat, xarxa, regles, { material = true, titol = '', llegenda = true } = {}) {
  const COL = material ? 250 : 170, LH = 12.5, M = 26;
  const estils = estilCanonades(xarxa, regles);
  const punt = new Map(xarxa.punts.map(p => [p.id, p]));
  const out = []; let y0 = M + (titol ? 26 : 0), ample = 0;
  if (titol) out.push(`<text x="${M}" y="${M + 6}" class="titol">${escS(titol)}</text>`);
  disp.components.forEach((c, ci) => {
    // alçada de cada fila: la del quadre de material més alt
    const files = Math.max(...c.nodes.map(n => n.fila)) + 1;
    // quadres de més de 6 línies van a dues columnes
    const filesQuadre = n => { const k = liniesMaterial(mat, n).length; return k > 6 ? Math.ceil(k / 2) : k; };
    const alt = Array.from({ length: files }, (_, f) => 40 + (material ? Math.max(0, ...c.nodes.filter(n => n.fila === f).map(n => filesQuadre(n.id))) * LH + 18 : 10));
    const yFila = alt.reduce((acc, h, i) => (acc.push(i ? acc[i - 1] + alt[i - 1] : 0), acc), []);
    const top = y0 + (disp.components.length > 1 ? 22 : 0);
    if (disp.components.length > 1) out.push(`<text x="${M}" y="${y0 + 10}" class="ramal">Ramal ${ci + 1}</text>`);
    const P = id => { const n = c.nodes.find(n => n.id === id); return { x: M + 20 + n.col * COL, y: top + 16 + yFila[n.fila] }; };
    // trams
    for (const a of c.arestes) {
      const p = P(a.de), q = P(a.a), est = estils.get(String(a.tram.codi).toUpperCase());
      const etq = `Tram ${numTram(xarxa, a.tram)} – ${fmt(a.tram.dist ?? a.tram.m ?? 0)} m`;
      if (a.anell) { out.push(tracTram(`M${p.x} ${p.y}L${q.x} ${q.y}`, est, 3, 'stroke-dasharray="6 4"')); continue; }
      const path = p.y === q.y ? `M${p.x} ${p.y}H${q.x}` : `M${p.x} ${p.y}V${q.y}H${q.x}`;
      out.push(tracTram(path, est, 3.4));
      out.push(`<text x="${p.x + 14}" y="${q.y - 7}" class="tram">${etq}</text>`);
    }
    // punts i material
    for (const n of c.nodes) {
      const { x, y } = P(n.id), p = punt.get(n.id);
      (p?.previsions ?? []).filter(v => v?.rosca).forEach((v, i) => {
        const dx = (i + 1) * 16;
        out.push(`<path d="M${x} ${y}h${dx * 0.3}v-26" stroke="#1d2320" stroke-width="1.6" stroke-dasharray="4 3" fill="none"/><text x="${x + dx * 0.3 + 3}" y="${y - 28}" class="cap">Previsió ${escS(ROSCA_TXT[v.rosca] ?? v.rosca)}</text>`);
      });
      out.push(simbol(p?.tipus, x, y));
      out.push(`<text x="${x - 8}" y="${y - 12}" class="punt" text-anchor="end">${escS(n.id)}</text>`);
      if (material) {
        const ls = liniesMaterial(mat, n.id);
        if (ls.length) {
          const dues = ls.length > 6, nf = dues ? Math.ceil(ls.length / 2) : ls.length;
          const w = COL - 34, h = nf * LH + 16, bx = x + 10, by = y + 12;
          out.push(`<rect x="${bx}" y="${by}" width="${w}" height="${h}" class="quadre"/>`);
          out.push(`<text x="${bx + 6}" y="${by + 12}" class="cap">${escS(TIPUS_PUNT[p?.tipus] ?? '')}${p?.nom ? ` · ${escS(p.nom)}` : ''}</text>`);
          ls.forEach((l, i) => out.push(`<text x="${bx + 6 + (dues && i >= nf ? w / 2 : 0)}" y="${by + 13 + ((dues ? i % nf : i) + 1) * LH}" class="mat">${escS(l)}</text>`));
        }
      }
      ample = Math.max(ample, x + COL);
    }
    y0 = top + yFila[files - 1] + alt[files - 1] + 24;
  });
  // llegenda de canonades i d'edificis
  const W = Math.max(ample, llegenda ? 760 : 300);
  let ly = y0 + 4;
  if (!llegenda) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${y0}" width="${W}" height="${y0}" font-family="Barlow, Arial, sans-serif">
<style>.titol{font-size:16px;font-weight:600}.ramal{font-size:13px;font-weight:600;fill:#00592a}.tram{font-size:11px;font-weight:600;fill:#1d2320}.punt{font-size:12px;font-weight:700}
.quadre{fill:#fbfcfb;stroke:#c9d1cb}.cap{font-size:10px;font-weight:600;fill:#5e6862}.mat{font-size:10.5px;fill:#1d2320}</style>
${out.join('\n')}</svg>`;
  out.push(`<text x="${M}" y="${ly}" class="ramal">Canonades</text>`); ly += 16;
  for (const [codi, est] of estils) {
    out.push(tracTram(`M${M} ${ly - 4}h26`, est, 3.4));
    out.push(`<text x="${M + 34}" y="${ly}" class="punt">${escS(codi)}</text><text x="${M + 110}" y="${ly}" class="mat">${escS(est.desc)}</text>`); ly += 16;
  }
  const eds = xarxa.punts.filter(p => p.tipus === 'edifici' && p.nom);
  if (eds.length) {
    let ey = y0 + 4, ex = M + 560;
    out.push(`<text x="${ex}" y="${ey}" class="ramal">Edificis a connectar</text>`); ey += 16;
    for (const p of eds) { out.push(`<text x="${ex}" y="${ey}" class="punt">${escS(p.id)}</text><text x="${ex + 60}" y="${ey}" class="mat">${escS(p.nom)}</text>`); ey += 15; }
    ly = Math.max(ly, ey);
  }
  const H = ly + 6;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Barlow, Arial, sans-serif">
<style>.titol{font-size:16px;font-weight:600}.ramal{font-size:13px;font-weight:600;fill:#00592a}.tram{font-size:11px;font-weight:600;fill:#1d2320}.punt{font-size:12px;font-weight:700}
.quadre{fill:#fbfcfb;stroke:#c9d1cb}.cap{font-size:10px;font-weight:600;fill:#5e6862}.mat{font-size:10.5px;fill:#1d2320}</style>
${out.join('\n')}</svg>`;
}
