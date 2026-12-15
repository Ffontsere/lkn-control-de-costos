// Interfície de «Control de costos» (fase 1: Terrendis). Depèn de: regles.js, xarxa.js, volums.js, costos.js, fitxer.js
// i de les constants REGLES (regles de fàbrica) i ROTLLOS que incrusta el build.
import { canonada, filaCanonada, canonadaDeFila, validaRegles } from './regles.js';
import { llegeixTarifa } from './tarifa.js';
import { distribueix, svgEsquema, simbol, liniesMaterial, estilCanonades, tracTram, numTram, ROSCA_TXT } from './esquema.js';
import { documentEsquema } from './document.js';
import { LOGO_PRINT } from './logo.js';
import { recorregut, longitudPlanol, llocEtiqueta, escalaDe, planolBuit } from './planol.js';
import { TIPUS_PUNT, validaXarxa, generaMaterial, metresTram } from './xarxa.js';
import { proposaRotllos, calculaVolums } from './volums.js';
import { calculaCostos, indexTarifa } from './costos.js';
import { novaOferta, serialitza, llegeix } from './fitxer.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const eur = (v, d = 2) => (Number(v) || 0).toLocaleString('ca-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = v => `${((Number(v) || 0) * 100).toLocaleString('ca-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const CLAU_TARIFA = 'lkn-control-de-costos:tarifa-terrendis';
const TITOLS_ES = { edifici: 'Entrada a edificio', arqueta: 'Arqueta', kitT: 'Derivación kit T', kitH: 'Derivación kit H', kitL: 'Codo kit L',
                    unio: 'Unión recta', cambra: 'Cámara de inspección', final: 'Final de línea', existent: 'Conexión a arqueta existente' };

const S = { regles: null, reglesFont: { tipus: 'fabrica' }, reglesBrut: false, reglesEdita: false, oferta: null, tarifa: null, idx: new Map(), tab: 'xarxa', brut: false, nomFitxer: null, filtre: '', ordre: null, calc: null };

// ---------- càlcul complet a partir de l'oferta ----------
function calcula() {
  const o = S.oferta, P = o.params;
  const errors = validaXarxa(o.xarxa, S.regles);
  const mat = generaMaterial(o.xarxa, S.regles, P);
  const m = o.manual, avisos = [...mat.avisos];
  const claus = new Set();
  for (const g of mat.grups) {
    for (const l of g.linies) {
      l.clau = `${g.punt ?? '_tub'}|${l.codi}`; claus.add(l.clau);
      if (m.edits[l.clau]) { Object.assign(l, m.edits[l.clau]); l.manual = true; }
      l.esborrada = m.esborrades.includes(l.clau);
    }
  }
  for (const a of m.afegides) {
    let g = mat.grups.find(g => (g.punt ?? '_tub') === a.grup);
    if (!g) { g = mat.grups.find(g => g.punt === '_altres'); if (!g) { g = { titol: 'Altres', punt: '_altres', tipus: 'altres', nom: 'Altres', sufix: '', linies: [] }; mat.grups.push(g); } }
    g.linies.push({ ...a, clau: `afegida|${a.id}`, regla: 'Afegida a mà', manual: true, afegida: true });
  }
  for (const k of Object.keys(m.edits)) if (!claus.has(k)) avisos.push(`Hi ha un canvi manual (${k.replace('|', ' · ')}) que ja no correspon a cap línia generada`);
  const titolDe = new Map(mat.grups.map(g => [g, g.titol]));
  const linies = mat.grups.flatMap(g => g.linies.filter(l => !l.esborrada).map(l => ({ ...l, grup: g.titol, grupObj: g })));
  // Transport triat
  const tr = o.transport.ofertes[o.transport.triat];
  const params = { ...P, transport: tr?.preu ?? 0 };
  const costos = calculaCostos(linies, S.idx, params);
  // Volums
  // una peça per tub: les individuals (anada i tornada) van en rotllos separats, com a Amposta
  const peces = o.xarxa.trams.filter(t => t.codi).flatMap(t => {
    const c = canonada(S.regles, t.codi), n = Number(t.tubs) || c?.tubs || 1, m = metresTram(t, c, P) / n;
    return Array.from({ length: n }, () => ({ codi: String(t.codi).toUpperCase(), id: t.id, m }));
  });
  const proposta = proposaRotllos(peces, P.max_rotllo_m);
  const rotllos = o.rotllos ?? proposta;
  const sumaPerCodi = rs => rs.reduce((acc, r) => (acc[r.codi] = (acc[r.codi] || 0) + Number(r.m), acc), {});
  const a = sumaPerCodi(rotllos), b = sumaPerCodi(proposta);
  const quadren = Object.keys({ ...a, ...b }).every(k => Math.abs((a[k] || 0) - (b[k] || 0)) < 0.01);
  const kgAcc = linies.filter(l => l.um !== 'ML').reduce((s, l) => s + (S.regles.pesos[l.codi] || 0) * l.qt, 0);
  const volums = calculaVolums(rotllos, ROTLLOS, S.regles, kgAcc);
  if (o.rotllos && !quadren) volums.avisos.unshift('Els rotllos editats no quadren amb els metres de canonada actuals. Torna a proposar-los o revisa\'ls.');
  S.calc = { errors, mat, avisos, costos, volums, proposta, titolDe };
}

function canvi(fn) { fn(); S.brut = true; calcula(); render(); }

// ---------- render ----------
function render() {
  const o = S.oferta, c = S.calc;
  $('#obra').textContent = o.capcalera.obra || 'Oferta sense nom';
  $('#fitxer').textContent = S.nomFitxer ? `${S.nomFitxer}${S.brut ? ' (canvis sense desar)' : ''}` : (S.brut ? 'Sense desar' : '');
  $('#tarifa-estat').innerHTML = S.tarifa
    ? `Tarifa del ${esc(S.tarifa.data)}${edatTarifa() > 183 ? ' <b class="avis" title="La tarifa té més de 6 mesos">(antiga)</b>' : ''}`
    : '<b class="avis">Cap tarifa carregada: els costos surten a 0</b>';
  const rf = S.reglesFont;
  $('#regles-estat').innerHTML = rf.tipus === 'compartides'
    ? `Regles compartides v${S.regles.versio}${S.reglesBrut ? ' <b class="avis">(canvis sense desar)</b>' : ''}`
    : rf.tipus === 'pendent' ? '<button data-acc="regles-permis">Carrega les regles compartides</button>'
    : `<b class="avis" title="${rf.tipus === 'importades' ? 'Regles importades en aquest navegador' : 'Regles de fàbrica'}: connecta el fitxer compartit a la pestanya Regles">Regles no compartides</b>`;
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('actiu', b.dataset.tab === S.tab));
  const vr = validaRegles(S.regles, ROTLLOS);
  const n = { regles: vr.errors.length, xarxa: c.errors.length, material: c.avisos.length + c.mat.grups.filter(g => g.revisar).length, volums: c.volums.avisos.length,
              costos: c.costos.totals.senseTarifa + c.costos.totals.margeBaix };
  for (const [k, v] of Object.entries(n)) $(`nav [data-tab="${k}"] .n`).textContent = v || '';
  $('main').innerHTML = VISTES[S.tab]();
  if (S.tab === 'planol') prepPlanol();
  renderTotals();
}

function edatTarifa() { return S.tarifa?.data ? (Date.now() - new Date(S.tarifa.data)) / 864e5 : 0; }

function renderTotals() {
  const t = S.calc.costos.totals, min = S.oferta.params.marge_minim;
  const cls = v => v < min ? 'baix' : '';
  $('#totals').innerHTML = `
    <div><span>Venda</span><b>${eur(t.venda)} €</b></div>
    <div><span>Cost material</span><b>${eur(t.costMaterial)} €</b></div>
    <div><span>Transport</span><b>${eur(t.transport)} €</b></div>
    <div><span>Guany</span><b>${eur(t.guany)} €</b></div>
    <div class="marge ${cls(t.marge)}"><span>Marge</span><b>${pct(t.marge)}</b><i style="--m:${Math.max(0, Math.min(1, t.marge))}"></i></div>
    <div class="${cls(t.margeCanonada)}"><span>Canonada</span><b>${pct(t.margeCanonada)}</b></div>
    <div class="${cls(t.margeAccessoris)}"><span>Accessoris</span><b>${pct(t.margeAccessoris)}</b></div>
    ${t.senseTarifa ? `<div class="alerta"><span>Sense preu</span><b>${t.senseTarifa}</b></div>` : ''}
    ${t.margeBaix ? `<div class="alerta"><span>Marge baix</span><b>${t.margeBaix}</b></div>` : ''}`;
}

// Opcions de cada punt: tap a l'entrada d'edifici; previsions a arquetes, cambres i kits
function opcionsPunt(p, i) {
  if (p.tipus === 'edifici') return `<select data-punt="${i}" data-k="tap" title="Tap de l'entrada">
      <option value="" ${!p.tap ? 'selected' : ''}>Tap per defecte</option><option value="proteccio" ${p.tap === 'proteccio' ? 'selected' : ''}>Tap de protecció</option>
      <option value="retractil" ${p.tap === 'retractil' ? 'selected' : ''}>Tap termoretràctil</option></select>`;
  if (!['arqueta', 'cambra', 'kitT', 'kitH'].includes(p.tipus)) return '';
  const rs = S.regles.ordre_rosques;
  return `${(p.previsions ?? []).map((v, j) => `<span class="previsio">Previsió <select data-prev="${i}" data-j="${j}" data-k="rosca">${rs.map(r => `<option value="${r}" ${r === v.rosca ? 'selected' : ''}>${ROSCA_TXT[r]}</option>`).join('')}</select>
      <label><input type="checkbox" data-prev="${i}" data-j="${j}" data-k="colze" ${v.colze ? 'checked' : ''}> colze</label>
      <button class="x" data-acc="treu-previsio" data-i="${i}" data-j="${j}">×</button></span>`).join('')}
    <button data-acc="afegeix-previsio" data-i="${i}" class="petit">+ previsió</button>`;
}

const llistaAvisos = (arr, cls = 'avisos') => arr.length ? `<ul class="${cls}">${arr.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : '';

const VISTES = {
  esquema() {
    const o = S.oferta, e = o.esquema ??= { material: true, imprimeixA: true, imprimeixB: true };
    if (!o.xarxa.trams.length) return '<p class="buit">Quan entris la xarxa, aquí sortirà l\'esquema de principi amb el material de cada punt.</p>';
    return `<div class="parametres">
        <label class="inline"><input type="checkbox" data-esq="material" ${e.material ? 'checked' : ''}> Material de cada punt</label>
        <label class="inline"><input type="checkbox" data-esq="imprimeixA" ${e.imprimeixA ? 'checked' : ''}> Inclou l'esquema a l'oferta PDF</label>
        <span class="nota">Cada xarxa connectada surt com un ramal. El tram de Ø més gran continua recte i les derivacions baixen.</span>
        <button data-acc="esquema-svg" style="margin-left:auto">Exporta l'esquema (SVG)</button>
      </div>
      <div class="esquema">${esquemaSVG()}</div>`;
  },

  planol() {
    const o = S.oferta, pl = o.planol ??= planolBuit(), m = S.planMode;
    if (!pl.pdf) return `<div class="buit"><p>Carrega el plànol del client en PDF (si és un DWG, exporta'l abans a PDF). Hi podràs col·locar els punts de la xarxa, traçar el recorregut de cada tram i mesurar-ne la distància.</p>
      <button data-acc="planol-carrega" class="primari">Carrega el plànol (PDF)</button></div>`;
    const trams = o.xarxa.trams, punts = o.xarxa.punts;
    const pendents = punts.filter(p => !pl.punts[p.id]).length;
    const ajuda = m?.tipus === 'colloca' ? `Fes clic al plànol on va <b>${esc(m.id)}</b>.${m.seguit ? ' Després passarà al punt següent.' : ''}`
      : m?.tipus === 'traca' ? `Fes clic als punts de pas del tram <b>${esc(m.nom)}</b>. Prem «Acaba» quan arribis.`
      : m?.tipus === 'escala' ? `Fes clic a dos punts del plànol d'una distància coneguda (${m.p ? 'falta el segon' : 'el primer'}).`
      : 'Arrossega els punts, els vèrtexs dels trams i els quadres de material per moure\'ls.';
    return `<div class="planol-pantalla">
      <aside>
        <div class="fila-botons"><button data-acc="planol-carrega">Canvia el plànol</button><button data-acc="planol-treu">Treu</button></div>
        <p class="nota">${esc(pl.nom)}</p>
        <h3>Escala</h3>
        <p>${pl.escala ? `1 m = ${eur(pl.escala.px / pl.escala.m, 1)} px` : '<b class="avis">Sense escala: no es poden mesurar els trams</b>'}</p>
        <button data-acc="planol-escala">${pl.escala ? 'Torna a fixar l\'escala' : 'Fixa l\'escala'}</button>
        <div class="mode">${ajuda}${m ? ' <button data-acc="planol-acaba">Acaba</button>' : ''}</div>
        <h3>Punts <span class="nota">${pendents ? `${pendents} per col·locar` : 'tots col·locats'}</span></h3>
        ${pendents ? '<button data-acc="planol-seguit">Col·loca els pendents en ordre</button>' : ''}
        <ul class="llista-planol">${punts.map(p => `<li class="${m?.tipus === 'colloca' && m.id === p.id ? 'actiu' : ''}">
          <button data-acc="planol-punt" data-id="${esc(p.id)}">${esc(p.id)}</button> <span>${esc(TIPUS_PUNT[p.tipus])}</span>
          ${pl.punts[p.id] ? '<b class="ok">✓</b>' : '<b class="avis">—</b>'}</li>`).join('')}</ul>
        <h3>Trams</h3>
        <table class="edita"><thead><tr><th>Tram</th><th>Xarxa</th><th>Plànol</th><th></th></tr></thead><tbody>
        ${trams.map(t => { const lp = longitudPlanol(pl, t); return `<tr class="${m?.tipus === 'traca' && m.tram === t.id ? 'actiu' : ''}">
          <td>${esc(t.de)}–${esc(t.a)}</td><td class="n">${t.dist != null ? `${eur(t.dist, 1)} m` : ''}</td>
          <td class="n">${lp != null ? `${eur(lp, 1)} m` : ''}</td>
          <td><button data-acc="planol-traca" data-tram="${esc(t.id)}" ${recorregut(pl, t) ? '' : 'disabled'}>${pl.rutes[t.id]?.length ? 'Retraça' : 'Traça'}</button></td></tr>`; }).join('')}
        </tbody></table>
        <button data-acc="planol-distancies" ${pl.escala ? '' : 'disabled'}>Posa les distàncies del plànol a la xarxa</button>
        <h3>Presentació</h3>
        <label class="inline"><input type="checkbox" data-pl="mostraMaterial" ${pl.mostraMaterial ? 'checked' : ''}> Material de cada punt</label>
        <label class="inline"><input type="checkbox" data-esq="imprimeixB" ${(o.esquema?.imprimeixB ?? true) ? 'checked' : ''}> Inclou el plànol a l'oferta PDF</label>
      </aside>
      <div class="planol-vista">
        <div class="zoom"><button data-acc="planol-zoom" data-f="0.8">−</button><button data-acc="planol-zoom" data-f="1.25">+</button><button data-acc="planol-zoom" data-f="0">Ajusta</button></div>
        <div class="planol-capa" id="planol-capa">${S.planImg ? `<img id="planol-img" src="${S.planImg.url}" alt="">
          <svg id="planol-svg" viewBox="0 0 ${S.planImg.w} ${S.planImg.h}" class="${m ? 'mode-' + m.tipus : ''}"></svg>` : '<p class="buit">Preparant el plànol…</p>'}</div>
      </div></div>`;
  },

  regles() {
    const R = S.regles, ed = S.reglesEdita, vr = validaRegles(R, ROTLLOS), rf = S.reglesFont;
    const dis = ed ? '' : 'disabled';
    const inp = (attrs, v, cls = '') => `<input ${attrs} value="${esc(v ?? '')}" class="${cls}" ${dis}>`;
    const aTarifa = c => !c || !S.tarifa || S.idx.has(String(c).toUpperCase()) ? '' : 'fora-tarifa';
    const cols = [['codi', 'Codi', 'mig'], ['tipus', 'Tipus', 'molt-curt'], ['jaqueta', 'Jaqueta', 'molt-curt n'], ['tubs', 'Tubs', 'molt-curt n'], ['d', 'Ø portadors', 'curt'],
                  ['hc', 'Racor', 'mig'], ['hcx', 'Unió', 'mig'], ['hlc', 'Colze', 'mig'], ['dec', 'Tap protecció', 'mig'], ['sec', 'Tap retràctil', 'mig'], ['fp', 'Punt fix', 'curt'], ['kg_m', 'kg/m', 'molt-curt n']];
    const D = R.defectes;
    const def = (k, et, conv = v => v) => `<label>${et}${inp(`data-def="${k}"`, conv(D[k]), 'n curt')}</label>`;
    const kitsI = Object.entries(R.kits.I), man = Object.entries(R.kits.cambra.maniguets);
    return `<div class="parametres">
        <span class="font-regles">${rf.tipus === 'compartides' ? `Fitxer compartit: <b>${esc(rf.nom)}</b> · versió ${R.versio} del ${esc(String(R.data ?? '').slice(0, 10))}` : 'Aquestes regles només són en aquest navegador.'}</span>
        <button data-acc="regles-connecta">Connecta el fitxer compartit</button>
        <button data-acc="regles-crea">Crea el fitxer compartit</button>
        <button data-acc="regles-exporta">Exporta</button><button data-acc="regles-importa">Importa</button>
        ${ed ? `<button data-acc="regles-desa" class="primari">Desa les regles</button><button data-acc="regles-descarta">Descarta els canvis</button>`
             : '<button data-acc="regles-edita" class="primari">Edita les regles</button>'}
      </div>
      ${llistaAvisos(vr.errors, 'errors')}${llistaAvisos(vr.avisos)}
      <section><header><h2>Canonades</h2>${ed ? '<button data-acc="regla-afegeix-canonada">Afegeix canonada</button>' : ''}</header>
        <p class="nota">Els camps per portador van separats per «;» quan són diferents (fontaneria doble). Si deixes un accessori en blanc, s'omple amb el patró del catàleg. En taronja, codis que no són a la tarifa carregada.</p>
        <table class="edita regles"><thead><tr>${cols.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>
        ${Object.entries(R.canonades).map(([codi, c]) => { const f = filaCanonada(codi, c); f.kg_m ??= ROTLLOS.kg_m[codi] ?? null; return `<tr>${cols.map(([k, , cls]) =>
            `<td>${inp(`data-can="${esc(codi)}" data-k="${k}"`, f[k], `${cls} ${['hc', 'hcx', 'hlc', 'dec', 'sec', 'fp'].includes(k) ? f[k].split('; ').map(aTarifa).find(Boolean) ?? '' : k === 'codi' ? aTarifa(codi) : ''}`)}</td>`).join('')}
            <td>${ed ? `<button class="x" data-acc="regla-treu-canonada" data-codi="${esc(codi)}">×</button>` : ''}</td></tr>`; }).join('')}
        </tbody></table></section>
      <div class="dues">
        <section><header><h2>Peces extra per tipus de punt</h2>${ed ? '<button data-acc="regla-afegeix-extra">Afegeix</button>' : ''}</header>
          <table class="edita"><thead><tr><th>Tipus de punt</th><th>Codi</th><th>Qt.</th><th>Per</th><th></th></tr></thead><tbody>
          ${(R.extres ?? []).map((x, i) => `<tr>
            <td><select data-ext="${i}" data-k="tipus" ${dis}>${Object.entries(TIPUS_PUNT).map(([k, v]) => `<option value="${k}" ${k === x.tipus ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
            <td>${inp(`data-ext="${i}" data-k="codi"`, x.codi, `mig ${aTarifa(x.codi)}`)}</td><td>${inp(`data-ext="${i}" data-k="qt"`, x.qt, 'n molt-curt')}</td>
            <td><select data-ext="${i}" data-k="per" ${dis}>${[['punt', 'punt'], ['connexio', 'connexió'], ['tub', 'tub']].map(([k, v]) => `<option value="${k}" ${k === x.per ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
            <td>${ed ? `<button class="x" data-acc="regla-treu-extra" data-i="${i}">×</button>` : ''}</td></tr>`).join('')}
          </tbody></table>
          ${(R.extres ?? []).length ? '' : '<p class="buit">Cap peça extra. Exemple: una cinta o una brida a cada entrada a edifici.</p>'}
          <h3>Reductors que existeixen</h3>
          <textarea data-reductors rows="3" ${dis} style="width:100%">${esc(R.reductors.join(', '))}</textarea>
          <p class="nota">Si el reductor directe no hi és, l'eina n'encadena dos dels d'aquesta llista.</p>
          <h3>Valors per defecte de les ofertes noves</h3>
          <div class="parametres">
            <label>Tap a l'entrada<select data-def="tap_entrada" ${dis}><option value="proteccio" ${D.tap_entrada !== 'retractil' ? 'selected' : ''}>Protecció</option><option value="retractil" ${D.tap_entrada === 'retractil' ? 'selected' : ''}>Retràctil</option></select></label>
            <label>Vàlvules a les branques<select data-def="valvules_branca" ${dis}><option value="1" ${D.valvules_branca ? 'selected' : ''}>Sí</option><option value="" ${D.valvules_branca ? '' : 'selected'}>No</option></select></label>
            ${def('sobrant_m', 'Sobrant (m)')}${def('tram_curt_m', 'Tram curt fins a (m)')}${def('tram_curt_long_m', 'Tram curt: metres')}${def('max_rotllo_m', 'Rotllo màx. (m)')}
            ${def('coef_pvp', 'Coef. PVP')}${def('dto1_canonada', 'Dto. canonada (%)')}${def('dto1_accessoris', 'Dto. accessoris (%)')}${def('dto2', 'Dto. 2 (%)')}
            ${def('marge_minim', 'Marge mínim (%)', v => Math.round(v * 1000) / 10)}
          </div>
        </section>
        <section><header><h2>Kits d'aïllament</h2></header>
          <table class="edita"><thead><tr><th>Kit</th><th>Jaqueta</th><th>Codi</th></tr></thead><tbody>
          ${kitsI.map(([j, k]) => `<tr><td>Unió recta (I)</td><td class="n">${j}</td><td>${inp(`data-kiti="${j}"`, k, `mig ${aTarifa(k)}`)}</td></tr>`).join('')}
          ${['T', 'H', 'L'].flatMap(t => R.kits[t].map((k, i) => `<tr><td>${{ T: 'Derivació T', H: 'Derivació H', L: 'Colze L' }[t]}</td>
             <td>fins a ${inp(`data-kitx="${t}" data-i="${i}" data-k="max_jaqueta"`, k.max_jaqueta, 'n molt-curt')}</td><td>${inp(`data-kitx="${t}" data-i="${i}" data-k="codi"`, k.codi, `mig ${aTarifa(k.codi)}`)}</td></tr>`)).join('')}
          <tr><td>Cambra</td><td></td><td>${inp('data-cambra', R.kits.cambra.codi, `mig ${aTarifa(R.kits.cambra.codi)}`)}</td></tr>
          ${man.map(([j, k]) => `<tr><td>Maniguet de cambra</td><td class="n">${j}</td><td>${inp(`data-mani="${j}"`, k, `mig ${aTarifa(k)}`)}</td></tr>`).join('')}
          </tbody></table>
          <h3>Pesos d'accessoris (kg)</h3>
          <table class="edita"><thead><tr><th>Codi</th><th>kg</th><th></th></tr></thead><tbody>
          ${Object.entries(R.pesos).map(([k, v]) => `<tr><td>${inp(`data-pes="${esc(k)}" data-k="codi"`, k, 'mig')}</td><td>${inp(`data-pes="${esc(k)}" data-k="kg"`, v, 'n molt-curt')}</td>
            <td>${ed ? `<button class="x" data-acc="regla-treu-pes" data-codi="${esc(k)}">×</button>` : ''}</td></tr>`).join('')}
          </tbody></table>${ed ? '<button data-acc="regla-afegeix-pes">Afegeix pes</button>' : ''}
        </section>
      </div>`;
  },

  capcalera() {
    const h = S.oferta.capcalera;
    const camp = (k, et, tipus = 'text') => `<label>${et}<input type="${tipus}" data-cap="${k}" value="${esc(h[k])}"></label>`;
    return `<section class="formulari">
      ${camp('obra', 'Obra')}${camp('projecte', 'Projecte')}${camp('client', 'Client')}${camp('contacte', 'Contacte')}
      ${camp('pressupost', 'Núm. pressupost A3')}${camp('data', 'Data', 'date')}
      <label class="ample">Observacions de l'oferta (una per línia)<textarea data-cap="observacions" rows="9">${esc(h.observacions.join('\n'))}</textarea></label>
    </section>`;
  },

  xarxa() {
    const { punts, trams } = S.oferta.xarxa, P = S.oferta.params;
    const opPunts = sel => punts.map(p => `<option ${p.id === sel ? 'selected' : ''}>${esc(p.id)}</option>`).join('');
    const connexions = id => trams.filter(t => t.de === id || t.a === id).length;
    return `${llistaAvisos(S.calc.errors, 'errors')}
    <div class="dues xarxa">
      <section>
        <header><h2>Punts</h2><button data-acc="afegeix-punt">Afegeix punt</button></header>
        <table class="edita"><thead><tr><th>Id</th><th>Tipus</th><th>Nom</th><th title="Vàlvules de bola a les branques">Vàlv.</th><th>Opcions</th><th>Conn.</th><th></th></tr></thead><tbody>
        ${punts.map((p, i) => `<tr>
          <td><input data-punt="${i}" data-k="id" value="${esc(p.id)}" class="curt"></td>
          <td><select data-punt="${i}" data-k="tipus">${Object.entries(TIPUS_PUNT).map(([k, v]) => `<option value="${k}" ${k === p.tipus ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
          <td><input data-punt="${i}" data-k="nom" value="${esc(p.nom)}"></td>
          <td>${['arqueta', 'cambra', 'kitT', 'kitH'].includes(p.tipus) ? `<input type="checkbox" data-punt="${i}" data-k="valvules" ${(p.valvules ?? (['arqueta', 'cambra'].includes(p.tipus) && P.valvules_branca)) ? 'checked' : ''}>` : ''}</td>
          <td class="opcions">${opcionsPunt(p, i)}</td>
          <td class="n">${connexions(p.id)}</td>
          <td><button class="x" data-acc="treu-punt" data-i="${i}" title="Treu el punt">×</button></td></tr>`).join('')}
        </tbody></table>
        ${punts.length ? '' : '<p class="buit">Afegeix els punts de la xarxa: arquetes, entrades a edifici, kits… o enganxa els trams i es crearan sols.</p>'}
      </section>
      <section>
        <header><h2>Trams</h2><button data-acc="afegeix-tram">Afegeix tram</button><button data-acc="enganxa">Enganxa des d'Excel</button></header>
        <table class="edita"><thead><tr><th>Des de</th><th>Fins a</th><th>Canonada</th><th>Dist. (m)</th><th title="Tubs: 2 = anada i tornada en canonada individual">Tubs</th><th title="Metres a demanar, si vols fixar-los a mà">M fixats</th><th>M calc.</th><th></th></tr></thead><tbody>
        ${trams.map((t, i) => { const c = canonada(S.regles, t.codi); return `<tr class="${c ? '' : 'malament'}">
          <td><select data-tram="${i}" data-k="de"><option></option>${opPunts(t.de)}</select></td>
          <td><select data-tram="${i}" data-k="a"><option></option>${opPunts(t.a)}</select></td>
          <td><input data-tram="${i}" data-k="codi" value="${esc(t.codi)}" list="canonades" class="mig"></td>
          <td><input data-tram="${i}" data-k="dist" value="${esc(t.dist)}" class="n curt"></td>
          <td><input data-tram="${i}" data-k="tubs" value="${esc(t.tubs ?? '')}" placeholder="${c?.tubs ?? ''}" class="n molt-curt"></td>
          <td><input data-tram="${i}" data-k="m" value="${esc(t.m ?? '')}" class="n curt"></td>
          <td class="n">${c || t.m ? eur(metresTram(t, c, P), 1) : ''}</td>
          <td><button class="x" data-acc="treu-tram" data-i="${i}" title="Treu el tram">×</button></td></tr>`; }).join('')}
        </tbody></table>
        <p class="nota">Sobrant: distància + ${eur(P.sobrant_m, 1)} m per tub; trams de ${eur(P.tram_curt_m, 1)} m o menys, ${eur(P.tram_curt_long_m, 1)} m. Les canonades individuals compten anada i tornada.</p>
      </section>
    </div>
    <datalist id="canonades">${Object.keys(S.regles.canonades).map(k => `<option>${k}</option>`).join('')}</datalist>`;
  },

  material() {
    const c = S.calc;
    const fila = l => {
      const a = S.idx.get(String(l.codi).toUpperCase());
      return `<tr class="${l.esborrada ? 'esborrada' : ''} ${l.manual ? 'manual' : ''}">
        <td>${l.afegida ? `<input data-afeg="${esc(l.id)}" data-k="codi" value="${esc(l.codi)}" class="mig">` : esc(l.codi)}</td>
        <td>${esc(a?.pf ?? '')}</td>
        <td>${esc(l.desc || a?.desc || '')}${l.avis ? ` <b class="avis">${esc(l.avis)}</b>` : ''}${!a ? ' <b class="avis">no és a la tarifa</b>' : ''}</td>
        <td><input class="n curt" data-lin="${esc(l.clau)}"  data-k="qt" value="${esc(String(Math.round(l.qt * 100) / 100).replace('.', ','))}" ${l.esborrada ? 'disabled' : ''}></td>
        <td>${esc(l.um)}</td>
        <td class="regla">${esc(l.manual && !l.afegida ? 'Modificada a mà' : l.regla)}</td>
        <td>${l.esborrada ? `<button data-acc="recupera" data-clau="${esc(l.clau)}">Recupera</button>` : `<button class="x" data-acc="esborra" data-clau="${esc(l.clau)}" title="Treu la línia">×</button>`}</td></tr>`;
    };
    return `${llistaAvisos(c.avisos)}
      <table class="material"><thead><tr><th>Codi</th><th>Codi A3</th><th>Descripció</th><th>Qt.</th><th>UM</th><th>Origen</th><th></th></tr></thead>
      ${c.mat.grups.filter(g => g.linies.length || g.revisar).map(g => `<tbody>
        <tr class="grup"><th colspan="6">${esc(g.titol)}${g.revisar ? ` <b class="avis">Revisar: ${esc(g.revisar)}</b>` : ''}</th>
          <th><button data-acc="afegeix-linia" data-grup="${esc(g.punt ?? '_tub')}">Afegeix</button></th></tr>
        ${g.linies.map(fila).join('')}</tbody>`).join('')}
      </table>
      ${c.mat.grups.length > 1 ? '' : '<p class="buit">Quan entris la xarxa, aquí sortiran la canonada i els accessoris de cada punt.</p>'}`;
  },

  volums() {
    const v = S.calc.volums, o = S.oferta, tr = o.transport;
    return `${llistaAvisos(v.avisos)}
    <div class="dues">
      <section>
        <header><h2>Rotllos</h2><label class="inline">Llargada màxima <input class="n curt" data-param="max_rotllo_m" value="${o.params.max_rotllo_m}"> m</label>
          <button data-acc="proposa-rotllos">${o.rotllos ? 'Torna a proposar' : 'Edita els rotllos'}</button></header>
        <table class="edita"><thead><tr><th>Canonada</th><th>Metres</th><th>Trams</th><th>Talls a obra</th><th>Amplada camió</th><th>Alçada</th><th>Pes</th>${o.rotllos ? '<th></th>' : ''}</tr></thead><tbody>
        ${v.rotllos.map((r, i) => `<tr>
          <td>${o.rotllos ? `<input data-rot="${i}" data-k="codi" value="${esc(r.codi)}" list="canonades" class="mig">` : esc(r.codi)}</td>
          <td>${o.rotllos ? `<input class="n curt" data-rot="${i}" data-k="m" value="${esc(r.m)}">` : `<span class="n">${eur(r.m, 1)}</span>`}</td>
          <td class="regla">${esc((r.trams || []).map(id => { const t = o.xarxa.trams.find(t => t.id === id); return t ? `Tram ${numTram(o.xarxa, t)} (${t.de}–${t.a})` : id; }).join(', '))}${r.avis ? ` <b class="avis">${esc(r.avis)}</b>` : ''}</td>
          <td class="n">${r.talls ?? ''}</td><td class="n">${r.amplada} mm</td><td class="n">${r.alcada} mm</td><td class="n">${eur(r.kg, 0)} kg</td>
          ${o.rotllos ? `<td><button class="x" data-acc="treu-rotllo" data-i="${i}">×</button></td>` : ''}</tr>`).join('')}
        </tbody>
        <tfoot><tr><th colspan="4">Total (${v.rotllos.length} rotllos)</th><th class="n">${v.amplada} mm</th><th class="n">${v.alcada} mm</th><th class="n">${eur(v.kgCanonada, 0)} kg</th></tr></tfoot></table>
        ${o.rotllos ? '<button data-acc="afegeix-rotllo">Afegeix rotllo</button>' : '<p class="nota">Proposta automàtica: s\'omplen els rotllos amb els trams més llargs primer. Per canviar-la, prem «Edita els rotllos».</p>'}
      </section>
      <section>
        <header><h2>Sol·licitud de transport</h2></header>
        <div class="formulari">
          <label>Recollida<input data-tr="recollida" value="${esc(tr.recollida)}"></label>
          <label>Entrega<input data-tr="entrega" value="${esc(tr.entrega)}" placeholder="Població, país"></label>
        </div>
        <pre id="sollicitud">${esc(textTransport())}</pre>
        <button data-acc="copia-transport">Copia el text</button>
        <h3>Preus rebuts</h3>
        <table class="edita"><thead><tr><th>Transportista</th><th>Preu (€)</th><th>A l'oferta</th><th></th></tr></thead><tbody>
          ${tr.ofertes.map((x, i) => `<tr><td><input data-trof="${i}" data-k="nom" value="${esc(x.nom)}"></td>
            <td><input class="n curt" data-trof="${i}" data-k="preu" value="${esc(x.preu ?? '')}"></td>
            <td><input type="radio" name="triat" data-acc="tria-transport" data-i="${i}" ${tr.triat === i ? 'checked' : ''}></td>
            <td><button class="x" data-acc="treu-transportista" data-i="${i}">×</button></td></tr>`).join('')}
        </tbody></table>
        <button data-acc="afegeix-transportista">Afegeix transportista</button>
        <p class="nota">El preu triat es reparteix entre les línies segons el pes de cada una en la venda.</p>
      </section>
    </div>`;
  },

  costos() {
    const P = S.oferta.params, c = S.calc.costos;
    let ls = c.linies.filter(l => !S.filtre || `${l.codi} ${l.desc} ${l.grup}`.toLowerCase().includes(S.filtre.toLowerCase()));
    if (S.ordre) { const [k, dir] = S.ordre; ls = [...ls].sort((a, b) => (typeof a[k] === 'string' ? a[k].localeCompare(b[k]) : a[k] - b[k]) * dir); }
    const col = (k, t) => `<th data-ordre="${k}" class="ordenable">${t}${S.ordre?.[0] === k ? (S.ordre[1] > 0 ? ' ▲' : ' ▼') : ''}</th>`;
    const ed = (l, k, v, d = 2) => `<input class="n curt ${l[`${k}Editat`] ? 'editat' : ''}" data-lin="${esc(l.clau)}" data-k="${k}" value="${v == null ? '' : String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',')}">`;
    return `<div class="parametres">
        <label>Coeficient PVP <input class="n curt" data-param="coef_pvp" value="${P.coef_pvp}"></label>
        <label>Dto. 1 canonada (%) <input class="n curt" data-param="dto1_canonada" value="${P.dto1_canonada ?? P.dto1}"></label>
        <label>Dto. 1 accessoris (%) <input class="n curt" data-param="dto1_accessoris" value="${P.dto1_accessoris ?? P.dto1}"></label>
        <label>Dto. 2 (%) <input class="n curt" data-param="dto2" value="${P.dto2}"></label>
        <label>Marge mínim (%) <input class="n curt" data-param="marge_minim" value="${Math.round(P.marge_minim * 1000) / 10}"></label>
        <label class="cerca">Filtra <input id="filtre" value="${esc(S.filtre)}" placeholder="codi, descripció o punt"></label>
        <button data-acc="excel-intern">Exporta a Excel</button>
      </div>
      <table class="costos"><thead><tr>${col('grup', 'Punt')}${col('codi', 'Codi')}${col('desc', 'Descripció')}${col('qt', 'Qt.')}<th>UM</th>
        ${col('pc', 'Preu compra')}${col('pvp', 'PVP')}<th>Dto. 1</th><th>Dto. 2</th>${col('venda', 'Venda u.')}${col('vendaTotal', 'Venda')}
        ${col('transport', 'Transport')}${col('costTotal', 'Cost')}${col('marge', 'Marge')}</tr></thead><tbody>
        ${ls.map(l => `<tr class="${l.margeBaix ? 'baix' : ''} ${l.senseTarifa ? 'sense' : ''}">
          <td class="regla">${esc(l.grupObj?.nom ?? l.grup)}</td><td>${esc(l.codi)}</td><td>${esc(l.desc)}</td><td class="n">${eur(l.qt, l.um === 'ML' ? 1 : 0)}</td><td>${esc(l.um)}</td>
          <td>${ed(l, 'pc', l.pc)}</td><td>${ed(l, 'pvp', l.pvp)}</td><td>${ed(l, 'dto1', l.dto1, 1)}</td><td>${ed(l, 'dto2', l.dto2, 1)}</td>
          <td class="n">${eur(l.venda)}</td><td class="n">${eur(l.vendaTotal)}</td><td class="n">${eur(l.transport)}</td><td class="n">${eur(l.costTotal)}</td>
          <td class="n marge">${pct(l.marge)}</td></tr>`).join('')}
      </tbody></table>
      <p class="nota">Els camps de preu i descompte buits fan servir la tarifa i els paràmetres de l'oferta. Escriu-hi un valor per fixar-lo en aquesta línia.</p>`;
  }
};

// ---------- esquema (A) ----------
function esquemaSVG(material = S.oferta.esquema?.material ?? true, titol = '', llegenda = true) {
  const o = S.oferta;
  return svgEsquema(distribueix(o.xarxa, S.regles), S.calc.mat, o.xarxa, S.regles, { material, titol, llegenda });
}

// ---------- plànol del client (B) ----------
const ESCALA_RENDER = 3200; // amplada en píxels de la imatge del plànol
async function renderPlanol() {
  const pl = S.oferta.planol;
  if (!pl?.pdf || S.planImg?.pdf === pl.pdf) return;
  if (!window.pdfjsLib) throw new Error('No s\'ha pogut carregar el lector de PDF (pdf.js). Comprova la connexió.');
  const bytes = Uint8Array.from(atob(pl.pdf), c => c.charCodeAt(0));
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pag = await doc.getPage(pl.pagina || 1);
  const v0 = pag.getViewport({ scale: 1 }), vp = pag.getViewport({ scale: ESCALA_RENDER / v0.width });
  const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  await pag.render({ canvasContext: ctx, viewport: vp }).promise;
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  if (S.planImg?.url) URL.revokeObjectURL(S.planImg.url);
  S.planImg = { pdf: pl.pdf, url: URL.createObjectURL(blob), w: cv.width, h: cv.height, dataUrl: null, blob };
  S.planZoom ??= null;
}

function prepPlanol() {
  const pl = S.oferta.planol;
  if (pl?.pdf && S.planImg?.pdf !== pl.pdf) {
    renderPlanol().then(() => { if (S.tab === 'planol') render(); }).catch(err => avisa(err.message));
    return;
  }
  if (!S.planImg) return;
  const capa = $('#planol-capa'), img = $('#planol-img');
  if (!S.planZoom) S.planZoom = (capa.clientWidth - 4) / S.planImg.w;
  const w = S.planImg.w * S.planZoom;
  img.style.width = $('#planol-svg').style.width = `${w}px`;
  if (S.planScroll) { capa.scrollLeft = S.planScroll[0]; capa.scrollTop = S.planScroll[1]; }
  pintaPlanol();
}

// Dibuix de la xarxa sobre el plànol (coordenades de la imatge)
function svgPlanol(pl, w) {
  const o = S.oferta, u = w / 1600; // unitat: proporcional a l'amplada del plànol
  const out = [], estils = estilCanonades(o.xarxa, S.regles);
  for (const t of o.xarxa.trams) {
    const r = recorregut(pl, t); if (!r) continue;
    const est = estils.get(String(t.codi).toUpperCase());
    out.push(tracTram(`M${r.map(p => p.join(' ')).join('L')}`, est, 4.2 * u, 'stroke-linecap="round"'));
    (pl.rutes[t.id] ?? []).forEach((v, i) => out.push(`<circle data-v="${esc(t.id)}:${i}" cx="${v[0]}" cy="${v[1]}" r="${4 * u}" fill="#fff" stroke="${est?.color ?? '#444'}" stroke-width="${1.5 * u}" class="arrossega"/>`));
    const e = llocEtiqueta(r), mides = longitudPlanol(pl, t);
    const txt = `Tram ${numTram(o.xarxa, t)} – ${eur(t.dist ?? mides ?? 0, 0)} m`;
    out.push(`<text x="${e.x}" y="${e.y - 6 * u}" transform="rotate(${e.ang} ${e.x} ${e.y})" text-anchor="middle" font-size="${8.5 * u}" font-weight="700" fill="#1d2320" class="halo">${esc(txt)}</text>`);
  }
  for (const p of o.xarxa.punts) {
    const xy = pl.punts[p.id]; if (!xy) continue;
    const [x, y] = xy;
    if (pl.mostraMaterial) {
      const ls = liniesMaterial(S.calc.mat, p.id);
      if (ls.length) {
        const [dx, dy] = pl.etiquetes[p.id] ?? [22 * u, 14 * u], bx = x + dx, by = y + dy, lh = 8.4 * u, bw = 112 * u, bh = (ls.length + 1) * lh + 6 * u;
        out.push(`<line x1="${x}" y1="${y}" x2="${bx}" y2="${by}" stroke="#5e6862" stroke-width="${.8 * u}"/>`);
        out.push(`<g data-e="${esc(p.id)}" class="arrossega"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="#fff" fill-opacity=".93" stroke="#5e6862" stroke-width="${.8 * u}"/>
          <text x="${bx + 4 * u}" y="${by + lh}" font-size="${7 * u}" font-weight="700">${esc(p.id)} · ${esc(TIPUS_PUNT[p.tipus])}</text>
          ${ls.map((l, i) => `<text x="${bx + 4 * u}" y="${by + lh * (i + 2)}" font-size="${7 * u}">${esc(l)}</text>`).join('')}</g>`);
      }
    }
    (p.previsions ?? []).filter(v => v?.rosca).forEach((v, j) => out.push(`<path d="M${x} ${y}l${10 * u * (j + 1)} ${-24 * u}" stroke="#1d2320" stroke-width="${1.6 * u}" stroke-dasharray="${4 * u} ${3 * u}"/>
      <text x="${x + 10 * u * (j + 1) + 2 * u}" y="${y - 26 * u}" font-size="${7 * u}" class="halo">Previsió ${esc(ROSCA_TXT[v.rosca] ?? v.rosca)}</text>`));
    out.push(`<g data-p="${esc(p.id)}" class="arrossega">${simbol(p.tipus, x, y, 6 * u).replaceAll('stroke-width="1.6"', `stroke-width="${1.6 * u}"`)}</g>`);
    out.push(`<text x="${x - 8 * u}" y="${y - 8 * u}" text-anchor="end" font-size="${10 * u}" font-weight="700" class="halo">${esc(p.id)}</text>`);
  }
  const m = S.planMode;
  if (m?.tipus === 'escala' && m.p) out.push(`<circle cx="${m.p[0]}" cy="${m.p[1]}" r="${5 * u}" fill="#b4540f"/>`);
  return out.join('');
}
function pintaPlanol() { const svg = $('#planol-svg'); if (svg) svg.innerHTML = svgPlanol(S.oferta.planol, S.planImg.w); }

function puntPlanol(e) {
  const r = $('#planol-svg').getBoundingClientRect();
  return [Math.round((e.clientX - r.left) / r.width * S.planImg.w), Math.round((e.clientY - r.top) / r.height * S.planImg.h)];
}

function iniciaArrossega(e) {
  const g = e.target.closest('[data-p],[data-e],[data-v]'); if (!g || !$('#planol-svg')?.contains(g)) return false;
  const pl = S.oferta.planol, ini = puntPlanol(e);
  const d = g.dataset;
  let orig;
  if (d.p) orig = [...pl.punts[d.p]];
  else if (d.e) orig = [...(pl.etiquetes[d.e] ?? [22 * S.planImg.w / 1600, 14 * S.planImg.w / 1600])];
  else { const [t, i] = d.v.split(':'); orig = [...pl.rutes[t][+i]]; }
  let mogut = false;
  const mou = ev => {
    const q = puntPlanol(ev), nou = [orig[0] + q[0] - ini[0], orig[1] + q[1] - ini[1]];
    if (Math.abs(q[0] - ini[0]) + Math.abs(q[1] - ini[1]) > 2) mogut = true;
    if (d.p) pl.punts[d.p] = nou; else if (d.e) pl.etiquetes[d.e] = nou; else { const [t, i] = d.v.split(':'); pl.rutes[t][+i] = nou; }
    pintaPlanol();
  };
  const deixa = () => { window.removeEventListener('pointermove', mou); window.removeEventListener('pointerup', deixa);
    if (mogut) { S.brut = true; S.arrossegat = true; calcula(); render(); } };
  window.addEventListener('pointermove', mou); window.addEventListener('pointerup', deixa);
  e.preventDefault();
  return true;
}

function clicPlanol(e) {
  if (S.arrossegat) { S.arrossegat = false; return; }
  const m = S.planMode, pl = S.oferta.planol; if (!m) return;
  const xy = puntPlanol(e);
  if (m.tipus === 'colloca') {
    canvi(() => { pl.punts[m.id] = xy; });
    const seg = m.seguit && S.oferta.xarxa.punts.find(p => !pl.punts[p.id]);
    S.planMode = seg ? { tipus: 'colloca', id: seg.id, seguit: true } : null; render();
  } else if (m.tipus === 'traca') {
    canvi(() => { (pl.rutes[m.tram] ??= []).push(xy); });
  } else if (m.tipus === 'escala') {
    if (!m.p) { m.p = xy; pintaPlanol(); render(); return; }
    const v = prompt('Distància real entre els dos punts (m):');
    try { const esc2 = escalaDe(m.p, xy, num(v)); canvi(() => { pl.escala = esc2; }); S.planMode = null; render(); avisa('Escala fixada'); }
    catch (err) { avisa(err.message); S.planMode = null; render(); }
  }
}

async function carregaPlanol(f) {
  try {
    const buf = new Uint8Array(await f.arrayBuffer());
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const pl = S.oferta.planol ??= planolBuit();
    const nou = !pl.pdf;
    canvi(() => { pl.pdf = btoa(bin); pl.nom = f.name; if (!nou) { pl.escala = null; } });
    S.planZoom = null; S.planMode = null;
    avisa(nou ? 'Plànol carregat. Fixa l\'escala i col·loca els punts.' : 'Plànol canviat. Revisa l\'escala i les posicions.');
  } catch (err) { avisa(`No s'ha pogut carregar el plànol: ${err.message}`); }
}

// Plànol amb la xarxa en un sol SVG (per imprimir o exportar)
function planolComplet() {
  if (!S.planImg || !S.oferta.planol?.pdf) return '';
  const { w, h, url } = S.planImg;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="Barlow, Arial, sans-serif"><image href="${url}" width="${w}" height="${h}"/>${svgPlanol(S.oferta.planol, w)}</svg>`;
}

function textTransport() {
  const v = S.calc.volums, tr = S.oferta.transport;
  const perCodi = {};
  for (const r of v.rotllos) (perCodi[r.codi] ??= []).push(`${eur(r.m, 0)} m`);
  return [`Sol·licitud de preu de transport — ${S.oferta.capcalera.obra || 'obra'}`, '',
    `Recollida: ${tr.recollida}`, `Entrega: ${tr.entrega || '(per indicar)'}`, '',
    `Mercaderia: canonada preaïllada Terrendis en rotllos + accessoris`,
    `Nombre de rotllos: ${v.rotllos.length}`,
    ...Object.entries(perCodi).map(([k, ms]) => `  ${k}: ${ms.join(', ')}`),
    `Espai al camió (amplada dels rotllos en fila): ${eur(v.amplada / 1000, 2)} m`,
    `Alçada màxima de rotllo: ${eur(v.alcada / 1000, 2)} m`,
    `Pes aproximat: ${eur(v.kg, 0)} kg`].join('\n');
}

// ---------- regles: edició ----------
function canviRegla(d, val) {
  const R = S.regles;
  const fet = fn => { fn(); S.reglesBrut = true; calcula(); render(); return true; };
  if (d.can) return fet(() => {
    const f = { ...filaCanonada(d.can, R.canonades[d.can]), [d.k]: val };
    if (['hc', 'hcx', 'hlc', 'fp'].includes(d.k) || d.k === 'd' || d.k === 'tipus') {
      // si canvia el Ø o el tipus, els accessoris per portador es tornen a calcular amb el patró
      if (d.k === 'd' || d.k === 'tipus') for (const k of ['hc', 'hcx', 'hlc', 'fp']) f[k] = '';
    }
    const c = canonadaDeFila(f, R);
    if (d.k === 'codi') {
      const nou = val.trim().toUpperCase();
      if (!nou || (nou !== d.can && R.canonades[nou])) { avisa(`El codi «${nou}» ja existeix o és buit`); return; }
      R.canonades = Object.fromEntries(Object.entries(R.canonades).map(([k, v]) => k === d.can ? [nou, c] : [k, v]));
    } else R.canonades[d.can] = c;
  });
  if (d.ext) return fet(() => { R.extres[+d.ext][d.k] = d.k === 'qt' ? num(val) : d.k === 'codi' ? val.trim().toUpperCase() : val; });
  if ('reductors' in d) return fet(() => { R.reductors = val.split(/[,\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean); });
  if (d.def) return fet(() => {
    R.defectes[d.def] = d.def === 'tap_entrada' ? val : d.def === 'valvules_branca' ? !!val : d.def === 'marge_minim' ? (num(val) ?? 0) / 100 : num(val) ?? 0;
  });
  if (d.kiti) return fet(() => { R.kits.I[d.kiti] = val.trim().toUpperCase(); });
  if (d.kitx) return fet(() => { R.kits[d.kitx][+d.i][d.k] = d.k === 'codi' ? val.trim().toUpperCase() : num(val); R.kits[d.kitx].sort((a, b) => a.max_jaqueta - b.max_jaqueta); });
  if ('cambra' in d) return fet(() => { R.kits.cambra.codi = val.trim().toUpperCase(); });
  if (d.mani) return fet(() => { R.kits.cambra.maniguets[d.mani] = val.trim().toUpperCase(); });
  if ('pes' in d) return fet(() => {
    if (d.k === 'kg') R.pesos[d.pes] = num(val) ?? 0;
    else { const v = R.pesos[d.pes]; delete R.pesos[d.pes]; if (val.trim()) R.pesos[val.trim().toUpperCase()] = v; }
  });
  return false;
}

// ---------- regles: fitxer compartit ----------
// El fitxer de regles és a la xarxa (p. ex. Y:\...\lkn-control-de-costos-regles.json). El navegador en recorda l'accés (IndexedDB).
const idb = (mode, fn) => new Promise((ok, ko) => {
  const r = indexedDB.open('lkn-control-de-costos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onerror = () => ko(r.error);
  r.onsuccess = () => {
    try { const tx = r.result.transaction('kv', mode); const q = fn(tx.objectStore('kv')); tx.oncomplete = () => ok(q?.result); tx.onerror = () => ko(tx.error); }
    catch (err) { ko(err); }
  };
});
const idbGet = k => idb('readonly', st => st.get(k)).catch(() => null);
const idbSet = (k, v) => idb('readwrite', st => st.put(v, k)).catch(() => null);

function sonRegles(r) { return r && r.canonades && r.kits && r.rosques && r.defectes; }

async function llegeixReglesDe(h) {
  const r = JSON.parse(await (await h.getFile()).text());
  if (!sonRegles(r)) throw new Error(`«${h.name}» no és un fitxer de regles de Control de costos`);
  return r;
}

async function aplicaReglesCompartides(h, r) {
  S.regles = r; S.reglesFont = { tipus: 'compartides', nom: h.name, handle: h }; S.reglesBase = r.versio; S.reglesBrut = false; S.reglesEdita = false;
  calcula(); render();
  await idbSet('regles-handle', h); // si el navegador no ho pot recordar, caldrà tornar a connectar el fitxer el pròxim dia
}

async function reconnectaRegles() {
  const h = await idbGet('regles-handle');
  if (!h?.queryPermission) return;
  try {
    if (await h.queryPermission({ mode: 'read' }) === 'granted') await aplicaReglesCompartides(h, await llegeixReglesDe(h));
    else { S.reglesFont = { tipus: 'pendent', handle: h }; render(); }
  } catch (err) { avisa(`No s'han pogut carregar les regles compartides: ${err.message}`); }
}

const tipusJson = [{ description: 'Regles de Control de costos', accept: { 'application/json': ['.json'] } }];
const ACCIONS_REGLES = {
  'regles-permis': async () => {
    const h = S.reglesFont.handle;
    try { if (await h.requestPermission({ mode: 'read' }) === 'granted') await aplicaReglesCompartides(h, await llegeixReglesDe(h)); }
    catch (err) { avisa(`No s'han pogut carregar les regles: ${err.message}`); }
  },
  'regles-connecta': async () => {
    if (!window.showOpenFilePicker) return avisa('Aquest navegador no pot connectar fitxers compartits. Fes servir Chrome o Edge, o «Importa».');
    if (S.reglesBrut && !confirm('Hi ha canvis de regles sense desar. Vols descartar-los?')) return;
    try { const [h] = await showOpenFilePicker({ types: tipusJson }); await aplicaReglesCompartides(h, await llegeixReglesDe(h)); avisa('Regles compartides connectades'); }
    catch (err) { if (err.name !== 'AbortError') avisa(err.message); }
  },
  'regles-crea': async () => {
    if (!window.showSaveFilePicker) return avisa('Aquest navegador no pot crear fitxers compartits. Fes servir Chrome o Edge, o «Exporta».');
    const v = validaRegles(S.regles, ROTLLOS);
    if (v.errors.length) return avisa('Corregeix els errors de les regles abans de crear el fitxer');
    try {
      const h = await showSaveFilePicker({ suggestedName: 'lkn-control-de-costos-regles.json', types: tipusJson });
      const r = { ...S.regles, data: new Date().toISOString() };
      const w = await h.createWritable(); await w.write(JSON.stringify(r, null, 1)); await w.close();
      await aplicaReglesCompartides(h, r); avisa('Fitxer de regles creat. Als altres PCs, prem «Connecta el fitxer compartit» i tria aquest fitxer.');
    } catch (err) { if (err.name !== 'AbortError') avisa(err.message); }
  },
  'regles-edita': () => { S.reglesEdita = true; S.reglesCopia = structuredClone(S.regles); render(); },
  'regles-descarta': () => { S.regles = S.reglesCopia ?? S.regles; S.reglesEdita = false; S.reglesBrut = false; calcula(); render(); },
  'regles-desa': async () => {
    const v = validaRegles(S.regles, ROTLLOS);
    if (v.errors.length) return avisa('Corregeix els errors de les regles abans de desar-les');
    const rf = S.reglesFont;
    if (rf.tipus !== 'compartides') {
      S.regles.data = new Date().toISOString(); S.reglesEdita = false; S.reglesBrut = false; render();
      return avisa('Canvis aplicats només en aquest navegador. Per compartir-los, prem «Crea el fitxer compartit».');
    }
    try {
      if (await rf.handle.requestPermission({ mode: 'readwrite' }) !== 'granted') return avisa('Sense permís per escriure al fitxer de regles');
      const actual = await llegeixReglesDe(rf.handle);
      if ((actual.versio ?? 0) > (S.reglesBase ?? 0))
        return avisa(`Algú ha desat les regles mentrestant (versió ${actual.versio}). Exporta els teus canvis, torna a connectar el fitxer i aplica'ls de nou.`);
      const r = { ...S.regles, versio: (actual.versio ?? 0) + 1, data: new Date().toISOString() };
      const w = await rf.handle.createWritable(); await w.write(JSON.stringify(r, null, 1)); await w.close();
      S.regles = r; S.reglesBase = r.versio; S.reglesEdita = false; S.reglesBrut = false; calcula(); render(); avisa(`Regles desades (versió ${r.versio})`);
    } catch (err) { avisa(`No s'han pogut desar les regles: ${err.message}`); }
  },
  'regles-exporta': () => baixa(new Blob([JSON.stringify(S.regles, null, 1)], { type: 'application/json' }), `${aaaammdd()} lkn-control-de-costos-regles.json`),
  'regles-importa': () => $('#in-regles').click(),
  'regla-afegeix-canonada': () => { S.regles.canonades = { NOVA: canonadaDeFila({ tipus: 'HD', jaqueta: 140, d: '40' }, S.regles), ...S.regles.canonades }; S.reglesBrut = true; calcula(); render(); },
  'regla-treu-canonada': d => { delete S.regles.canonades[d.codi]; S.reglesBrut = true; calcula(); render(); },
  'regla-afegeix-extra': () => { (S.regles.extres ??= []).push({ tipus: 'edifici', codi: '', qt: 1, per: 'punt' }); S.reglesBrut = true; render(); },
  'regla-treu-extra': d => { S.regles.extres.splice(+d.i, 1); S.reglesBrut = true; calcula(); render(); },
  'regla-afegeix-pes': () => { S.regles.pesos = { '': 0, ...S.regles.pesos }; render(); },
  'regla-treu-pes': d => { delete S.regles.pesos[d.codi]; S.reglesBrut = true; calcula(); render(); }
};

async function importaRegles(f) {
  try {
    const r = JSON.parse(await f.text());
    if (!sonRegles(r)) throw new Error('no és un fitxer de regles');
    S.regles = r; S.reglesFont = { tipus: 'importades', nom: f.name }; S.reglesBrut = false; S.reglesEdita = false; calcula(); render();
    avisa('Regles importades en aquest navegador');
  } catch (err) { avisa(`No s'han pogut importar les regles: ${err.message}`); }
}

// ---------- esdeveniments ----------
function onChange(e) {
  const el = e.target, d = el.dataset, o = S.oferta;
  if (el.id === 'filtre') { S.filtre = el.value; render(); $('#filtre')?.focus(); return; }
  const val = el.type === 'checkbox' ? el.checked : el.value;
  if (d.cap) return canvi(() => { o.capcalera[d.cap] = d.cap === 'observacions' ? val.split('\n').map(s => s.trim()).filter(Boolean) : val; });
  if (d.punt) return canvi(() => {
    const p = o.xarxa.punts[+d.punt];
    if (d.k === 'id') { const vell = p.id, nou = val.trim(); for (const t of o.xarxa.trams) { if (t.de === vell) t.de = nou; if (t.a === vell) t.a = nou; } p.id = nou; }
    else if (d.k === 'tap' && !val) delete p.tap;
    else p[d.k] = val;
  });
  if (d.prev) return canvi(() => { const v = o.xarxa.punts[+d.prev].previsions[+d.j]; v[d.k] = d.k === 'colze' ? val : val; });
  if (d.tram) return canvi(() => {
    const t = o.xarxa.trams[+d.tram];
    if (['dist', 'tubs', 'm'].includes(d.k)) t[d.k] = num(val) ?? undefined; else t[d.k] = d.k === 'codi' ? val.trim().toUpperCase() : val;
  });
  if (d.lin) return canvi(() => {
    if (d.lin.startsWith('afegida|')) { const a = o.manual.afegides.find(a => `afegida|${a.id}` === d.lin); a[d.k] = num(val); return; }
    const ed = o.manual.edits[d.lin] ??= {};
    if (val === '') delete ed[d.k]; else { ed[d.k] = num(val); ed[`${d.k}Editat`] = true; }
    if (val === '') delete ed[`${d.k}Editat`];
    if (!Object.keys(ed).length) delete o.manual.edits[d.lin];
  });
  if (d.esq) return canvi(() => { (o.esquema ??= { material: true, imprimeixA: true, imprimeixB: true })[d.esq] = val; });
  if (d.pl) return canvi(() => { o.planol[d.pl] = val; });
  if (S.reglesEdita && canviRegla(d, val)) return;
  if (d.afeg) return canvi(() => { o.manual.afegides.find(a => a.id === d.afeg)[d.k] = val.trim().toUpperCase(); });
  if (d.param) return canvi(() => { o.params[d.param] = d.param === 'marge_minim' ? (num(val) ?? 0) / 100 : num(val) ?? 0; });
  if (d.tr) return canvi(() => { o.transport[d.tr] = val; });
  if (d.trof) return canvi(() => { o.transport.ofertes[+d.trof][d.k] = d.k === 'preu' ? num(val) : val; });
  if (d.rot) return canvi(() => { o.rotllos[+d.rot][d.k] = d.k === 'm' ? num(val) ?? 0 : val.trim().toUpperCase(); });
}

function onClick(e) {
  const b = e.target.closest('[data-acc],[data-tab],[data-ordre]'); if (!b) return;
  const d = b.dataset, o = S.oferta, x = o.xarxa;
  b.closest('details.menu')?.removeAttribute('open');
  if (d.tab) { S.tab = d.tab; return render(); }
  if (d.ordre) { S.ordre = S.ordre?.[0] === d.ordre ? [d.ordre, -S.ordre[1]] : [d.ordre, 1]; return render(); }
  const acc = {
    'afegeix-punt': () => canvi(() => x.punts.push({ id: nouId(x.punts.map(p => p.id)), tipus: 'arqueta', nom: '' })),
    'treu-punt': () => canvi(() => x.punts.splice(+d.i, 1)),
    'afegeix-previsio': () => canvi(() => (x.punts[+d.i].previsions ??= []).push({ rosca: '1.5', colze: true })),
    'treu-previsio': () => canvi(() => x.punts[+d.i].previsions.splice(+d.j, 1)),
    'document-esquema': imprimeixDocument,
    'afegeix-tram': () => canvi(() => { const ult = x.trams.at(-1); x.trams.push({ id: crypto.randomUUID().slice(0, 8), de: ult?.a ?? '', a: '', codi: ult?.codi ?? '', dist: null }); }),
    'treu-tram': () => canvi(() => x.trams.splice(+d.i, 1)),
    'enganxa': enganxaTrams,
    'esborra': () => canvi(() => {
      if (d.clau.startsWith('afegida|')) o.manual.afegides = o.manual.afegides.filter(a => `afegida|${a.id}` !== d.clau);
      else o.manual.esborrades.push(d.clau);
    }),
    'recupera': () => canvi(() => { o.manual.esborrades = o.manual.esborrades.filter(k => k !== d.clau); }),
    'afegeix-linia': () => canvi(() => o.manual.afegides.push({ id: crypto.randomUUID().slice(0, 8), grup: d.grup, codi: '', qt: 1, um: 'UN' })),
    'proposa-rotllos': () => canvi(() => { o.rotllos = o.rotllos ? null : S.calc.proposta.map(r => ({ ...r })); }),
    'afegeix-rotllo': () => canvi(() => o.rotllos.push({ codi: '', m: 0, trams: [] })),
    'treu-rotllo': () => canvi(() => o.rotllos.splice(+d.i, 1)),
    'tria-transport': () => canvi(() => { o.transport.triat = +d.i; }),
    'afegeix-transportista': () => canvi(() => o.transport.ofertes.push({ nom: '', preu: null })),
    'treu-transportista': () => canvi(() => { o.transport.ofertes.splice(+d.i, 1); if (o.transport.triat === +d.i) o.transport.triat = null; }),
    'copia-transport': () => navigator.clipboard.writeText(textTransport()).then(() => avisa('Text copiat')),
    'excel-intern': exportaIntern,
    'esquema-svg': () => baixa(new Blob([esquemaSVG(S.oferta.esquema?.material ?? true, `Esquema de principi — ${S.oferta.capcalera.obra}`)], { type: 'image/svg+xml' }),
                               `${aaaammdd(S.oferta.capcalera.data)} Esquema ${netNom(S.oferta.capcalera.obra) || 'Terrendis'}.svg`),
    'planol-carrega': () => $('#in-planol').click(),
    'planol-treu': () => { if (confirm('Vols treure el plànol i totes les posicions de l\'oferta?')) canvi(() => { S.oferta.planol = planolBuit(); S.planImg = null; S.planMode = null; }); },
    'planol-escala': () => { S.planMode = { tipus: 'escala' }; render(); },
    'planol-punt': () => { S.planMode = { tipus: 'colloca', id: d.id }; render(); },
    'planol-seguit': () => { const p = S.oferta.xarxa.punts.find(p => !S.oferta.planol.punts[p.id]); S.planMode = p ? { tipus: 'colloca', id: p.id, seguit: true } : null; render(); },
    'planol-traca': () => { const t = S.oferta.xarxa.trams.find(t => t.id === d.tram); canvi(() => { S.oferta.planol.rutes[t.id] = []; }); S.planMode = { tipus: 'traca', tram: t.id, nom: `${t.de}–${t.a}` }; render(); },
    'planol-acaba': () => { S.planMode = null; render(); },
    'planol-zoom': () => { const capa = $('#planol-capa'); S.planScroll = null;
      S.planZoom = +d.f ? S.planZoom * +d.f : (capa.clientWidth - 4) / S.planImg.w; render(); },
    'planol-distancies': () => {
      const pl = S.oferta.planol; let n = 0;
      canvi(() => { for (const t of S.oferta.xarxa.trams) { const l = longitudPlanol(pl, t); if (l != null) { t.dist = Math.round(l * 10) / 10; n++; } } });
      avisa(`${n} trams actualitzats amb la distància mesurada al plànol`);
    },
    'nova': () => { if (!S.brut || confirm('Hi ha canvis sense desar. Vols començar una oferta nova igualment?')) { S.oferta = novaOferta('terrendis', S.regles.defectes); S.nomFitxer = null; S.brut = false; S.tab = 'capcalera'; calcula(); render(); } },
    'obre': () => $('#in-oferta').click(),
    'desa': desa,
    'tarifa': () => $('#in-tarifa').click(),
    'client-excel': exportaClient,
    'client-pdf': async () => { if (S.oferta.planol?.pdf && !S.planImg) { try { await renderPlanol(); } catch (err) { avisa(err.message); } } imprimeixClient(); }
  }[d.acc] ?? (ACCIONS_REGLES[d.acc] && (() => ACCIONS_REGLES[d.acc](d)));
  acc?.();
}

const nouId = ids => { for (let i = 0; ; i++) { const id = i < 26 ? String.fromCharCode(65 + i) : `P${i}`; if (!ids.includes(id)) return id; } };

function enganxaTrams() {
  const text = prompt('Enganxa files d\'Excel amb: des de, fins a, canonada, distància (m) [, tubs]');
  if (!text) return;
  canvi(() => {
    const x = S.oferta.xarxa;
    for (const fila of text.split(/\r?\n/).map(f => f.split(/\t|;/).map(s => s.trim())).filter(f => f.length >= 4 && f[0])) {
      const [de, a, codi, dist, tubs] = fila;
      for (const id of [de, a]) if (!x.punts.some(p => p.id === id)) x.punts.push({ id, tipus: 'arqueta', nom: '' });
      x.trams.push({ id: crypto.randomUUID().slice(0, 8), de, a, codi: codi.toUpperCase(), dist: num(dist), ...(num(tubs) ? { tubs: num(tubs) } : {}) });
    }
  });
  avisa('Trams afegits. Revisa el tipus de cada punt nou (per defecte, arqueta).');
}

function avisa(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(avisa.t); avisa.t = setTimeout(() => el.hidden = true, 3500); }

// ---------- fitxers ----------
const aaaammdd = d => String(d || new Date().toISOString().slice(0, 10)).replaceAll('-', '');
const netNom = s => String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim();

async function desa() {
  const nom = S.nomFitxer || `${aaaammdd(S.oferta.capcalera.data)} Oferta ${netNom(S.oferta.capcalera.obra) || 'Terrendis'}.lknof`;
  const text = serialitza({ ...S.oferta, tarifa: S.tarifa ? { data: S.tarifa.data, origen: S.tarifa.origen } : null,
                           regles: { versio: S.regles.versio ?? null, data: S.regles.data ?? null, font: S.reglesFont.tipus } });
  try {
    if (window.showSaveFilePicker) {
      const h = S.handle ?? await showSaveFilePicker({ suggestedName: nom, types: [{ description: 'Oferta Control de costos', accept: { 'application/json': ['.lknof'] } }] });
      const w = await h.createWritable(); await w.write(text); await w.close(); S.handle = h; S.nomFitxer = h.name;
    } else { baixa(new Blob([text], { type: 'application/json' }), nom); S.nomFitxer = nom; }
    S.brut = false; render(); avisa('Oferta desada');
  } catch (err) { if (err.name !== 'AbortError') avisa(`No s'ha pogut desar: ${err.message}`); }
}

function baixa(blob, nom) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

async function obreOferta(f) {
  try {
    const o = llegeix(await f.text());
    S.oferta = o; S.nomFitxer = f.name; S.handle = null; S.brut = false; S.tab = 'material'; calcula(); render();
    const msg = [];
    if (o.tarifa && S.tarifa && o.tarifa.data !== S.tarifa.data) msg.push(`es va fer amb la tarifa del ${o.tarifa.data} i ara tens la del ${S.tarifa.data}`);
    if (o.regles?.versio != null && o.regles.versio !== S.regles.versio) msg.push(`es va fer amb les regles v${o.regles.versio} i ara tens les v${S.regles.versio}: revisa el material`);
    if (msg.length) avisa(`Aquesta oferta ${msg.join('; ')}.`);
  } catch (err) { avisa(err.message); }
}

// Tarifa: JSON de l'eina, llista NUP de Terrendis, Excel d'oferta OFERTA_Costos o Excel amb «Codi» i «Preu compra».
async function carregaTarifa(f) {
  try {
    let t;
    if (/\.json$/i.test(f.name)) t = JSON.parse(await f.text());
    else {
      const wb = XLSX.read(await f.arrayBuffer());
      const fulls = wb.SheetNames.map(nom => ({ nom, files: XLSX.utils.sheet_to_json(wb.Sheets[nom], { header: 1, raw: true, defval: null }) }));
      t = llegeixTarifa(fulls, f.name, S.tarifa);
    }
    if (!t?.articles?.length) throw new Error('no s\'hi ha trobat cap article amb preu');
    t.data ??= new Date(f.lastModified).toISOString().slice(0, 10);
    S.tarifa = t; S.idx = indexTarifa(t);
    try { localStorage.setItem(CLAU_TARIFA, JSON.stringify(t)); } catch { /* sense emmagatzematge: caldrà tornar-la a carregar */ }
    calcula(); render();
    const c = t.canvis;
    avisa(`Tarifa ${t.format ? `(${t.format}) ` : ''}del ${t.data}: ${t.articles.length} articles` +
          (c ? `. Respecte a l'anterior: ${c.nous} nous, ${c.pujen} pugen, ${c.baixen} baixen, ${c.iguals} iguals.` : ''));
  } catch (err) { avisa(`No s'ha pogut llegir la tarifa: ${err.message}`); }
}

// ---------- exportació ----------
function grupsClient() {
  const c = S.calc.costos.linies;
  const per = new Map();
  for (const l of c) {
    const g = l.grupObj;
    const titol = g.punt === null ? 'Tubería' : g.tipus === 'altres' ? 'Otros' : `${TITOLS_ES[g.tipus] ?? g.titol} ${g.nom}${g.sufix}`;
    if (!per.has(g)) per.set(g, { titol, linies: [] });
    per.get(g).linies.push(l);
  }
  return [...per.values()];
}
const dtoComb = l => (1 - (1 - l.dto1 / 100) * (1 - l.dto2 / 100)) * 100;

async function exportaClient() {
  const h = S.oferta.capcalera, t = S.calc.costos.totals;
  const nom = `${aaaammdd(h.data)} Oferta ${netNom(h.obra) || 'Terrendis'}.xlsx`;
  const dades = [['Obra', h.obra], ['Proyecto', h.projecte], ['Cliente', h.client], ['Contacto', h.contacte], ['Nº Oferta', h.pressupost], ['Fecha', h.data], []];
  const cap = ['Lin', 'Código', 'Descripción', 'Uds.', 'UM', 'Precio', '% Dto.', 'Neto total'];
  const cos = []; let n = 0;
  for (const g of grupsClient()) {
    cos.push({ titol: g.titol });
    for (const l of g.linies) cos.push({ fila: [++n, l.codi, l.desc, round(l.qt, 2), l.um, round(l.pvp, 2), round(dtoComb(l), 2), round(l.vendaTotal, 2)] });
  }
  const amplades = [5, 14, 60, 8, 5, 10, 8, 12];
  if (typeof ExcelJS === 'undefined') { // sense ExcelJS (no s'ha pogut carregar): Excel sense logo
    const files = [['Oferta'], [], ...dades, cap, ...cos.map(c => c.fila ?? ['', '', c.titol]), [], ['', '', 'Total neto', '', '', '', '', round(t.venda, 2)], [], ['Observaciones'], ...h.observacions.map(x => ['', x])];
    const ws = XLSX.utils.aoa_to_sheet(files); ws['!cols'] = amplades.map(wch => ({ wch }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Oferta'); XLSX.writeFile(wb, nom);
    return avisa('No s\'ha pogut carregar ExcelJS: l\'Excel surt sense logo');
  }
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Oferta', { views: [{ showGridLines: false }] });
  ws.columns = amplades.map(width => ({ width }));
  ws.addImage(wb.addImage({ base64: LOGO_PRINT.slice(LOGO_PRINT.indexOf(',') + 1), extension: 'png' }), { tl: { col: 0, row: 0 }, ext: { width: 135, height: 49 } });
  for (let i = 0; i < 4; i++) ws.addRow([]);
  ws.getRow(1).height = ws.getRow(2).height = 21;
  const negreta = r => { r.font = { bold: true }; };
  ws.getCell('C2').value = 'Oferta'; ws.getCell('C2').font = { bold: true, size: 16, color: { argb: 'FF00843D' } };
  for (const d of dades) { const r = ws.addRow(d.length ? ['', d[0], d[1]] : []); if (d.length) r.getCell(2).font = { bold: true }; }
  const rc = ws.addRow(cap);
  rc.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00843D' } }; c.alignment = { horizontal: [4, 6, 7, 8].includes(+c.col) ? 'right' : 'left' }; });
  for (const c of cos) {
    if (c.titol) { const r = ws.addRow(['', '', c.titol]); negreta(r); r.eachCell({ includeEmpty: true }, x => { x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3F2E9' } }; }); }
    else { const r = ws.addRow(c.fila); r.getCell(6).numFmt = r.getCell(8).numFmt = '#,##0.00'; r.getCell(7).numFmt = '0.00'; r.getCell(4).numFmt = '#,##0.##'; }
  }
  ws.addRow([]);
  const rt = ws.addRow(['', '', 'Total neto', '', '', '', '', round(t.venda, 2)]); negreta(rt); rt.getCell(8).numFmt = '#,##0.00';
  ws.addRow([]); negreta(ws.addRow(['Observaciones']));
  for (const x of h.observacions) ws.addRow(['', x]);
  baixa(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nom);
}
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;

function exportaIntern() {
  const c = S.calc.costos, h = S.oferta.capcalera, v = S.calc.volums;
  const files = [['Punt', 'Codi', 'Codi A3', 'Descripció', 'Qt.', 'UM', 'Preu compra', 'PVP', 'Dto. 1', 'Dto. 2', 'Venda u.', 'Venda', 'Transport', 'Cost', 'Marge', 'Origen'],
    ...c.linies.map(l => [l.grupObj?.nom ?? l.grup, l.codi, l.pf ?? '', l.desc, round(l.qt, 2), l.um, round(l.pc, 4), round(l.pvp, 4), l.dto1, l.dto2,
                          round(l.venda, 4), round(l.vendaTotal, 2), round(l.transport, 2), round(l.costTotal, 2), round(l.marge, 4), l.manual ? 'Manual' : l.regla]),
    [], ['Totals', '', '', '', '', '', '', '', '', '', '', round(c.totals.venda, 2), round(c.totals.transport, 2), round(c.totals.cost, 2), round(c.totals.marge, 4)],
    [], ['Rotllos', v.rotllos.length, 'Espai camió (mm)', v.amplada, 'Alçada (mm)', v.alcada, 'Pes (kg)', round(v.kg, 0)]];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(files), 'Costos');
  XLSX.writeFile(wb, `${aaaammdd(h.data)} Costos ${netNom(h.obra) || 'Terrendis'}.xlsx`);
}

// Document «Esquema de canonades» (model Amposta): plànol del client si n'hi ha; si no, l'esquema de principi
async function imprimeixDocument() {
  const o = S.oferta;
  if (!o.xarxa.trams.length) return avisa('Primer entra la xarxa');
  if (o.planol?.pdf && !S.planImg) { try { await renderPlanol(); } catch (err) { avisa(err.message); } }
  const dibuix = S.planImg && o.planol?.pdf ? planolComplet() : esquemaSVG(false, '', false);
  $('#imprimible').innerHTML = documentEsquema({ oferta: o, mat: S.calc.mat, regles: S.regles, rotllos: S.calc.volums.rotllos, fotos: FOTOS, dibuix,
                                                  ambPlanol: !!(S.planImg && o.planol?.pdf) });
  document.title = `${aaaammdd(o.capcalera.data)} Esquema canonades ${netNom(o.capcalera.obra)}`;
  document.body.classList.add('imprimint-document');
  window.print();
  document.body.classList.remove('imprimint-document');
  document.title = 'Control de costos';
}

// Pàgina A3 per a un dibuix: apaïsada o vertical segons la proporció del dibuix
function paginaDibuix(titol, svg) {
  const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w = +vb?.[1] || 1, h = +vb?.[2] || 1;
  return `<section class="${h / w > 0.9 ? 'full-vertical' : 'full-apaisat'}"><h4>${esc(titol)}</h4>${svg}</section>`;
}

function imprimeixClient() {
  const h = S.oferta.capcalera, t = S.calc.costos.totals;
  let n = 0;
  $('#imprimible').innerHTML = `
    <div class="cap-oferta"><div><img src="${LOGO_PRINT}" alt="LKN Sistemes">Oferta ${esc(h.pressupost)}</div>
      <table><tr><th>Obra</th><td>${esc(h.obra)}</td></tr><tr><th>Proyecto</th><td>${esc(h.projecte)}</td></tr>
      <tr><th>Cliente</th><td>${esc(h.client)}</td></tr><tr><th>Contacto</th><td>${esc(h.contacte)}</td></tr><tr><th>Fecha</th><td>${esc(h.data)}</td></tr></table></div>
    <table class="linies"><thead><tr><th>Lin</th><th>Código</th><th>Descripción</th><th>Uds.</th><th>UM</th><th>Precio</th><th>% Dto.</th><th>Neto total</th></tr></thead>
    ${grupsClient().map(g => `<tbody><tr class="grup"><th colspan="8">${esc(g.titol)}</th></tr>
      ${g.linies.map(l => `<tr><td>${++n}</td><td>${esc(l.codi)}</td><td>${esc(l.desc)}</td><td class="n">${eur(l.qt, l.um === 'ML' ? 1 : 0)}</td><td>${esc(l.um)}</td>
        <td class="n">${eur(l.pvp)}</td><td class="n">${eur(dtoComb(l), 0)}</td><td class="n">${eur(l.vendaTotal)}</td></tr>`).join('')}</tbody>`).join('')}
    </table><table class="linies total"><tr><th>Total neto (€)</th><th class="n">${eur(t.venda)}</th></tr></table>
    <h4>Observaciones</h4><ul>${h.observacions.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    ${(S.oferta.esquema?.imprimeixA ?? true) && S.oferta.xarxa.trams.length ? paginaDibuix('Esquema de principio', esquemaSVG(S.oferta.esquema?.material ?? true)) : ''}
    ${(S.oferta.esquema?.imprimeixB ?? true) && S.planImg && S.oferta.planol?.pdf ? paginaDibuix('Trazado sobre plano', planolComplet()) : ''}`;
  document.title = `${aaaammdd(h.data)} Oferta ${netNom(h.obra)}`;
  window.print();
  document.title = 'Control de costos';
}

// ---------- inici ----------
export function inicia() {
  try { const t = JSON.parse(localStorage.getItem(CLAU_TARIFA)); if (t?.articles) { S.tarifa = t; S.idx = indexTarifa(t); } } catch { /* sense tarifa desada */ }
  S.regles = structuredClone(REGLES);
  S.oferta = novaOferta('terrendis', S.regles.defectes);
  document.addEventListener('change', onChange);
  document.addEventListener('click', onClick);
  $('#in-oferta').addEventListener('change', e => { const f = e.target.files[0]; if (f) obreOferta(f); e.target.value = ''; });
  $('#in-planol').addEventListener('change', e => { const f = e.target.files[0]; if (f) carregaPlanol(f); e.target.value = ''; });
  document.addEventListener('pointerdown', e => { if (S.tab === 'planol' && e.button === 0) iniciaArrossega(e); });
  document.addEventListener('click', e => { if (e.target.closest('#planol-svg')) clicPlanol(e); });
  document.addEventListener('scroll', e => { if (e.target.id === 'planol-capa') S.planScroll = [e.target.scrollLeft, e.target.scrollTop]; }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.planMode) { S.planMode = null; render(); } });
  $('#in-regles').addEventListener('change', e => { const f = e.target.files[0]; if (f) importaRegles(f); e.target.value = ''; });
  $('#in-tarifa').addEventListener('change', e => { const f = e.target.files[0]; if (f) carregaTarifa(f); e.target.value = ''; });
  window.addEventListener('beforeunload', e => { if (S.brut || S.reglesBrut) { e.preventDefault(); e.returnValue = ''; } });
  calcula(); render();
  reconnectaRegles();
  window.__S = S; // per a proves
}
