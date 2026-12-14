# lkn-control-de-costos — Eina «Control de costos» d'ofertes (disseny, 14/12/2026)

## Per a què
Substituir les plantilles Excel `OFERTA_Costos` (01 LKN, 02 Climafloor, 03 LKN Pettinaroli, 04 Terrendis). Ara s'omplen a mà, les seleccions de producte es fan a mà i les fórmules es desconfiguren quan s'insereixen files. L'eina ha de:
- calcular cost, venda i marge de cada oferta sense poder trencar fórmules;
- automatitzar la selecció de material allà on hi ha regles (Terrendis: accessoris segons diàmetre);
- calcular els volums per demanar preu de transport;
- llegir el material dels amidaments i plànols que envia el client.

## Objectius, no-objectius i anti-objectius
- **Objectius (fase 1, Terrendis):** entrar la xarxa (trams i punts) i obtenir-ne el material complet, el cost, la venda, el marge, els volums de transport i l'oferta al client.
- **No-objectius ara:** base de dades central, enllaç amb el Pipeline CRM, entrada a A3, plantilles General, Pettinaroli i Climafloor (fases posteriors).
- **Anti-objectius:**
  - que l'eina triï material sense que es vegi d'on surt;
  - que una línia tocada a mà se sobreescrigui sense avisar;
  - que els preus de compra acabin en un repo públic o en una IA externa sense permís del gerent.

## Restriccions
- Política de l'empresa: no s'envien PDFs amb preus ni dades de clients a una IA externa. Les eines amb IA han de ser locals, o cal l'aprovació del gerent.
- Convencions LKN:
  - HTML únic amb JavaScript sense framework;
  - prefix `lkn-`;
  - cap secret al navegador;
  - verd `#00843D`;
  - res d'estètica de plantilla;
  - taules llargues amb filtre, ordenació i exportació a Excel.
- Els amidaments arriben sobretot en Excel, PDF i DWG.

## Enfocaments considerats
1. **On viuen les ofertes**
   - (a) Un fitxer per oferta a la carpeta de l'obra. **Triat per Francesc per començar.**
   - (b) Una base de dades central (D1) més endavant.
   - El fitxer `.lknof` (JSON) té la mateixa estructura que la fila futura de la D1, així que passar a (b) és afegir «Puja a la base central» i importar les ofertes antigues.
2. **Com s'entra Terrendis**
   - Línia a línia, com a l'Excel.
   - Entrant la xarxa (trams i punts) i generant el material per regles. **Triat**, amb edició manual a sobre.
3. **Lectura d'amidaments i plànols**
   - Excel sense IA. **Triat per a la fase 2.**
   - PDF i plànols amb IA. **Fase 3:** primer amb Claude en aquest projecte, que genera un fitxer per importar; més endavant des de l'eina via Worker proxy, si el gerent ho aprova.
   - IA local: es descarta per a plànols perquè no és prou fiable.

## Decisions de Francesc
- Començar per Terrendis.
- Desar les ofertes en fitxer per obra ara; la base central, més endavant.
- A l'entrada d'edifici, tap per defecte: el de protecció simple (DEC/DECD), no el retràctil.
- No es consideren els passamurs: SCHA, RS, WSPVC, WSFI, WSL, maniguets de fibrociment.
- Funció d'importar material d'amidaments i plànols per a totes les plantilles.

## Com funciona (fase 1: Terrendis)

### Fitxers
- `index.html`: l'eina. Es pot servir des de GitHub Pages perquè no conté cap preu.
- Tarifa Terrendis (`AAAAMMDD Tarifa Terrendis.xlsx` o `.json`): fitxer local, mai al repo. Per cada codi porta:
  - codi Terrendis i codi PF;
  - descripció;
  - família;
  - preu de compra (PC);
  - kg/m o kg/u;
  - dimensions de rotllo quan cal.

  La primera versió s'extreu de les files de catàleg de la pestanya `v0` de les ofertes actuals. L'eina mostra la data de la tarifa i avisa si té més de 6 mesos.
- Regles (`regles-terrendis.json`): editables des de l'eina i exportables. Contenen:
  - taula canonada → accessoris del catàleg (pàg. 9, 11, 15, 17);
  - diàmetre → rosca;
  - receptes de cada tipus de punt;
  - taula d'amplada i alçada de rotllo per jaqueta i longitud (de la pestanya «volums»).
- Oferta: `AAAAMMDD Oferta <obra>.lknof`. Es desa a la carpeta de l'obra amb el diàleg de desar del navegador.

### Pantalles
1. **Capçalera:** obra, projecte, client, contacte, núm. de pressupost A3, data, observacions (textos per defecte de l'oferta actual, editables).
2. **Xarxa**
   - *Trams:* id, des de, fins a, codi de canonada, distància (m).
   - *Punts:* id, tipus, nom o descripció.
   - Tipus de punt:
     - entrada a edifici;
     - arqueta d'obra;
     - derivació kit T (TIK);
     - derivació kit H (HIK);
     - colze kit L (LIK);
     - unió recta (SIS);
     - cambra UIC;
     - final de línia amb tap.
   - L'eina valida que cada tram connecti punts existents i que els diàmetres siguin coherents.
3. **Material** (generat):
   - Canonada agrupada per codi, amb metres = Σ (distància + sobrant).
     - Sobrant configurable. Per defecte, tret de les ofertes: dobles, distància + 2 m amb un mínim d'1,5 m; individuals, 2 × (distància + 2 m).
   - Accessoris agrupats per punt, amb títol com ara («Arqueta D (H90-HD75-HD32)»).
   - Cada línia indica la regla que l'ha generat. Les línies es poden editar, afegir o esborrar:
     - una línia editada queda marcada i no es regenera;
     - si la xarxa canvia, l'eina avisa de les línies manuals afectades.
4. **Volums i transport**
   - Proposa rotllos per codi (≤ longitud màxima de rotllo, 100 m per defecte), i els rotllos es poden reagrupar a mà.
   - Indica els talls a obra.
   - Per rotllo: amplada al camió i alçada (taula), i pes (m × kg/m).
   - Totals: espai al camió (Σ amplades), alçada màxima, pes total (accessoris inclosos).
   - Botó «Copia sol·licitud de transport»: recollida (Desteldonk), entrega, espai, alçada, pes i nombre de rotllos.
   - Camps per entrar el preu de TransMec i de Salvat i triar-ne un.
5. **Costos i marge.** Model de càlcul de Terrendis, com l'Excel actual:
   - PVP = coeficient × PC (coeficient per defecte 4,4, editable);
   - venda neta = PVP × (1 − dto. 1) × (1 − dto. 2); el dto. 1 és un per a la canonada i un altre per als accessoris (60 % per defecte), i es pot fixar línia per línia;
   - el transport es reparteix entre les línies segons el pes de la seva venda en el total;
   - cost amb transport = PC + part del transport;
   - marge = 1 − cost/venda.

   La barra fixa mostra: venda total, cost total, transport, guany i marge (total, canonada i accessoris). Es marquen les línies amb marge per sota del mínim (configurable) i les línies sense preu.
6. **Exportar**
   - Oferta al client en Excel i PDF, amb el format de la pestanya «Oferta LKN» (Lin, Codi, Descripció, Uds., UM, Preu, % Dto., Net total) i observacions.
   - Full intern de costos en Excel.
   - L'oferta al client no porta mai preus de compra.

### Fases següents
- **Fase 2:** importar amidaments en Excel sense IA. Es mapegen les columnes, s'aparellen les partides amb la tarifa o les regles i es revisa partida per partida. També en sortirien els trams per a Terrendis si l'amidament els porta.
- **Fase 3:** PDF i plànols (els DWG s'exporten a PDF) llegits amb IA, amb el resultat marcat «per revisar». Primer amb Claude al projecte; després, si el gerent ho aprova, a l'eina via proxy.
- **Fase 4:** plantilles General i Pettinaroli (3 descomptes en cascada, transport unitari, fins a 3 marges sobre venda, tarifa Pettinaroli vigent). Després, Climafloor (calculadora de m²).
- **Fase 5:** base de dades central (D1 `lkn-control-de-costos`) i enllaç amb el Pipeline CRM.

## Què queda a criteri de qui construeix
- Algoritme de proposta de rotllos: first-fit decreixent per codi, editable.
- Format intern del `.lknof`, amb número de versió d'esquema.
- Llibreries: SheetJS per a Excel; impressió del navegador per al PDF.
- Proves: les dues ofertes reals de Terrendis (0012066 i 0012027) com a fixtures privades, no al repo públic. El material generat ha de quadrar amb les arquetes i entrades de Canillo, i amb els rotllos i volums de la pestanya «volums» (8.810 mm, 2.430 mm, 2.761 kg).

## Decisions de Claude (es poden canviar)
- La tarifa i les regles són fitxers locals a part, perquè els preus no vagin mai a GitHub.
- Coeficient PVP 4,4 i descompte del 60 % per defecte, perquè surten de les ofertes actuals.
- Sobrants i longitud màxima de rotllo com a paràmetres de l'oferta.
- Nom de l'eina: «Control de costos». Repo, Worker i D1: `lkn-control-de-costos` (Francesc, 14/12/2026; GitHub i Cloudflare no admeten espais).

## Estat (14/12/2026)
- Fase 1 (Terrendis) construïda: repo local `lkn-control-de-costos` (33 proves), lliurada com a `Control de costos.html` + zip del repo. Encara no és a GitHub.
- Afegit durant la construcció:
  - tipus de punt «Connexió a arqueta existent» (A7, A6 i E16 de Canillo: racor i tap retràctil, sense punt fix);
  - quan no existeix el reductor directe, se n'encadenen dos (p. ex. RB2.5/1.25 + RB1.25/1, com a l'arqueta F).
- La tarifa es pot carregar directament des d'un Excel `OFERTA_Costos_04.Terrendis`.
- Descompte 1 separat per a canonada i accessoris (a petició de Francesc).

## Ampliació del 14/12/2026 (nit)
- **Tarifa NUP de Terrendis.** L'eina llegeix la llista de preus nets tal com l'envia Terrendis (`2604_NUP_LKN_Sistemes_2026-05-01.xlsx`: No. Art., Descripción, Ud., Precio unit. neto; famílies en files sense codi). La data de validesa surt de «válida a partir del…». Els preus coincideixen al cèntim amb el PC de les ofertes. La NUP no porta codis A3: es conserven els de la tarifa carregada abans. La NUP escriu les unions «HC40X40» i el catàleg «HC40x40»: l'eina compara els codis sense distingir majúscules.
- **Regles editables i compartides (decisió de Francesc: les mateixes a tots els PCs).** Pestanya Regles:
  - canonades (amb kg/m) i peces extra per tipus de punt (per punt, per connexió o per tub);
  - reductors, kits, pesos i valors per defecte de les ofertes noves.

  Es desen en un fitxer JSON a la xarxa (File System Access de Chrome i Edge; el navegador en recorda l'accés). La versió puja a cada desat, i si algú altre ha desat mentrestant, el desat s'atura. Cada oferta guarda la versió de les regles, i en obrir-la amb unes altres l'eina avisa. Exporta i Importa per a altres navegadors.
- La lògica de muntatge (tes per circuit, reductors, vàlvules a les branques) continua al codi. Els codis de cada peça els decideix LKN a les regles.

## Esquemes (14/12/2026, nit) — Francesc: «punt diferencial molt important», amb tota la relació de material
- **A. Esquema de principi automàtic** (pestanya Esquema). Es genera a partir de la xarxa: cada xarxa connectada és un ramal (trams independents = ramals separats). L'arrel és la connexió a xarxa existent o l'extrem del tram de Ø més gran. El troncal (Ø més gran) continua recte i les derivacions baixen en esglaó. Els trams porten el color per Ø i l'etiqueta «codi · metres». Cada punt té el seu quadre de material (a dues columnes si té més de 6 línies). Un tram que tanca un anell es dibuixa discontinu. S'exporta en SVG.
- **B. Traçat sobre el plànol del client** (pestanya Plànol). El PDF es renderitza amb pdf.js (sense IA). S'hi fixa l'escala amb dos clics, es col·loquen els punts (en ordre, un clic per punt) i es pot traçar el recorregut real dels trams amb vèrtexs. La longitud mesurada es pot passar a la xarxa. Punts, vèrtexs i quadres de material són arrossegables. El PDF del plànol es desa dins del `.lknof`.
- L'oferta en PDF afegeix l'esquema i el plànol en pàgines A3: apaïsades o verticals segons la proporció del dibuix.

## Referència d'Amposta (0011416, 20241021_Esquema_canonades_LKN_v7) — Francesc: «agafa'l com a referència»
- **Document «Esquema de canonades» (Exporta ▸ PDF, A4 apaïsat):**
  1. plànol (el del client si n'hi ha; si no, l'esquema de principi) + llegendes d'edificis i de canonades;
  2. taula de trams (Tram, Inicial, Final, Canonada, Longitud del tram, Longitud de canonada, Rotllos amb els talls a obra), 16 per pàgina;
  3. entrades a edifici agrupades per canonada simple o doble i tap de protecció o termoretràctil;
  4. unions (4 per pàgina);
  5. arquetes (2 per pàgina), amb mini-esquema i material per connexió, centre i previsions.

  Porta fotos de cada família de peça, retallades del catàleg Terrendis 2022.
- **Estil del dibuix:** un color per codi de canonada, les individuals en doble línia, «Tram n – X m», estrella per a les arquetes, cilindre per a les unions i previsions en discontinu.
- **Decisions de Francesc (14/12/2026):**
  - vàlvules a les branques: no per defecte (només a les previsions), activables arqueta per arqueta;
  - unió de trams: amb kit SIS (com el catàleg);
  - previsió: per circuit, reducció + 2 matxons + vàlvula d'esfera + colze opcional (com l'arqueta VF);
  - fotos del catàleg: sí.
- **Al motor:**
  - tap escollit per a cada entrada a edifici;
  - un edifici pot tenir més d'una entrada (Sala de Calderes);
  - material agrupat per connexió (per a les fitxes);
  - rotllos repartits per tub (les individuals van en rotllos separats).
- **Reductors encadenats:** l'eina tria la rosca intermèdia que fa els dos passos més equilibrats (mitjana geomètrica), com a Amposta (4" → 2.1/2" → 1.1/2"). Canillo havia fet servir RB2.5/1.25 + RB1.25/1, que ja no és el que proposa l'eina.
- **Diferències amb Amposta que queden:**
  - el tap doble de l'HD20050 el catàleg el dona com a SECD/200-S, i Amposta fa servir SECD/200 (es pot canviar a les regles);
  - el joc de vàlvula de la branca de l'arqueta VF (matxons i colzes) no surt automàticament: la vàlvula de branca només afegeix la BV;
  - amb el sobrant de 2 m, un tram de 100 m no cap en un rotllo de 100 m.
- Pendent: publicar a GitHub Pages (compte d'empresa), crear el fitxer de regles compartit a la xarxa i fases 2 a 5.
