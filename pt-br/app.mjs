// Simuladores educacionais locais. Nenhum texto é enviado à rede.
import {
  lookupSentence, vectorDistance, DEFAULT_TEXT, ADAPTATION_TEXT, tokenize, getVocabulary, buildModel, getRow,
  temperatureWeights, filterOptions, chooseWeighted, combineModels, formatOutput,
} from "./model.mjs";

let nextId = 0;
const numberFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const percent = (value) => new Intl.NumberFormat("pt-BR", {
  style: "percent", maximumFractionDigits: 1,
}).format(value);
const fmt = (value) => numberFormat.format(value);

function element(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value == null) continue;
    if (name === "class") node.className = value;
    else if (name === "onClick") node.addEventListener("click", value);
    else if (["disabled", "hidden", "checked"].includes(name)) node[name] = Boolean(value);
    else node.setAttribute(name, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child == null) continue;
    node.append(typeof child === "object" ? child : document.createTextNode(String(child)));
  }
  return node;
}

function button(text, callback, primary = false) {
  return element("button", {
    type: "button", class: primary ? "sim-button primary" : "sim-button", onClick: callback,
  }, text);
}

function control(label, input, hint = "") {
  input.id = input.id || `sim-field-${++nextId}`;
  const children = [element("label", { for: input.id }, label), input];
  if (hint) {
    const hintId = `${input.id}-hint`;
    input.setAttribute("aria-describedby", hintId);
    children.push(element("small", { id: hintId, class: "sim-hint" }, hint));
  }
  return element("div", { class: "sim-field" }, children);
}

function textarea(value, rows = 4) {
  const node = element("textarea", { rows, spellcheck: false, maxlength: 5000 });
  node.value = value;
  return node;
}

function select(values, selected) {
  const node = element("select");
  setOptions(node, values, selected);
  return node;
}

function setOptions(node, values, selected = "") {
  const options = values.map((item) => {
    const [value, label] = Array.isArray(item) ? item : [item, item];
    return element("option", { value }, label);
  });
  node.replaceChildren(...options);
  if (options.some((option) => option.value === selected)) node.value = selected;
}

function textStatus(className = "sim-status") {
  return element("p", { class: className, role: "status", "aria-live": "polite", "aria-atomic": "true" });
}

function showStatus(target, text, error = false) {
  target.textContent = text;
  target.classList.toggle("sim-error", error);
}

function table(headers, rows, caption) {
  const head = element("thead", {}, element("tr", {},
    headers.map((title) => element("th", { scope: "col" }, title))
  ));
  const body = element("tbody", {}, rows.map((row) => element("tr", {},
    row.map((cell, index) => {
      const tag = index === 0 ? "th" : "td";
      return element(tag, index === 0 ? { scope: "row" } : {}, cell);
    })
  )));
  const result = element("table", {}, element("caption", {}, caption), head, body);
  return element("div", { class: "sim-table-wrap", tabindex: "0", role: "region",
    "aria-label": caption }, result);
}

function probabilityCell(value) {
  const fill = element("span", { class: "sim-prob-fill", "aria-hidden": "true" });
  fill.style.width = `${Math.max(0, Math.min(100, value * 100))}%`;
  return element("div", { class: "sim-prob" },
    element("span", { class: "sim-prob-number" }, percent(value)),
    element("span", { class: "sim-prob-track", "aria-hidden": "true" }, fill));
}

function rowMap(options) {
  return new Map(options.map(({ word, count }) => [word, count]));
}
function totalCount(options) {
  return options.reduce((acc, option) => acc + option.count, 0);
}

function eligiblePrefixes(model) {
  return Array.from(model.keys()).filter((word) => totalCount(getRow(model, word)) > 0);
}
function renderOutput(target, content) {
  target.replaceChildren(element("span", { class: "sim-output-label" }, "Resultado"),
    element("p", {}, content));
}

// Uma matriz enorme é ilegível e pode travar a interface em dispositivos simples.
function validateText(text, matrixLimit = false) {
  const tokens = tokenize(text);
  if (tokens.length < 2) throw new Error("Informe pelo menos dois tokens para formar um bigrama.");
  if (tokens.length > 500) throw new Error("Use no máximo 500 tokens por experiência.");
  if (matrixLimit && getVocabulary(tokens).length > 32) {
    throw new Error("Use até 32 tokens diferentes para que a tabela fique legível.");
  }
  return tokens;
}
function errorMessage(error) {
  return typeof error?.message === "string" ? error.message : "Não foi possível processar o texto.";
}

function training(root) {
  const input = textarea(DEFAULT_TEXT);
  const mode = select([["grid","Tabela de bigramas"],["cards","Cartões para recortar"]], "grid");
  const status = textStatus();
  const current = element("div", { class: "sim-current", "aria-live": "polite" });
  const tokenList = element("div", { class: "sim-tokens", "aria-label": "Texto separado em tokens" });
  const display = element("div", { class: "sim-display" });
  let tokens = [], step = 0;

  const previous = button("Voltar", () => { if (step > 0) { step--; render(); } });
  const advance = button("Avançar um par", () => {
    if (step < tokens.length - 1) { step++; render(); }
  }, true);
  const all = button("Ver tudo", () => { step = Math.max(0, tokens.length - 1); render(); });
  const reset = button("Zerar contagens", () => { step = 0; render(); });
  const print = button("Imprimir todos os cartões", () => {
    if (tokens.length < 2) return;
    mode.value = "cards";
    step = tokens.length - 1;
    render();
    // O layout de impressão isola a lista de cartões.
    window.print();
  });
  root.append(
    element("h2", { class: "sim-heading" }, "Experimente: treine o modelo"),
    element("p", { class: "sim-intro" }, "Conte um par por vez ou veja o modelo completo. A vírgula, o ponto e os acentos fazem parte da atividade."),
    control("Texto de treinamento", input, "Experimente o exemplo da lição ou digite seu próprio texto."),
    control("Representação", mode),
    element("div", { class: "sim-actions" }, previous, advance, all, reset, print),
    status, current, tokenList, display,
  );

  function render() {
    const total = Math.max(0, tokens.length - 1);
    previous.disabled = step === 0;
    advance.disabled = step >= total;
    all.disabled = step >= total;
    reset.disabled = step === 0;
    print.disabled = total === 0;

    current.replaceChildren(
      element("strong", {}, `${step} de ${total} pares contados`),
      element("progress", { value: step, max: Math.max(1, total), "aria-label": "Pares contados" }),
      element("span", {}, step > 0
        ? `Último par: ${tokens[step - 1]} → ${tokens[step]}`
        : "Avance para contar o primeiro par.")
    );

    tokenList.replaceChildren(...tokens.map((token, index) =>
      element("span", { class: `sim-token${step > 0 && (index === step - 1 || index === step) ? " active" : ""}` }, token)
    ));

    if (tokens.length < 2) {
      display.replaceChildren();
      return;
    }
    if (mode.value === "cards") {
      const printArea = element("section", { class: "sim-printable" },
        element("h3", {}, "Cartões de bigramas"),
        element("p", { class: "sim-hint" }, "Cada cartão representa um par. Cartões repetidos devem continuar na coleção."));
      const cards = element("div", { class: "sim-card-grid" });
      for (let i = 0; i < step; i++) {
        cards.append(element("div", { class: "sim-bigram-card" },
          element("span", {}, tokens[i]), element("span", { class: "sim-arrow", "aria-label": "seguido por" }, "→"),
          element("strong", {}, tokens[i + 1])));
      }
      if (!step) cards.append(element("p", {}, "Nenhum cartão criado ainda."));
      printArea.append(cards);
      display.replaceChildren(printArea);
    } else {
      const vocab = getVocabulary(tokens);
      const model = buildModel(tokens, step);
      const rows = vocab.map((word) => {
        const options = rowMap(getRow(model, word));
        return [word, ...vocab.map((target) => {
          const count = options.get(target) || 0;
          const active = step > 0 && tokens[step - 1] === word && tokens[step] === target;
          return element("span", { class: active ? "sim-cell active" : count ? "sim-cell counted" : "sim-cell empty" }, count);
        })];
      });
      display.replaceChildren(
        table(["Atual ↓ / Próximo →", ...vocab], rows, "Contagem de bigramas"),
        element("p", { class: "sim-hint" }, "As linhas indicam o token anterior; as colunas, o token seguinte. Zero indica ausência do par.")
      );
    }
  }

  function update(resetStep = true) {
    try {
      tokens = validateText(input.value, true);
      if (resetStep) step = 0;
      showStatus(status, `${tokens.length} tokens identificados. ${tokens.length - 1} pares possíveis.`);
    } catch (error) {
      tokens = []; step = 0;
      showStatus(status, errorMessage(error), true);
    }
    render();
  }
  input.addEventListener("input", () => update());
  mode.addEventListener("change", render);
  update();
}

function sampling(root) {
  const corpus = textarea(DEFAULT_TEXT);
  const prefix = select([], "");
  const temp = select([["1","1 — original"],["2","2 — mais uniforme"],["4","4 — mais uniforme"]], "1");
  const strategy = select([
    ["normal","Sorteio ponderado"],["greedy","Mais provável (greedy)"],
    ["top-k","Top-k"],["least","Menos provável"],
  ], "normal");
  const k = element("input", { type: "number", min: 1, max: 32, value: 2, step: 1 });
  const kField = control("Quantidade de opções (k)", k,
    "Se houver empate no limite, as opções empatadas também entram.");
  const status = textStatus();
  const distribution = element("div", { class: "sim-display" });
  const output = element("div", { class: "sim-output", role: "status", "aria-live": "polite" });
  let model = new Map();
  let log = [];

  function options(word) {
    const original = getRow(model, word);
    const transformed = temperatureWeights(original, Number(temp.value));
    const rawK = Number(k.value);
    const safeK = Number.isFinite(rawK) ? Math.min(32, Math.max(1, Math.trunc(rawK))) : 1;
    const chosen = filterOptions(transformed, strategy.value, safeK);
    return { original, transformed, chosen };
  }

  const draw = button("Sortear próximo token", () => {
    const selected = chooseWeighted(options(prefix.value).chosen);
    if (selected == null) { renderOutput(output, "Não há continuação disponível."); return; }
    log.push(`${prefix.value} → ${selected}`);
    if (log.length > 10) log.shift();
    renderOutput(output, log.join(" · "));
  }, true);
  const sentence = button("Gerar frase a partir do token", () => {
    if (!prefix.value) return;
    const words = [prefix.value];
    for (let i = 0; i < 9 && ![ "." ].includes(words.at(-1)); i++) {
      const chosen = chooseWeighted(options(words.at(-1)).chosen);
      if (chosen == null) break;
      words.push(chosen);
    }
    renderOutput(output, formatOutput(words));
  });
  const clear = button("Limpar resultados", () => { log = []; renderOutput(output, "Faça um sorteio para ver o resultado."); });

  root.append(
    element("h2", { class: "sim-heading" }, "Experimente: escolha o próximo token"),
    element("p", { class: "sim-intro" }, "Escolha uma temperatura e uma estratégia para ver os pesos e as probabilidades antes do sorteio. Selecione bia para gerar uma frase completa. Esta é a aproximação com contagens explicada na lição, não o cálculo neuronal de um LLM."),
    control("Texto de treinamento", corpus),
    element("div", { class: "sim-controls" },
      control("Token anterior", prefix), control("Temperatura", temp),
      control("Estratégia de seleção", strategy), kField),
    status, distribution,
    element("div", { class: "sim-actions" }, draw, sentence, clear),
    output,
  );

  function render() {
    kField.hidden = strategy.value !== "top-k";
    const { original, transformed, chosen } = options(prefix.value);
    draw.disabled = !chosen.length;
    sentence.disabled = !chosen.length;
    if (!original.length) {
      distribution.replaceChildren(element("p", {}, "Nenhuma continuação para exibir."));
      return;
    }
    const scaled = rowMap(transformed), allowed = rowMap(chosen), total = totalCount(chosen);
    distribution.replaceChildren(table(
      ["Próximo token", "Contagem", "Após temperatura", "Chance de sorteio"],
      original.map(({ word, count }) => [
        word, fmt(count), fmt(scaled.get(word) || 0),
        probabilityCell(total > 0 ? (allowed.get(word) || 0) / total : 0),
      ]),
      `Distribuição depois de ${prefix.value}`
    ));
  }

  function updateCorpus() {
    try {
      const tokens = validateText(corpus.value);
      model = buildModel(tokens);
      const prefixes = eligiblePrefixes(model);
      setOptions(prefix, prefixes, prefixes.includes(prefix.value) ? prefix.value : "joga");
      showStatus(status, `${tokens.length} tokens. O modelo está pronto.`);
    } catch (error) {
      model = new Map();
      setOptions(prefix, []);
      showStatus(status, errorMessage(error), true);
    }
    log = [];
    renderOutput(output, "Faça um sorteio para ver o resultado.");
    render();
  }

  function updateConditions() {
    log = [];
    renderOutput(output, "Faça um sorteio para ver o resultado.");
    render();
  }

  corpus.addEventListener("input", updateCorpus);
  for (const item of [prefix, temp, strategy]) item.addEventListener("change", updateConditions);
  k.addEventListener("input", updateConditions);
  updateCorpus();
}

function lora(root) {
  const baseInput = textarea(DEFAULT_TEXT);
  const layerInput = textarea(ADAPTATION_TEXT, 3);
  const prefix = select([], "");
  const alpha = select([
    ["0", "0 — modelo-base"], ["0.5", "0,5 — meia intensidade"],
    ["1", "1 — adaptação original"], ["2", "2 — intensidade dobrada"],
  ], "1");
  const status = textStatus();
  const distribution = element("div", { class: "sim-display" });
  const output = element("div", { class: "sim-output", role: "status", "aria-live": "polite" });
  let base = new Map(), layer = new Map(), combined = new Map();

  const draw = button("Sortear próximo token", () => {
    const next = chooseWeighted(getRow(combined, prefix.value));
    renderOutput(output, next == null ? "Sem opção de continuação neste modelo." : `${prefix.value} → ${next}`);
  }, true);
  const reset = button("Restaurar textos e peso", () => {
    baseInput.value = DEFAULT_TEXT;
    layerInput.value = ADAPTATION_TEXT;
    alpha.value = "1";
    updateModels("joga");
  });

  root.append(
    element("h2", { class: "sim-heading" }, "Experimente: adapte o modelo"),
    element("p", { class: "sim-intro" }, "O modelo-base permanece separado da camada. Altere a intensidade da camada e compare as contagens. Esta atividade ilustra a ideia de adaptação; não executa a fatoração de matrizes de LoRA."),
    element("div", { class: "sim-controls sim-corpora" },
      control("Texto do modelo-base", baseInput), control("Texto de adaptação", layerInput)),
    element("div", { class: "sim-controls" },
      control("Token anterior", prefix), control("Intensidade da adaptação", alpha)),
    status, distribution,
    element("div", { class: "sim-actions" }, draw, reset), output,
  );

  function render() {
    const word = prefix.value;
    const baseRow = getRow(base, word);
    const layerRow = getRow(layer, word);
    const sumRow = getRow(combined, word);
    const options = Array.from(new Set([...baseRow, ...layerRow, ...sumRow].map(item => item.word)));
    const bm = rowMap(baseRow), lm = rowMap(layerRow), sm = rowMap(sumRow);
    const totalBase = totalCount(baseRow), total = totalCount(sumRow);
    draw.disabled = !sumRow.some(item => item.count > 0);
    if (!options.length) {
      distribution.replaceChildren(element("p", {}, "Nenhuma continuação para exibir."));
      return;
    }
    distribution.replaceChildren(
      table(["Próximo token", "Base", "Camada", "Combinado", "Chance antes", "Chance depois"],
        options.map(next => [
          next, fmt(bm.get(next) || 0), fmt(lm.get(next) || 0),
          fmt(sm.get(next) || 0),
          probabilityCell(totalBase > 0 ? (bm.get(next) || 0) / totalBase : 0),
          probabilityCell(total > 0 ? (sm.get(next) || 0) / total : 0),
        ]), `Base + ${fmt(Number(alpha.value))} × camada: ${word}`),
      element("p", { class: "sim-hint" }, total
        ? "As probabilidades correspondem ao peso combinado de cada alternativa dividido pelo peso total."
        : "A intensidade zero exclui as continuações que existem apenas na camada.")
    );
  }

  function combine(selected) {
    combined = combineModels(base, layer, Number(alpha.value));
    const prefixes = Array.from(new Set([...eligiblePrefixes(base), ...eligiblePrefixes(layer)]));
    setOptions(prefix, prefixes, selected || prefix.value || "joga");
    renderOutput(output, "Faça um sorteio para ver o resultado.");
    render();
  }

  function updateModels(selected = "") {
    try {
      const baseTokens = validateText(baseInput.value);
      const layerTokens = validateText(layerInput.value);
      base = buildModel(baseTokens);
      layer = buildModel(layerTokens);
      showStatus(status, `${baseTokens.length - 1} pares na base e ${layerTokens.length - 1} na camada.`);
    } catch (error) {
      base = new Map(); layer = new Map(); combined = new Map();
      showStatus(status, errorMessage(error), true);
    }
    combine(selected);
  }

  baseInput.addEventListener("input", () => updateModels());
  layerInput.addEventListener("input", () => updateModels());
  alpha.addEventListener("change", () => combine());
  prefix.addEventListener("change", () => {
    renderOutput(output, "Faça um sorteio para ver o resultado."); render();
  });
  updateModels("joga");
}

function pretrained(root) {
  const numbers = n => Array.from({length:n},(_,i)=>String(i).padStart(n===100?2:1,'0'));
  const pair = select(numbers(100),'58'), digit = select(numbers(10),'6');
  const out = element('div',{class:'sim-output',role:'status'});
  function render(){
    const {animal,verb,sentence}=lookupSentence(Number(pair.value),Number(digit.value));
    out.replaceChildren(element('p',{},pair.value+' → '+animal+' · '+digit.value+' → '+verb),
      element('strong',{},sentence));
  }
  pair.onchange=digit.onchange=render;
  root.append(element('h2',{class:'sim-heading'},'Consulte o modelo pronto'),
    element('p',{},'Reproduza os números de sua dupla ou sorteie uma nova sequência.'),
    element('div',{class:'sim-controls'},control('Primeiro sorteio (00 a 99)',pair),control('Segundo sorteio (0 a 9)',digit)),
    element('div',{class:'sim-actions'},button('Sortear uma frase',()=>{
      pair.selectedIndex=Math.floor(Math.random()*100);
      digit.selectedIndex=Math.floor(Math.random()*10);
      render();
    },true),button('Voltar ao exemplo',()=>{pair.value='58';digit.value='6';render()})),out);
  render();
}

function embedding(root) {
  const example='O gato sentou. O cachorro sentou. O gato correu. O cachorro dormiu.';
  const input=textarea(example,3);
  const a=select([]),b=select([]);
  const status=textStatus(), result=element('div',{class:'sim-display'});
  let model;
  function compare(){
    const {cells,distance}=vectorDistance(model,a.value,b.value);
    showStatus(status,'Distância de Manhattan entre “'+a.value+'” e “'+b.value+'” = '+distance);
    result.replaceChildren(table(['Continuação',a.value,b.value,'Diferença absoluta'],cells,
      'Contagens por palavra seguinte'));
  }
  function update(){
    try{
      const tokens=tokenize(input.value);
      model=buildModel(tokens);
      const words=[...model.keys()];
      if(words.length<2 || words.length>32) throw new Error('Use de 2 a 32 tokens diferentes.');
      const first=model.has(a.value)?a.value:model.has('gato')?'gato':words[0];
      const second=model.has(b.value)?b.value:model.has('cachorro')?'cachorro':words.find(w=>w!==first);
      setOptions(a,words,first);setOptions(b,words,second);
      a.disabled=b.disabled=false;compare();
    }catch(error){
      a.disabled=b.disabled=true;result.replaceChildren();showStatus(status,error.message,true);
    }
  }
  a.onchange=b.onchange=compare;
  input.oninput=update;
  root.append(element('h2',{class:'sim-heading'},'Compare duas palavras'),
    control('Texto de treinamento',input,'Troque o exemplo por um texto curto da turma.'),
    element('div',{class:'sim-controls'},control('Primeira palavra',a),control('Segunda palavra',b)),
    button('Restaurar exemplo',()=>{input.value=example;a.value=b.value='';update()}),status,result);
  update();
}

const simulations = { training, sampling, lora, pretrained, embedding };
function initialize() {
  for (const root of document.querySelectorAll("[data-simulator]")) {
    const init = simulations[root.dataset.simulator];
    if (!init) continue;
    try {
      // The section may contain a no-JavaScript placeholder.
      root.replaceChildren();
      init(root);
    } catch (error) {
      root.replaceChildren(element("p", { role: "alert", class: "sim-error" },
        "Não foi possível iniciar o simulador. ", errorMessage(error)));
    }
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize);
else initialize();
