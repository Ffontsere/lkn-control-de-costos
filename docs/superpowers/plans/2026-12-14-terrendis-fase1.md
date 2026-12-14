# Control de costos — Fase 1 (Terrendis) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Eina HTML que, a partir de la xarxa (trams i punts) d'una oferta Terrendis, genera el material, els volums de transport, els costos i marges i l'oferta al client.

**Architecture:** Mòduls JS purs a `src/` (provats amb `node --test`), que `scripts/build.mjs` incrusta a un únic `dist/index.html`. Les dades sense preus (regles, rotllos) són a `dades/` i es poden publicar. La tarifa amb preus és un fitxer local que l'usuari carrega i que no entra mai al repo (`privat/`).

**Tech Stack:** JavaScript sense framework, Node 22 `node:test`, SheetJS 0.18.5 (cdnjs) per a Excel, Python/openpyxl per extreure dades.

**Spec:** `docs/disseny.md`

## Global Constraints
- Prefix `lkn-`; repo `lkn-control-de-costos`; nom visible «Control de costos».
- Cap preu ni dada de client al repo: `privat/` a `.gitignore`; proves amb dades reals només a `tests/privats.test.mjs`, que se salta si falta `privat/`.
- Verd corporatiu `#00843D`; interfície densa tipus full de càlcul, sense estètica de plantilla.
- Tap per defecte a l'entrada d'edifici: protecció simple (DEC/DECD).
- No es generen passamurs (SCHA, RS, WSPVC, WSFI, WSL).
- Defectes: coeficient PVP 4,4; dto. 1 = 60 %; longitud màxima de rotllo 100 m; sobrant doble = d + 2 m (≤ 1 m → 1,5 m); sobrant individual = 2 × (d + 2 m).

## Review Focus
1. Un codi de canonada que no és a les regles (p. ex. quàdruple o bomba de calor): no pot petar; el tram es marca «sense regla» i no genera accessoris.
2. Un reductor que no existeix al catàleg (p. ex. RB4/1.5): la línia surt amb avís «no existeix», no desapareix en silenci.
3. Una línia de la tarifa sense preu (BV sense PF, TIK140/90): cost 0 marcat «sense preu», i la barra de totals ho compta.
4. Una arqueta amb més de 3 connexions: es genera però es marca «revisar».
5. Reobrir un `.lknof` d'una versió d'esquema anterior o malmès: missatge clar, no pantalla en blanc.

---

### Task 1: Dades
**Files:** `scripts/extreu_tarifa.py`, `dades/regles-terrendis.json`, `dades/rotllos.json`, `privat/tarifa-terrendis.json`
- [ ] Extreure la tarifa (codi, PF, descripció, UM, PC) de la pestanya `v1` de l'oferta 0012027 → `privat/`.
- [ ] Extreure kg/m (volums AJ:AL) i la taula de rotllos (volums A8:J28) → `dades/rotllos.json`.
- [ ] Transcriure els accessoris per canonada del catàleg (pàg. 9, 11, 15, 17), els reductors existents (pàg. 33), els kits (pàg. 36-37) i els pesos (pàg. 30, 36-37) → `dades/regles-terrendis.json`.

### Task 2: Regles i xarxa → material
**Files:** `src/regles.js`, `src/xarxa.js`, `tests/xarxa.test.mjs`
**Interfaces (Produces):**
- `rosca(d: number) -> string` ('0.75' … '4')
- `canonada(regles, codi) -> {tipus, jaqueta, tubs, portadors:[{d, rosca, hc, hcx, fp}], dec, sec} | null`
- `validaXarxa(xarxa) -> string[]` (errors)
- `generaMaterial(xarxa, regles, params) -> {grups:[{titol, punt, linies:[{codi, qt, um, regla, avis?}]}], avisos:string[]}`
- `xarxa = {punts:[{id, tipus, nom, valvules?:bool}], trams:[{id, de, a, codi, dist, tubs?}]}`; `tipus` ∈ `edifici|arqueta|kitT|kitH|kitL|unio|cambra|final`.
- [ ] Proves: entrada HD40 → HC40/1.25M ×2, FP1.25 ×2, DECD140/40 ×1; entrada H200110 (2 tubs) → HC110/4M ×2, FP4 ×2, DEC200/110 ×2; arqueta D de Canillo (H16090 entra, HD22575 surt, HD14032 branca) → TP3 ×2, HC90/3M ×2, SEC/160 ×2, HC75/2.5M ×2, RB3/2.5 ×2, SECD/225 ×1, HC32/1M ×2, RB3/1 ×2, SECD/140 ×1, BV1 ×2; kit T 3×HD63 → TIK225/140 ×1, HC63/2M ×6, TP2 ×2, SECD/200 ×3; canonada: metres per codi amb els sobrants dels defectes (Canillo: H200110 7 m → 18 m).
- [ ] Implementar; executar `node --test`; commit.

### Task 3: Volums i costos
**Files:** `src/volums.js`, `src/costos.js`, `tests/volums.test.mjs`, `tests/costos.test.mjs`
**Interfaces (Produces):**
- `proposaRotllos(metresPerCodi, maxM) -> [{codi, m, trams:[]}]` (first-fit decreixent)
- `calculaVolums(rotllos, rotllosTaula, kgm, accessorisKg) -> {rotllos:[{codi,m,amplada,alcada,kg}], amplada, alcada, kg}`
- `calculaCostos(linies, tarifa, params) -> {linies:[{…, pc, pvp, venda, cost, marge}], totals:{venda, cost, transport, guany, marge, margeCanonada, margeAccessoris, senseTarifa}}`
- [ ] Prova: els 11 rotllos de la pestanya «volums» de Canillo → amplada 8.810 mm, alçada 2.430 mm, pes 2.760,64 kg.
- [ ] Prova: línia HD22575 99 m, PC 50, coef. 4,4, dto. 60 % → venda 88 €/m (preu inventat); transport repartit segons la venda; marge = 1 − cost/venda.

### Task 4: Fitxer, interfície i exportació
**Files:** `src/fitxer.js`, `src/app.js`, `src/index.template.html`, `scripts/build.mjs`, `tests/fitxer.test.mjs`
- [ ] `serialitza(oferta) / llegeix(text)` amb `esquema: 1`; prova d'error amb JSON malmès i esquema futur.
- [ ] Pestanyes: Capçalera · Xarxa · Material · Volums · Costos; barra de totals fixa; carregar tarifa; desar/obrir `.lknof`; exportar Oferta client (Excel + impressió PDF) i full intern.
- [ ] `node scripts/build.mjs` → `dist/index.html`; obrir-lo amb Playwright amb la xarxa de Canillo i comprovar que no hi ha errors a la consola.
