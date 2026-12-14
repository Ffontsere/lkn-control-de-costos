# lkn-control-de-costos

Eina «Control de costos» de LKN Sistemes. Fase 1: ofertes de canonada preaïllada Terrendis.

A partir de la xarxa (trams i punts), l'eina genera:

- el material: la canonada i els accessoris de cada punt;
- els rotllos i el volum de transport;
- els costos i el marge;
- l'oferta al client, en Excel i en PDF.

Disseny: `docs/disseny.md` · Pla: `docs/superpowers/plans/`.

## Ús

1. Obre https://ffontsere.github.io/lkn-control-de-costos/ (o `index.html` en local) amb Chrome o Edge.
2. Prem **Carrega tarifa**. Pots triar:
   - la llista de preus nets de Terrendis tal com arriba (`…_NUP_LKN_Sistemes_AAAA-MM-DD.xlsx`). La data de validesa surt del mateix Excel i els codis A3 es conserven de la tarifa que hi havia carregada;
   - un JSON de tarifa desat abans;
   - un Excel d'oferta `OFERTA_Costos_04.Terrendis` (llegeix la columna de preu de compra);
   - un Excel amb les columnes «Codi» i «Preu compra».

   La tarifa queda guardada al navegador fins que en carreguis una altra.
3. Omple la **Capçalera** i la **Xarxa**. Pots enganxar els trams des d'Excel amb les columnes *des de, fins a, canonada, distància*.
4. Revisa el **Material**. Pots canviar quantitats, treure línies o afegir-ne. Les línies modificades queden marcades en groc.
5. A **Volums i transport**:
   - copia el text de la sol·licitud de preu;
   - entra els preus que rebis;
   - tria el transportista que va a l'oferta.
6. A **Costos i marge**, ajusta el coeficient, els descomptes o el preu d'alguna línia.
7. **Esquema**: es genera sol a partir de la xarxa, amb el material de cada punt. Cada xarxa connectada surt com un ramal; el tram de Ø més gran continua recte i les derivacions baixen.
8. **Plànol**: carrega el PDF del client (els DWG s'han d'exportar abans a PDF).
   - Fixa l'escala: dos clics sobre una distància coneguda i els metres.
   - Col·loca els punts: «Col·loca els pendents en ordre» i un clic per punt.
   - Si cal, traça el recorregut real de cada tram («Traça»).
   - «Posa les distàncies del plànol a la xarxa» omple les distàncies dels trams.
   - Els punts, els vèrtexs i els quadres de material es poden arrossegar.
   - El plànol es desa dins de l'oferta.
9. **Exporta ▸ Esquema de canonades (PDF)**: document al model d'Amposta (0011416). Inclou:
   - plànol (o esquema) amb llegendes d'edificis i canonades;
   - taula de trams amb rotllos i talls;
   - fitxes d'entrades a edifici, unions i arquetes, amb mini-esquema, material per connexió i fotos del catàleg.
10. **Desa** l'oferta (`AAAAMMDD Oferta <obra>.lknof`) a la carpeta de l'obra. Després exporta l'oferta al client. El PDF hi afegeix l'esquema i el plànol en pàgines A3 (es poden treure amb les caselles de cada pestanya).

## Regles compartides

Les regles d'accessoris es gestionen a la pestanya **Regles**. Són les mateixes per a tots els PCs perquè viuen en un fitxer de la xarxa.

1. La primera vegada, prem **Crea el fitxer compartit** i desa'l a la xarxa (p. ex. a Y:) amb el nom `lkn-control-de-costos-regles.json`.
2. A cada PC, prem **Connecta el fitxer compartit** i tria aquest fitxer. El navegador ho recorda. Si algun dia demana permís, la capçalera mostra el botó «Carrega les regles compartides».
3. Per canviar-les, prem **Edita les regles**, fes els canvis i prem **Desa les regles**. Cada vegada que es desen, la versió puja en 1. Si algú les ha desat mentrestant, l'eina no les sobreescriu i avisa.

Cada oferta guarda la versió de les regles amb què es va fer. Si l'obres amb unes altres, l'eina avisa.
Si es vol que només algunes persones puguin canviar-les, cal limitar el permís d'escriptura del fitxer a la carpeta de xarxa.
Calen Chrome o Edge. En altres navegadors, fes servir **Exporta** i **Importa**.

## Dades

- `dades/regles-terrendis.json`: regles de fàbrica (les que es fan servir fins que es connecta el fitxer compartit): accessoris per canonada, reductors, kits, pesos i valors per defecte (catàleg Terrendis 2022). No porta preus. Es regenera amb `node scripts/genera_regles.mjs`.
- `dades/fotos-cataleg.json`: fotos de les peces retallades del catàleg Terrendis 2022 (una per família).
- `dades/rotllos.json`: amplada i alçada de rotllo per jaqueta i longitud, i kg/m (pestanya «volums»).
- `tests/fixtures/`: xarxes reals de Canillo (0012027) i Amposta (0011416), sense dades del client ni preus.
- `privat/`: tarifa amb preus de compra i ofertes desades. **No s'ha de pujar mai al repo** (és al `.gitignore`).

## Desenvolupament

```
npm test                  # proves (node --test); tests/privats-tarifa.test.mjs se salta si no hi ha privat/
node scripts/build.mjs    # genera index.html (arrel, per a GitHub Pages) i dist/index.html
```
