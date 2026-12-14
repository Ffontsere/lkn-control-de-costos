"""Extreu la tarifa Terrendis (privada) i les dades de rotllos (públiques) d'una oferta Excel.
Ús: python3 -I scripts/extreu_tarifa.py <oferta.xlsx> <full catàleg> <sortida_tarifa.json> <sortida_rotllos.json>"""
import sys, json, datetime, warnings, openpyxl
warnings.filterwarnings("ignore")
src, full, out_t, out_r = sys.argv[1:5]
wb = openpyxl.load_workbook(src, data_only=True)
ws = wb[full]
art = {}
for r in range(19, ws.max_row + 1):
    v = lambda c: ws[f'{c}{r}'].value
    codi, desc, pc = v('F'), v('G'), v('X')
    if not codi or not desc or not isinstance(pc, (int, float)): continue
    codi = str(codi).strip()
    if codi in art: continue
    pf = v('E')
    art[codi] = {"codi": codi, "pf": str(pf).strip() if pf else None, "desc": str(desc).strip(),
                 "um": (v('L') or ('ML' if str(desc).lower().startswith(('calef', 'fontan', 'refrig', 'quadr', 'bomba')) else 'UN')),
                 "pc": round(float(pc), 4)}
json.dump({"proveidor": "Terrendis", "data": datetime.date.today().isoformat(), "origen": src.split('/')[-1],
           "articles": list(art.values())}, open(out_t, 'w'), ensure_ascii=False, indent=0)
print("articles tarifa:", len(art))
# --- rotllos: taula amplada/alçada per jaqueta i longitud (volums A8:J28) i kg/m (AJ:AL)
wv = wb['volums']
taula = {}
for r in range(8, 29, 3):
    jaq = wv[f'A{r}'].value
    if not isinstance(jaq, (int, float)): continue
    trams = []
    for c in 'BCDEFGHIJ':
        l = wv[f'{c}{r}'].value
        if not l: continue
        trams.append({"max_m": float(str(l).split()[0]), "amplada": wv[f'{c}{r+1}'].value, "alcada": wv[f'{c}{r+2}'].value})
    taula[str(int(jaq))] = trams
kgm = {}
for r in range(20, 160):
    c, k = wv[f'AJ{r}'].value, wv[f'AL{r}'].value
    if c and isinstance(k, (int, float)): kgm[str(c).strip()] = k
json.dump({"font": "Terrendis, short cut coils (pestanya volums)", "jaquetes": taula, "kg_m": kgm},
          open(out_r, 'w'), ensure_ascii=False, indent=1)
print("jaquetes:", list(taula), "kg/m:", len(kgm))
