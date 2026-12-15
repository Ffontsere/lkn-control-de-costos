// Document «Esquema de canonades» (model: 20241021_0011416_Esquema_canonades_LKN_v7, Amposta).
// Pàgines A4 apaïsades: plànol + llegendes, plànol + taula de trams, entrades a edifici, unions i arquetes.
import { canonada } from './regles.js';
import { TIPUS_PUNT, metresTram } from './xarxa.js';
import { estilCanonades, tracTram, numTram, ROSCA_TXT, simbol } from './esquema.js';
import { rotllosDelTram } from './volums.js';
import { LOGO_PRINT } from './logo.js';

const escD = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtD = v => (Math.round(v * 10) / 10).toLocaleString('ca-ES');

// Família d'una peça pel codi: nom en català i foto del catàleg
export function familia(codi, regles) {
  const c = String(codi).toUpperCase();
  const can = canonada(regles, c);
  if (can) return { nom: 'Canonada', foto: can.portadors.length > 1 ? 'canonada_doble' : 'canonada_individual' };
  const R = [
    [/^(HC|SC)\d+\/[\d.]+M$/, 'Racor', 'racor'], [/^(HC|SC)\d+X\d+$/, 'Racor unió', 'unio'], [/^HLC/, 'Colze PE-X', 'colze_pex'],
    [/^DECD/, 'Tap de protecció doble', 'tap_proteccio_doble'], [/^DEC/, 'Tap de protecció', 'tap_proteccio'],
    [/^SECD/, 'Tap termoretràctil doble', 'tap_retractil_doble'], [/^SEC/, 'Tap termoretràctil', 'tap_retractil'],
    [/^FP/, 'Punt fix', 'punt_fix'], [/^TP/, 'Te', 'te'], [/^EL/, 'Colze', 'colze'], [/^SL/, 'Maniguet', 'maniguet'],
    [/^RB/, 'Reducció', 'reduccio'], [/^NI/, 'Matxó', 'matxo'], [/^PL/, 'Tap roscat', 'tap_roscat'], [/^BV/, 'Vàlvula d\'esfera', 'valvula'],
    [/^SIS/, 'Kit d\'aïllament recte', 'kit_I'], [/^TIK/, 'Kit d\'aïllament en T', 'kit_T'], [/^HIK/, 'Kit d\'aïllament en H', 'kit_H'],
    [/^LIK/, 'Kit d\'aïllament en L', 'kit_L'], [/^UIC/, 'Cambra d\'inspecció', 'cambra'], [/^SSL/, 'Maniguet de contracció', null]
  ];
  const f = R.find(([re]) => re.test(c));
  return f ? { nom: f[1], foto: f[2] } : { nom: 'Peça', foto: null };
}

const nomPunt = (xarxa, id) => {
  const p = xarxa.punts.find(p => p.id === id);
  if (!p) return id;
  return p.tipus === 'edifici' ? (p.nom || id) : `${TIPUS_PUNT[p.tipus]} ${id}${p.nom ? ` (${p.nom})` : ''}`;
};

function filaPeca(x, regles, fotos) {
  const f = familia(x.codi, regles);
  return `<div class="peca">${f.foto && fotos[f.foto] ? `<img src="${fotos[f.foto]}" alt="">` : '<span class="sense-foto"></span>'}
    <span class="q">${fmtD(x.qt)} ×</span><span class="n">${escD(f.nom)}</span><b>${escD(x.codi)}</b></div>`;
}

// Mini-esquema d'una arqueta: connexions al voltant, amb «2 × H20090»
function miniEsquema(g, punt, estils) {
  const W = 300, H = 150, cx = 150, cy = 75;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]];
  const out = [];
  g.connexions.forEach((c, i) => {
    const [dx, dy] = dirs[i % dirs.length], L = 52, est = estils.get(String(c.codi).toUpperCase());
    out.push(tracTram(`M${cx} ${cy}L${cx + dx * L} ${cy + dy * L}`, est, 4));
    const tx = cx + dx * (L + 6), ty = cy + dy * (L + 6) + 4;
    out.push(`<text x="${tx}" y="${ty}" text-anchor="${dx > 0.1 ? 'start' : dx < -0.1 ? 'end' : 'middle'}" font-size="10.5" font-weight="700">${c.tubs} × ${escD(c.codi)}</text>`);
  });
  (punt.previsions ?? []).filter(v => v?.rosca).forEach((v, i) => {
    const [dx, dy] = dirs[(g.connexions.length + i) % dirs.length];
    out.push(`<path d="M${cx} ${cy}L${cx + dx * 44} ${cy + dy * 44}" stroke="#1d2320" stroke-width="2" stroke-dasharray="4 3"/>`);
    out.push(`<text x="${cx + dx * 50}" y="${cy + dy * 50 + 4}" text-anchor="${dx > 0.1 ? 'start' : dx < -0.1 ? 'end' : 'middle'}" font-size="10">Previsió ${escD(ROSCA_TXT[v.rosca] ?? v.rosca)}</text>`);
  });
  out.push(simbol(punt.tipus, cx, cy, 9));
  return `<svg viewBox="0 0 ${W} ${H}" class="mini" font-family="Barlow, Arial, sans-serif">${out.join('')}</svg>`;
}

function cap(o, sub) {
  return `<header class="doc-cap"><img class="doc-logo" src="${LOGO_PRINT}" alt="LKN Sistemes"><h1>${escD(o.capcalera.obra)}</h1>${sub ? `<h2>${escD(sub)}</h2>` : ''}</header>`;
}

function llegendes(xarxa, estils) {
  const eds = xarxa.punts.filter(p => p.tipus === 'edifici');
  return `<div class="llegendes">
    ${eds.length ? `<h3>Edificis a connectar</h3><table>${eds.map(p => `<tr><td><b>${escD(p.id)}</b></td><td>${escD(p.nom || '')}</td></tr>`).join('')}</table>` : ''}
    <h3>Canonades</h3><table>${[...estils].map(([codi, e]) => `<tr><td><svg width="34" height="12">${tracTram('M2 6H32', e, 4)}</svg></td>
      <td><b>${escD(codi)}</b><br><small>${escD(e.desc)}</small></td></tr>`).join('')}</table></div>`;
}

export function documentEsquema({ oferta: o, mat, regles, rotllos, fotos, dibuix, ambPlanol = true }) {
  const x = o.xarxa, estils = estilCanonades(x, regles), P = o.params;
  const grups = new Map(mat.grups.filter(g => g.punt).map(g => [g.punt, g]));
  const pags = [];
  // 1. Plànol + llegendes
  pags.push(`${cap(o)}<div class="doc-planol">${dibuix}${llegendes(x, estils)}</div>`);
  // 2. Plànol + taula de trams (16 trams per pàgina)
  for (let i = 0; i < Math.max(1, x.trams.length); i += 16) pags.push(`${cap(o, i ? 'Trams (continuació)' : '')}<div class="doc-planol petit${ambPlanol ? '' : ' sense-dibuix'}">${ambPlanol ? dibuix : ''}<table class="trams"><thead><tr><th></th><th>Tram</th><th>Inicial</th><th>Final</th><th>Canonada</th>
    <th>Longitud tram</th><th>Longitud canonada</th><th>Rotllos</th></tr></thead><tbody>
    ${x.trams.slice(i, i + 16).map(t => { const e = estils.get(String(t.codi).toUpperCase()), c = canonada(regles, t.codi);
      return `<tr><td><svg width="26" height="10">${tracTram('M1 5H25', e, 3.5)}</svg></td><td><b>Tram ${numTram(x, t)}</b></td>
        <td>${escD(nomPunt(x, t.de))}</td><td>${escD(nomPunt(x, t.a))}</td><td><b>${escD(t.codi)}</b></td>
        <td class="n">${fmtD(t.dist ?? 0)} m</td><td class="n">${c ? `${fmtD(metresTram(t, c, P))} m` : ''}</td><td class="rot">${escD(rotllosDelTram(rotllos, t.id))}</td></tr>`; }).join('')}
    </tbody></table></div>`);
  // 3. Entrades a edifici, agrupades per tipus de canonada i de tap
  // un edifici pot tenir més d'una entrada (Sala de Calderes d'Amposta: una simple i una doble)
  const tipusEntrada = new Map();
  for (const p of x.punts.filter(p => p.tipus === 'edifici')) for (const c of grups.get(p.id)?.connexions ?? []) {
    const cc = canonada(regles, c.codi), ret = (p.tap ?? P.tap_entrada) === 'retractil';
    const k = `${cc?.portadors.length > 1 ? 'doble' : 'simple'}|${ret ? 'retractil' : 'proteccio'}`;
    (tipusEntrada.get(k) ?? tipusEntrada.set(k, []).get(k)).push({ p, c });
  }
  if (tipusEntrada.size) {
    pags.push(`${cap(o, 'Entrada a edifici')}<div class="fitxes">${[...tipusEntrada].map(([k, ps]) => {
      const [tc, tap] = k.split('|');
      const files = ps.map(({ p, c }) => { const g = grups.get(p.id);
        const per = Object.fromEntries((g.perConnexio[c.tram] ?? []).map(z => [familia(z.codi, regles).nom.replace(/ doble$/, ''), z]));
        const cel = n => per[n] ? `${fmtD(per[n].qt)} × <b>${escD(per[n].codi)}</b>` : '';
        return `<tr><td><b>${escD(p.id)}</b> ${escD(p.nom || '')}</td><td>${c.tubs} × <b>${escD(c.codi)}</b></td><td>${cel(tap === 'retractil' ? 'Tap termoretràctil' : 'Tap de protecció')}</td><td>${cel('Racor')}</td><td>${cel('Punt fix')}</td></tr>`; }).join('');
      const doble = tc === 'doble', f = n => fotos[n] ? `<img src="${fotos[n]}" alt="">` : '';
      return `<article class="fitxa"><h3>Entrada canonada ${tc}</h3><p class="sub">${tap === 'retractil' ? 'Tap termoretràctil (protegeix l\'aïllament)' : 'Tap de protecció (protegeix l\'aïllament)'}</p>
        <div class="tira">${f(doble ? 'canonada_doble' : 'canonada_individual')}${f(tap === 'retractil' ? (doble ? 'tap_retractil_doble' : 'tap_retractil') : (doble ? 'tap_proteccio_doble' : 'tap_proteccio'))}${f('racor')}${f('punt_fix')}</div>
        <table><thead><tr><th>Edifici</th><th>Canonada</th><th>Tap</th><th>Racor (unit a la canonada interior)</th><th>Punt fix (ancoratge a terra o paret)</th></tr></thead><tbody>${files}</tbody></table></article>`;
    }).join('')}</div>`);
  }
  // 4. Unions de trams (unió recta i colze)
  const unions = x.punts.filter(p => ['unio', 'kitL'].includes(p.tipus) && grups.get(p.id)?.connexions.length === 2);
  for (let i = 0; i < unions.length; i += 4) {
    pags.push(`${cap(o, 'Unió de trams')}<div class="fitxes dues quatre">${unions.slice(i, i + 4).map(p => {
      const g = grups.get(p.id), [a, b] = g.connexions;
      const tramTxt = [a, b].map(c => `Tram ${numTram(x, x.trams.find(t => t.id === c.tram))}`).join(' i ');
      const seq = [{ codi: a.codi, qt: a.tubs }, ...(g.perConnexio[a.tram] ?? []), ...(g.perConnexio.centre ?? []), ...(g.perConnexio[b.tram] ?? []), { codi: b.codi, qt: b.tubs }];
      return `<article class="fitxa"><h3>${escD(TIPUS_PUNT[p.tipus])} ${escD(p.id)}</h3><p class="sub">${escD(tramTxt)}: ${escD(nomPunt(x, a.altre))} a ${escD(nomPunt(x, b.altre))}</p>
        ${miniEsquema(g, p, estils)}<div class="sequencia">${seq.map(z => filaPeca(z, regles, fotos)).join('')}</div></article>`;
    }).join('')}</div>`);
  }
  // 5. Arquetes, cambres i derivacions amb kit: dues per pàgina
  const nusos = x.punts.filter(p => ['arqueta', 'cambra', 'kitT', 'kitH'].includes(p.tipus) && grups.get(p.id)?.linies.length);
  for (let i = 0; i < nusos.length; i += 2) {
    pags.push(`${cap(o, 'Arquetes')}<div class="fitxes dues">${nusos.slice(i, i + 2).map(p => {
      const g = grups.get(p.id);
      const blocs = g.connexions.map(c => `<div class="bloc"><h4>Cap a ${escD(nomPunt(x, c.altre))}</h4>
          ${filaPeca({ codi: c.codi, qt: c.tubs }, regles, fotos)}${(g.perConnexio[c.tram] ?? []).map(z => filaPeca(z, regles, fotos)).join('')}</div>`);
      const centre = g.perConnexio.centre?.length ? `<div class="bloc centre"><h4>Centre</h4>${g.perConnexio.centre.map(z => filaPeca(z, regles, fotos)).join('')}</div>` : '';
      const prev = (p.previsions ?? []).filter(v => v?.rosca).map((v, j) => g.perConnexio[`previsio:${j}`]?.length
        ? `<div class="bloc previsio"><h4>Previsió ${escD(ROSCA_TXT[v.rosca] ?? v.rosca)}</h4>${g.perConnexio[`previsio:${j}`].map(z => filaPeca(z, regles, fotos)).join('')}</div>` : '');
      return `<article class="fitxa"><h3>${escD(p.tipus === 'arqueta' ? 'Arqueta' : TIPUS_PUNT[p.tipus])} ${escD(p.id)}${p.nom ? ` · ${escD(p.nom)}` : ''}</h3>
        ${miniEsquema(g, p, estils)}<div class="blocs">${centre}${blocs.join('')}${prev.join('')}</div></article>`;
    }).join('')}</div>`);
  }
  return pags.map(p => `<section class="doc-pagina">${p}</section>`).join('');
}
