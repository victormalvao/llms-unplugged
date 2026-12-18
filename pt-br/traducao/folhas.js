(() => {
  const get = id => document.getElementById(id + '-folhas');
  const source = get('texto'), count = get('total'), preview = get('previa');
  const print = get('imprimir'), status = get('aviso');
  function clear(message) {
    preview.replaceChildren();
    print.disabled = true;
    status.textContent = message;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function generate() {
    const tokens = source.value.normalize('NFC').match(/[\p{L}\p{M}\p{N}]+(?:[-’'][\p{L}\p{M}\p{N}]+)*|[^\s]/gu) || [];
    const n = count.valueAsNumber;
    if (!count.validity.valid || tokens.length < n) return clear('Escolha de 2 a 500 folhas e inclua pelo menos um token por folha.');
    if (tokens.length > 36*n || tokens.some(t => [...t].length > 16))
      return clear('Para caber no papel, use até 36 pares por folha e palavras de até 16 caracteres. Aumente a quantidade de folhas ou ajuste o texto.');
    const groups = new Map();
    tokens.forEach((word,i) => {
      if (!groups.has(word)) groups.set(word, []);
      groups.get(word).push(tokens[(i+1)%tokens.length]);
    });
    const sheets = Array.from({length:n},()=>[]);
    let pos = 0;
    // Cada grupo ocupa folhas consecutivas antes de repetir uma delas.
    shuffle([...groups]).forEach(([word,next],color) => {
      for (const term of shuffle(next)) sheets[pos++ % n].push([word,term,color%5]);
    });
    preview.replaceChildren();
    sheets.forEach((pairs,i) => {
      const page = document.createElement('section');
      page.className = 'folha';
      const title = document.createElement('h3');
      title.textContent = 'Folhas de busca · '+(i+1)+' de '+n;
      const hint = document.createElement('p');
      hint.textContent = 'Procure o termo em destaque. Levante a mão e, se for sua vez, leia o que vem depois da seta.';
      const grid = document.createElement('div');
      grid.className = 'pares';
      for (const [word,term,color] of shuffle(pairs)) {
        const pair = document.createElement('div');
        const mark = document.createElement('strong');
        mark.style.borderColor = ['#d38c1c','#358ac0','#c95779','#439876','#986ac4'][color];
        mark.textContent = word;
        pair.append(mark,' → '+term);
        grid.append(pair);
      }
      const credit = document.createElement('small');
      credit.textContent = 'LLMs Unplugged · Ben Swift / ANU · CC BY-SA 4.0 · Adaptação brasileira · UNIRIO';
      page.append(title,hint,grid,credit);
      preview.append(page);
    });
    status.textContent = tokens.length+' pares em '+n+' folhas. '+([...groups.values()].some(a=>a.length>n) ?
      'Há termos repetidos na mesma folha. Sorteie as ocorrências para manter as proporções.' : 'Cada termo em destaque aparece no máximo uma vez por folha.');
    print.disabled = false;
  }
  for (const input of [source,count]) input.oninput = () => clear('Gere as folhas novamente após editar.');
  get('gerar').onclick = generate;
  print.onclick = () => {
    const win = window.open('','_blank');
    if (!win) {status.textContent = 'Permita a abertura da janela de impressão e tente novamente.';return;}
    win.document.title = 'Folhas de busca';
    const style = win.document.createElement('style');
    style.textContent = '@page{size:A4;margin:14mm}body{margin:0;font:12pt sans-serif}section+section{break-before:page}h3{margin:0}.pares{display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin:6mm 0;font:11pt monospace}.pares div{white-space:nowrap}strong{display:inline-block;border:2px solid;padding:1.4mm}small{font:10pt sans-serif}';
    win.document.head.append(style);
    win.document.body.append(preview.cloneNode(true));
    win.focus();
    win.print();
  };
  generate();
})();
