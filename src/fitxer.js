// Fitxer d'oferta .lknof (JSON). L'estructura és la mateixa que tindrà la fila de la futura base central.
export const ESQUEMA = 1;
const APP = 'lkn-control-de-costos';

export const OBSERVACIONS_TERRENDIS = [
  'Precios por metrajes y cantidades definidas.',
  'Única entrega. Entrega sobre tráiler.',
  'Se considera dirección de destino sin limitación de acceso para tráiler.',
  'Es responsabilidad del cliente la revisión y validación de las cantidades ofertadas.',
  'Puntos fijos: la instalación de puntos fijos adecuadamente anclados a las extremidades del sistema es obligatoria.',
  'Tapones retráctiles: para prevenir la penetración de aguas se deben usar tapones retráctiles en las extremidades no adheridas.',
  'Precios netos (€/ud.). Impuestos no incluidos. Validez de la oferta: 60 días.'
];

export function novaOferta(plantilla, defectes) {
  return {
    esquema: ESQUEMA, app: APP, plantilla,
    capcalera: { obra: '', projecte: 'Tubería preaislada', client: '', contacte: '', pressupost: '', data: new Date().toISOString().slice(0, 10),
                 observacions: [...OBSERVACIONS_TERRENDIS] },
    params: { ...defectes, transport: 0 },
    xarxa: { punts: [], trams: [] },
    manual: { edits: {}, afegides: [], esborrades: [] },
    rotllos: null,
    transport: { recollida: '9042 Desteldonk, Belgium', entrega: '', ofertes: [{ nom: 'TransMec', preu: null }, { nom: 'Salvat', preu: null }], triat: null },
    tarifa: null
  };
}

export function serialitza(oferta) {
  return JSON.stringify({ ...oferta, esquema: ESQUEMA, app: APP, desat: new Date().toISOString() }, null, 1);
}

export function llegeix(text) {
  let o;
  try { o = JSON.parse(text); } catch { throw new Error('El fitxer no és una oferta vàlida (no es pot llegir).'); }
  if (!o || o.app !== APP || !o.xarxa) throw new Error('El fitxer no és una oferta de Control de costos.');
  if (o.esquema > ESQUEMA) throw new Error('Aquesta oferta s\'ha creat amb una versió més nova de l\'eina. Actualitza la pàgina.');
  delete o.desat;
  return o;
}
