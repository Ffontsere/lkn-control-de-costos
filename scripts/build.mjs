// Construeix dist/index.html: incrusta els mòduls de src/ i les dades públiques (regles i rotllos, sense preus).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const arrel = new URL('../', import.meta.url);
const llegeix = p => readFileSync(new URL(p, arrel), 'utf8');
const moduls = ['regles', 'xarxa', 'volums', 'costos', 'fitxer', 'tarifa', 'esquema', 'planol', 'logo', 'document', 'app'].map(m =>
  `// ---- ${m}.js\n` + llegeix(`src/${m}.js`).replace(/^import .*$/gm, '').replace(/^export (?=(async )?function|const)/gm, ''));
const codi = [
  `const REGLES = ${llegeix('dades/regles-terrendis.json').trim()};`,
  `const ROTLLOS = ${llegeix('dades/rotllos.json').trim()};`,
  `const FOTOS = ${llegeix('dades/fotos-cataleg.json').trim()};`,
  ...moduls,
  'inicia();'
].join('\n');
const html = llegeix('src/index.template.html').replace('/*__CODI__*/', () => `(() => {\n'use strict';\n${codi}\n})();`);
mkdirSync(new URL('dist/', arrel), { recursive: true });
writeFileSync(new URL('dist/index.html', arrel), html);
writeFileSync(new URL('index.html', arrel), html); // GitHub Pages serveix la branca main des de l'arrel
console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} kB`);
