// Genera dades/regles-terrendis.json a partir de les taules del catàleg Terrendis 2022 (pàg. 9, 11, 15, 17, 30, 33, 36-37).
import { writeFileSync } from 'node:fs';
const R = { 20:'0.75', 25:'0.75', 32:'1', 40:'1.25', 50:'1.5', 63:'2', 75:'2.5', 90:'3', 110:'4', 125:'4' };
const hc = d => `HC${d}/${R[d]}M`, sc = d => `SC${d}/${R[d]}M`, fp = d => `FP${R[d]}`;
const can = {};
// Calefacció individual (pàg. 9): [codi, jaqueta, d, tap protecció, tap retràctil]
[['H7525',75,25,'DEC75/25','SEC/75'],['H11025',110,25,'DEC110/25','SEC/110'],['H9032',90,32,'DEC90/32','SEC/90'],
 ['H11032',110,32,'DEC110/32','SEC/110'],['H9040',90,40,'DEC90/40','SEC/90'],['H11040',110,40,'DEC110/40','SEC/110'],
 ['H14040',140,40,'DEC140/40','SEC/140-S'],['H14050',140,50,'DEC140/50','SEC/140'],['H16050',160,50,'DEC160/50','SEC/160-S'],
 ['H14063',140,63,'DEC140/63','SEC/140'],['H16063',160,63,'DEC160/63','SEC/160'],['H16075',160,75,'DEC160/75','SEC/160'],
 ['H20075',200,75,'DEC200/75','SEC/200-S'],['H16090',160,90,'DEC160/90','SEC/160'],['H20090',200,90,'DEC200/90','SEC/200-S'],
 ['H22590',225,90,'DEC225/90','SEC/225'],['H200110',200,110,'DEC200/110','SEC/200-S'],['H225110',225,110,'DEC225/110','SEC/225'],
 ['H200125',200,125,'DEC200/125','SEC/200'],['H225125',225,125,'DEC225/125','SEC/225']]
.forEach(([c,j,d,dec,sec]) => can[c] = { tipus:'H', jaqueta:j, tubs:2, portadors:[{d, hc:hc(d), hcx:`HC${d}x${d}`, hlc:`HLC${d}x${d}`, fp:fp(d)}], dec, sec });
// Calefacció doble (pàg. 11)
[['HD14025',140,25,'DECD140/25','SECD/140'],['HD16025',160,25,'DECD160/25','SECD/160'],['HD14032',140,32,'DECD140/32','SECD/140'],
 ['HD16032',160,32,'DECD160/32','SECD/160'],['HD14040',140,40,'DECD140/40','SECD/140'],['HD16040',160,40,'DECD160/40','SECD/160'],
 ['HD16050',160,50,'DECD160/50','SECD/160'],['HD20050',200,50,'DECD200/50','SECD/200-S'],['HD20063',200,63,'DECD200/63','SECD/200'],
 ['HD22563',225,63,'DECD225/63','SECD/225'],['HD22575',225,75,'DECD225/75','SECD/225']]
.forEach(([c,j,d,dec,sec]) => { const p = {d, hc:hc(d), hcx:`HC${d}x${d}`, hlc:`HLC${d}x${d}`, fp:fp(d)}; can[c] = { tipus:'HD', jaqueta:j, tubs:1, portadors:[p, {...p}], dec, sec }; });
// Fontaneria individual (pàg. 15)
[['S7525',75,25,'DEC75/25','SEC/75'],['S9032',90,32,'DEC90/32','SEC/90'],['S14032',140,32,'DEC140/32','SEC/140-S'],
 ['S16032',160,32,'DEC160/32','SEC/160-S'],['S9040',90,40,'DEC90/40','SEC/90'],['S14040',140,40,'DEC140/40','SEC/140-S'],
 ['S16040',160,40,'DEC160/40','SEC/160-S'],['S14050',140,50,'DEC140/50','SEC/140'],['S16050',160,50,'DEC160/50','SEC/160-S'],
 ['S14063',140,63,'DEC140/63','SEC/140'],['S16063',160,63,'DEC160/63','SEC/160'],['S16075',160,75,'DEC160/75','SEC/160'],
 ['S20075',200,75,'DEC200/75','SEC/200-S'],['S16090',160,90,'DEC160/90','SEC/160'],['S20090',200,90,'DEC200/90','SEC/200-S'],
 ['S200110',200,110,'DEC200/110','SEC/200-S']]
.forEach(([c,j,d,dec,sec]) => can[c] = { tipus:'S', jaqueta:j, tubs:2, portadors:[{d, hc:sc(d), hcx:`SC${d}x${d}`, hlc:null, fp:fp(d)}], dec, sec });
// Fontaneria doble (pàg. 17): diàmetres diferents per portador
[['SD1402520',140,[25,20],'DECD140/2520','SECD/140'],['SD16025',160,[25,25],'DECD160/25','SECD/160'],
 ['SD1403225',140,[32,25],'DECD140/3225','SECD/140'],['SD1603225',160,[32,25],'DECD160/3225','SECD/160'],
 ['SD1604025',160,[40,25],'DECD160/4025','SECD/160'],['SD1605025',160,[50,25],'DECD160/5025','SECD/160'],
 ['SD1605032',160,[50,32],'DECD160/5032','SECD/160']]
.forEach(([c,j,ds,dec,sec]) => can[c] = { tipus:'SD', jaqueta:j, tubs:1, portadors:ds.map(d => ({d, hc:sc(d), hcx:`SC${d}x${d}`, hlc:null, fp:fp(d)})), dec, sec });

const regles = {
  versio: 1,
  font: 'Catàleg Terrendis Hiper Flexible ES 2022 + manual tècnic V3.0 (8.3)',
  rosques: R,
  ordre_rosques: ['0.75','1','1.25','1.5','2','2.5','3','4'],
  canonades: can,
  // Reductors existents (pàg. 33): mascle/femella
  reductors: ['RB1/0.75','RB1.25/0.75','RB1.25/1','RB1.5/0.75','RB1.5/1','RB1.5/1.25','RB2/0.75','RB2/1','RB2/1.25','RB2/1.5',
              'RB2.5/1.25','RB2.5/1.5','RB2.5/2','RB3/1','RB3/1.25','RB3/1.5','RB3/2','RB3/2.5','RB4/2','RB4/2.5','RB4/3'],
  // Kits d'aïllament (pàg. 36-37)
  kits: {
    I: { 75:'SIS90/75', 90:'SIS90/75', 110:'SIS110', 140:'SIS140', 160:'SIS160', 200:'SIS200', 225:'SIS225' },
    T: [{ max_jaqueta:140, codi:'TIK140/90' }, { max_jaqueta:225, codi:'TIK225/140' }],
    H: [{ max_jaqueta:225, codi:'HIK225/140' }],
    L: [{ max_jaqueta:225, codi:'LIK225/140' }],
    cambra: { codi:'UIC225/140', maniguets: { 110:'SSL110/125', 140:'SSL160/180', 160:'SSL160/180', 200:'SSL225/250', 225:'SSL225/250' } }
  },
  // Pesos d'accessoris en kg (pàg. 30, 36-37); la resta, desconeguts
  pesos: {
    'HC25/0.75M':0.19,'HC32/1M':0.32,'HC40/1.25M':0.55,'HC50/1.5M':0.64,'HC63/2M':1.13,'HC75/2.5M':1.68,'HC90/3M':2.59,'HC110/4M':4.05,'HC125/4M':5.16,
    'HC25x25':0.27,'HC32x32':0.44,'HC40x40':0.82,'HC50x50':0.99,'HC63x63':1.69,'HC75x75':2.64,'HC90x90':4.01,'HC110x110':6.35,'HC125x125':8.10,
    'SIS90/75':1.8,'SIS110':1.9,'SIS140':3,'SIS160':4,'SIS200':6,'SIS225':7.3,'TIK140/90':5.5,'TIK225/140':9,'HIK225/140':15,'LIK225/140':7.5,
    'UIC225/140':55,'SSL110/125':0.2,'SSL160/180':0.3,'SSL225/250':0.35
  },
  defectes: { tap_entrada: 'proteccio', valvules_branca: false, sobrant_m: 2, tram_curt_m: 1, tram_curt_long_m: 1.5,
              max_rotllo_m: 100, coef_pvp: 4.4, dto1: 60, dto1_canonada: 60, dto1_accessoris: 60, dto2: 0, marge_minim: 0.25 }
};
writeFileSync(new URL('../dades/regles-terrendis.json', import.meta.url), JSON.stringify(regles, null, 1));
console.log('canonades:', Object.keys(can).length);
