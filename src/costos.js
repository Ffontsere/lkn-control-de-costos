// Cost, venda i marge d'una oferta Terrendis (com l'Excel OFERTA_Costos_04).
// Venda neta unitària = PVP × (1 − dto1) × (1 − dto2), amb PVP = coeficient × PC.
// El transport es reparteix entre les línies segons el pes de la seva venda en el total.

export function indexTarifa(tarifa) {
  return new Map((tarifa?.articles ?? []).map(a => [String(a.codi).trim().toUpperCase(), a]));
}

// linies: [{codi, qt, um, grup?, pc?, pvp?, dto1?, dto2?}]; params: {coef_pvp, dto1, dto1_canonada?, dto1_accessoris?, dto2, transport, marge_minim}
export function calculaCostos(linies, tarifa, params) {
  const idx = tarifa instanceof Map ? tarifa : indexTarifa(tarifa);
  const T = Number(params.transport) || 0;
  const ls = linies.map(l => {
    const a = idx.get(String(l.codi).trim().toUpperCase());
    const pc = l.pc != null && l.pc !== '' ? Number(l.pc) : (a?.pc ?? 0);
    const pvp = l.pvp != null && l.pvp !== '' ? Number(l.pvp) : pc * params.coef_pvp;
    // Dto. 1 per defecte: un per a la canonada (ML) i un altre per als accessoris; si no n'hi ha, el general
    const dto1Def = l.um === 'ML' ? (params.dto1_canonada ?? params.dto1) : (params.dto1_accessoris ?? params.dto1);
    const dto1 = l.dto1 != null && l.dto1 !== '' ? Number(l.dto1) : dto1Def;
    const dto2 = l.dto2 != null && l.dto2 !== '' ? Number(l.dto2) : params.dto2;
    const venda = pvp * (1 - dto1 / 100) * (1 - dto2 / 100);
    const qt = Number(l.qt) || 0;
    return { ...l, qt, desc: l.desc ?? a?.desc ?? '', pf: a?.pf ?? null, pc, pvp, dto1, dto2, venda, vendaTotal: venda * qt,
             senseTarifa: !a && (l.pc == null || l.pc === '') };
  });
  const vendaTotal = ls.reduce((s, l) => s + l.vendaTotal, 0);
  for (const l of ls) {
    l.transport = vendaTotal ? T * l.vendaTotal / vendaTotal : 0;
    l.costTotal = l.pc * l.qt + l.transport;
    l.cost = l.qt ? l.costTotal / l.qt : l.pc;
    l.marge = l.vendaTotal ? 1 - l.costTotal / l.vendaTotal : 0;
    l.margeBaix = l.vendaTotal > 0 && l.marge < params.marge_minim;
  }
  const suma = (f, k) => ls.filter(f).reduce((s, l) => s + l[k], 0);
  const marge = f => { const v = suma(f, 'vendaTotal'); return v ? 1 - suma(f, 'costTotal') / v : 0; };
  const esTub = l => l.um === 'ML';
  const cost = suma(() => true, 'costTotal');
  return {
    linies: ls,
    totals: {
      venda: vendaTotal, costMaterial: cost - T, transport: T, cost, guany: vendaTotal - cost,
      marge: vendaTotal ? 1 - cost / vendaTotal : 0,
      margeCanonada: marge(esTub), margeAccessoris: marge(l => !esTub(l)),
      senseTarifa: ls.filter(l => l.senseTarifa).length,
      margeBaix: ls.filter(l => l.margeBaix).length
    }
  };
}
