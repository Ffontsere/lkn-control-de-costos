// Geometria del plànol del client: posicions en píxels de la imatge del plànol, escala en m/px.

// Recorregut d'un tram: punt d'origen, vèrtexs intermedis i punt final. null si falta algun extrem.
export function recorregut(planol, tram) {
  const a = planol.punts[tram.de], b = planol.punts[tram.a];
  if (!a || !b) return null;
  return [a, ...(planol.rutes[tram.id] ?? []), b];
}

const distPx = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);

// Longitud real del tram sobre el plànol (m), o null si no hi ha escala o falta algun punt.
export function longitudPlanol(planol, tram) {
  const r = recorregut(planol, tram);
  if (!r || !planol.escala?.px || !planol.escala?.m) return null;
  let px = 0; for (let i = 1; i < r.length; i++) px += distPx(r[i - 1], r[i]);
  return px * planol.escala.m / planol.escala.px;
}

// On posar l'etiqueta d'un tram: al mig del segment més llarg, amb l'angle del segment (llegible, mai cap per avall).
export function llocEtiqueta(r) {
  let best = 1, max = -1;
  for (let i = 1; i < r.length; i++) { const d = distPx(r[i - 1], r[i]); if (d > max) { max = d; best = i; } }
  const [p, q] = [r[best - 1], r[best]];
  let ang = Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI;
  if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
  return { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, ang, llarg: max };
}

// Escala a partir de dos clics i la distància real entre ells.
export function escalaDe(p, q, metres) {
  const px = distPx(p, q);
  if (!(px > 0) || !(metres > 0)) throw new Error('Cal marcar dos punts diferents i una distància més gran que 0');
  return { px, m: metres };
}

export function planolBuit() {
  return { pdf: null, nom: null, pagina: 1, escala: null, punts: {}, rutes: {}, etiquetes: {}, mostraMaterial: true };
}
