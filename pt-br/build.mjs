// Base oficial preservada. Aplique o idioma somente na cópia de compilação.
import {cpSync,rmSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
const read=f=>readFileSync(f,'utf8'), write=(f,s)=>writeFileSync(f,s);
const original='../llms-original/website', root='.br';
const copy=(a,b)=>cpSync(a,b,{recursive:true});
const edit=(file,fn)=>write(root+'/'+file,fn(read(root+'/'+file)));
const run=(...args)=>execFileSync(process.execPath,[resolve('node_modules/pnpm/bin/pnpm.cjs'),...args],{cwd:root,stdio:'inherit',env:{...process.env,CI:'true',ASTRO_TELEMETRY_DISABLED:'1'}});
mkdirSync(root,{recursive:true});
for(const f of ['package.json','pnpm-lock.yaml','pnpm-workspace.yaml','tsconfig.json','pagefind.yml']) copy(original+'/'+f,root+'/'+f);
// O plugin de marca vem do GitLab da ANU. Usamos o próprio CSS publicado
// em /modules/ e dispensamos o pacote dos slides institucionais.
edit('package.json',s=>{const pkg=JSON.parse(s);delete pkg.dependencies['astro-theme-anu'];return JSON.stringify(pkg)});
edit('pnpm-lock.yaml',s=>s.replace(/^      astro-theme-anu:\n(?:        .*\n)+/gm,'').replace(/^  astro-theme-anu@[^\n]+\n(?:    .*\n|\n)*/gm,''));
run('install','--frozen-lockfile','--prod=false');
for(const name of ['src','public','dist'])rmSync(root+'/'+name,{recursive:true,force:true});
copy(original+'/src',root+'/src');
for(const name of ['pages','content/modules','decks'])rmSync(root+'/src/'+name,{recursive:true,force:true});
for(const name of ['pages/modules','content/modules'])mkdirSync(root+'/src/'+name,{recursive:true});
for(const name of ['404.astro','index.astro','modules/index.astro','modules/[...slug].astro','about.mdx'])copy(original+'/src/pages/'+name,root+'/src/pages/'+name);
copy('traducao/astro.config.ts',root+'/astro.config.ts');
copy('traducao/anu.css',root+'/src/styles/anu.css');
mkdirSync(root+'/public',{recursive:true}); for(const f of ['sim.css','sorteio.js']) copy('public/'+f,root+'/public/'+f);
copy('node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2',root+'/public/public-sans.woff2');
copy('node_modules/@fontsource-variable/public-sans/LICENSE',root+'/public/FONTE.txt');
copy(original+'/LICENSE',root+'/public/LICENSE.txt');
write(root+'/public/simuladores.js','(()=>{\n'+read('model.mjs').replace(/^export /gm,'')+'\n'+read('app.mjs').replace(/import \{[^}]+\} from ".\/model.mjs";/,'')+'\n})();');
edit('src/styles/global.css',s=>s+'\n@font-face{font-family:"Public Sans";src:url("/public-sans.woff2");font-weight:100 900;font-display:swap}\n');
edit('src/components/CommonHead.astro',s=>s.replace(/<link rel="alternate".*?\/>/,''));
edit('src/layouts/BaseLayout.astro',s=>s.replace(/Hands-on teaching resources.*?required\./,'Atividades em português para entender modelos de linguagem com papel e lápis.'));
edit('src/site-config.ts',s=>s.replace(/  links: \[[\s\S]*?\],/,read('traducao/menu.txt')).split('  return [')[0]+`  return [
'LLMs Unplugged · <a href="https://benswift.me">Ben Swift</a>, <a href="https://cybernetics.anu.edu.au/cybernetic-studio/">Cybernetic Studio</a>, ANU School of Cybernetics.',
'<a href="/about/">Adaptação brasileira e créditos</a> · <a href="https://www.llmsunplugged.org/">Site original em inglês</a> · <a href="https://github.com/victormalvao/llms-unplugged/tree/mvp-pt-br/pt-br">Código-fonte</a>'
];}
`);
edit('src/pages/404.astro',s=>s.replace('Page not found','Página não encontrada').replaceAll("The page you're looking for doesn't exist.",'Não encontramos esta página.').replace('Back to homepage','Voltar ao início').replace(/<script>[\s\S]*?<\/script>/,''));
write(root+'/src/pages/index.astro',`---
import Catalogo from "./modules/index.astro";
---
<Catalogo />`);
const externas=JSON.parse(read('traducao/externas.json'));
edit('src/components/CardList.astro',s=>s
 .replace('const { modules: filterSlugs', 'const externas = '+JSON.stringify(externas)+';\nconst { modules: filterSlugs')
 .replace('{cards.map((module)',`{[
    ...cards.map(({id,data}) => ({id,data,base:""})),
    ...externas.filter(item=>item.topic===topic).map(data=>({id:data.id,data,base:"https://www.llmsunplugged.org"}))
  ].sort((a,b)=>a.data.order-b.data.order).map((module)`)
 .replace('href={`/modules/', 'href={module.base + `/modules/')
 .replace('title={module.data.title}', 'title={module.data.title + (module.base ? " (EN)" : "")}'));
edit('src/pages/modules/index.astro',s=>s.replace(/<PageLayout[\s\S]*?(?=<h2 id="fundamentals")/,read('traducao/catalogo.html'))
 .replace('>Fundamentals<','>Fundamentos<').replace('>Extensions<','>Extensões<')
 .replace(/These can be done[\s\S]*?work\./,'Depois dos fundamentos, faça as extensões na ordem que preferir. Cada uma explora um aspecto diferente dos modelos de linguagem atuais.'));
edit('src/lib/topics.ts',s=>s.split('export const topicLabels')[0]+read('traducao/temas.ts'));
edit('src/lib/modules.ts',s=>s.replace('"Fundamentals"','"Fundamentos"').replace('"Extensions"','"Extensões"'));
// O menu e o catálogo usam as mesmas atividades externas, na ordem de cada tema.
edit('src/lib/modules.ts',s=>s
 .replace('modules: Module[];', 'modules: Array<{id:string; data:{title:string}; base?:string}>;')
 .replace('const inTopic = (t: Topic) => listed.filter((m) => m.data.topic === t);',
  'const externas = '+JSON.stringify(externas)+';\n'+
  `const inTopic = (t: Topic) => [
    ...listed.filter(m=>m.data.topic===t),
    ...externas.filter(m=>m.topic===t).map(m=>({id:m.id,base:"https://www.llmsunplugged.org",data:{...m,title:m.title+" (EN)"}}))
  ].sort((a,b)=>a.data.order-b.data.order);`));
edit('src/lib/module-sidebar.ts',s=>s.replace('href: `/modules/', 'href: (module.base ?? "") + `/modules/'));
edit('src/pages/modules/[...slug].astro',s=>s.replace('usedIn={usedIn}','usedIn={[]}'));
for(const path of ['src/layouts/ModuleLayout.astro','src/components/CardList.astro'])
 edit(path,s=>s.replace(/bases.join\(", "\)/g,'bases.map(b => ({grid:"tabela",cutouts:"cartões",dice:"dado ou papéis numerados",sheets:"folhas de busca",booklet:"livreto"})[b]).join(", ")').replace('sidebarLabel="Activities"','sidebarLabel="Atividades"').replace('>Audience<','>Público<').replace('>Runs on<','>Materiais<').replace('>Duration<','>Duração<').replace('Key idea:','Ideia central:').replace('<CommonHead noindex={noindex} />','<CommonHead noindex={noindex} /><link rel="stylesheet" href="/sim.css" /><link rel="stylesheet" href="/simuladores.css" /><link rel="stylesheet" href="/barra.css" /><script is:inline defer src="/barra.js"></script>'));
edit('src/layouts/ModuleLayout.astro',s=>s.replace('<slot />','<slot /><script is:inline defer src={currentPath.endsWith("/generation/")?"/sorteio.js":currentPath.endsWith("/search-sheets/")?"/folhas.js":"/simuladores.js"}></script>'));
copy('traducao/simuladores.css' ,root+'/public/simuladores.css');
for (const file of ['barra.css','barra.js','folhas.js']) copy('traducao/'+file, root+'/public/'+file);
edit('src/pages/about.mdx',s=>s.replace(/title: About[\s\S]*?---/,'title: Sobre e créditos\ndescription: Contribuições para a versão em português do Brasil.\n---').replace('# About','# Sobre e créditos').replace(/_LLMs Unplugged_ is[\s\S]*/,read('traducao/creditos.md')));
const atividades = {
 training:'treinamento',generation:'sorteio','search-sheets':'search-sheets','pretrained-generation':'pretrained-generation',
 'more-context':'more-context','agentic-ai':'agentic-ai',sampling:'amostragem',
 'fine-tuning':'fine-tuning','in-context-learning':'in-context-learning','word-embeddings':'word-embeddings'
};
const ids=Object.keys(atividades);
for(const [id,name] of Object.entries(atividades)){
 const lesson=read('src/textos/'+name+'.html');
 const meta=read('traducao/'+id+'.mdx');
 const discente=meta.match(/^discente: (.+)$/m)?.[1];
 if(!discente || !/^[\p{L} .’-]+$/u.test(discente)) throw new Error('Confira o nome do discente em '+id);
 const nota=id==='generation' ? '<p>O crédito se refere ao sorteio ponderado e ao exemplo dos sorvetes. A geração de texto com Bia é um complemento da versão brasileira.</p>' : '';
 const credito=`<footer class="credito-discente" id="autoria" aria-label="Créditos da atividade">
  <strong>Tradução e adaptação</strong>
  <span>${discente}</span>
  ${nota}
  <a href="/about/">Créditos e fontes do projeto</a>
 </footer>`;
 const next=ids[ids.indexOf(id)+1];
 const link=next?'[Próxima atividade →](/modules/'+next+'/)':'[Voltar ao catálogo](/modules/)';
 write(root+'/src/content/modules/'+id+'.mdx',meta+'\n\n<div class="lesson" set:html={'+JSON.stringify(lesson+credito)+'} />\n\n'+link+'\n');
}
run('run','build');
rmSync('dist',{recursive:true,force:true});
copy(root+'/dist','dist');
const aliases={atividades:'modules',treinamento:'modules/training',sorteio:'modules/generation',amostragem:'modules/sampling',sobre:'about',lora:'modules/fine-tuning'};
const antigas={'weighted-randomness':'generation','in-context-memory':'in-context-learning#memoria','induction-heads':'in-context-learning#inducao',lora:'fine-tuning'};
function redirect(file,dest){
 const [path,anchor]=dest.split('#');
 const url='/'+path+'/';
 write('dist/'+file,'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>LLMs Unplugged</title><script>location.replace("'+url+'"+(location.hash||"'+(anchor?'#'+anchor:'')+'"))</script><a href="'+url+'">Continuar</a></html>');
}
for(const [key,url] of Object.entries(aliases))redirect(key+'.html',url);
for(const [key,url] of Object.entries(antigas)){
 mkdirSync('dist/modules/'+key,{recursive:true});
 redirect('modules/'+key+'/index.html','modules/'+url);
}
const sha=process.env.RENDER_GIT_COMMIT || process.env.GITHUB_SHA || 'local';
write('dist/versao.json',JSON.stringify({commit:sha}));
for(const file of ids){
 const path='dist/modules/'+file+'/index.html';
 const page=read(path).replace(/<title>([^<|]+)<\/title>/,'<title>$1 | LLMs Unplugged</title>');
 if(!page.includes(' | LLMs Unplugged</title>') || page.includes('adolescentes e adultos')) throw Error('Revise título e público de '+file);
 write(path,page);
 const marks=['lang="pt-BR"','class="at-sidebar"','id="materiais"','/about/'];
 if(page.includes('href="#simulador"')) marks.push('id="simulador"');
 for(const mark of marks) if(!page.includes(mark))throw Error(file+' sem '+mark);
 if(page.includes('id="simulador"') && page.indexOf('id="materiais"')>page.indexOf('id="simulador"'))throw Error('Ordem da atividade: '+file);
}
for(const path of ['dist/index.html','dist/modules/index.html']){
 const html=read(path);
 if(/href="https:\/\/www\.llmsunplugged\.org\/modules\/(training|generation)\/"/.test(html)) throw Error('Use links locais para os fundamentos');
 const links=[...ids.map(id=>'/modules/'+id+'/'),...externas.map(({id})=>'https://www.llmsunplugged.org/modules/'+id+'/')];
 const cards=html.match(/<a [^>]*class="at-card"[^>]*>/g)||[];
 if(cards.length!==links.length || links.some(url=>!cards.some(card=>card.includes('href="'+url+'"')))) throw Error('Confira os cards em '+path);
}

const catalogLinks = [...read('dist/modules/index.html').matchAll(/class="at-card" href="([^"]+)"/g)].map(m=>m[1]);
for(const id of ids){
 const nav=read('dist/modules/'+id+'/index.html').split('class="at-sidebar"')[1].split('</nav>')[0];
 const links=[...nav.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
 if(!nav.includes('>Fundamentos<') || !nav.includes('>Extensões<') || !catalogLinks.length || links.join('|')!==catalogLinks.join('|')) throw Error('Confira a barra lateral de '+id);
}
