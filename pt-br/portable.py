"""Após npm run build, produz uma cópia HTML de arquivo único."""
from pathlib import Path
import base64,json,re,html
d=Path(__file__).parent/'dist'
def uri(name):
 f=d/name
 mime={'.woff2':'font/woff2','.avif':'image/avif','.svg':'image/svg+xml'}[f.suffix]
 return 'data:'+mime+';base64,'+base64.b64encode(f.read_bytes()).decode()
parts={}
for f in d.glob('*.html'):
 s=f.read_text(encoding='utf8')
 s=re.sub(r'<link rel="stylesheet" href="\./([^"]+)".*?>',lambda m:'<style>'+(d/m[1]).read_text(encoding='utf8')+'</style>',s)
 s=re.sub(r'<script defer src="\./([^"]+)"></script>',lambda m:'<script>'+(d/m[1]).read_text(encoding='utf8')+'</script>',s)
 s=re.sub(r'\./([\w-]+\.(?:woff2|avif|svg))',lambda m:uri(m[1]),s)
 s=re.sub(r'href="\./([\w-]+)\.html"',r'target="_parent" href="#\1"',s)
 s=s.replace('href="https://','target="_blank" rel="noopener" href="https://')
 if f.stem=='sobre':
  s=s.replace('./LICENSE.txt','#licenca').replace('</main>','<details id="licenca" class="page"><summary>Licenças de código e fonte</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+html.escape('\n'.join((d/p).read_text(encoding='utf8') for p in ['LICENSE.txt','FONTE.txt']))+'</pre></details></main>')
 s=s.replace('</body>',"""<script>document.addEventListener('click',e=>{const a=e.target.closest('a[target="_parent"]');if(a){e.preventDefault();parent.location.hash=a.getAttribute('href')}})</script></body>""")
 parts[f.stem]=s
data=json.dumps(parts,ensure_ascii=False).replace('<',r'\u003c')
(d.parent/'LLMs-Unplugged-Brasil.html').write_text('''<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LLMs Unplugged Brasil</title><style>body{margin:0;background:#0a0a0a}iframe{border:0;width:100%;height:100dvh;display:block}</style><iframe title="LLMs Unplugged em português"></iframe><script>const pages='''+data+''';function show(){const key=location.hash.slice(1);document.querySelector("iframe").srcdoc=Object.hasOwn(pages,key)?pages[key]:pages.index}onhashchange=show;show()</script></html>''',encoding='utf8')
