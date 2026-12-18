// Gera uma distribuição transportável para file:// e qualquer subpasta HTTP.
import {readFileSync as read,writeFileSync as write,copyFileSync as copy} from 'node:fs';
const base='../website/src/';
const text=p=>read(p,'utf8');
copy(base+'styles/common.css','dist/common.css');
copy(base+'assets/favicon.svg','dist/logo.svg');
for(const name of ['index','weighted-randomness','grid-training','sampling'])
  copy(base+'assets/images/hero-'+name+'.avif','dist/'+name+'.avif');
const font='node_modules/@fontsource-variable/public-sans/';
copy(font+'files/public-sans-latin-wght-normal.woff2','dist/public-sans.woff2');
copy(font+'LICENSE','dist/FONTE.txt');
copy('../website/LICENSE','dist/LICENSE.txt');
write('dist/simuladores.js','(()=>{\n'+text('model.mjs').replace(/^export /gm,'')+'\n'+text('app.mjs').replace(/import \{[^}]+\} from ".\/model.mjs";/,'')+'\n})();');
