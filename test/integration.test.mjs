import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import {
  DEFAULT_TEXT, ADAPTATION_TEXT, tokenize, getVocabulary, buildModel,
  getRow, temperatureWeights, filterOptions, chooseWeighted, combineModels,
  formatOutput,
} from '../model.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const pages = [
  ['index.html', 'training', 'Treinamento'],
  ['amostragem.html', 'sampling', 'Amostragem'],
  ['lora.html', 'lora', 'LoRA'],
];

const read = name => readFileSync(path.join(root, name), 'utf8');
const attr = (source, name) => [...source.matchAll(new RegExp(
  '\\b' + name + '\\s*=\\s*(["\'])(.*?)\\1', 'gi',
))].map(match => match[2]);

for (const [name, simulator, heading] of pages) {
  test(`${name}: conteúdo, navegação e módulos locais`, () => {
    const html = read(name);
    assert.match(html, /<html\b[^>]*\blang=["']pt-BR["']/i);
    assert.match(html, /<main\b/i);
    assert.match(html, /<nav\b/i);
    assert.match(html, /<article\b/i);
    assert.equal([...html.matchAll(/<h1\b/ig)].length, 1);
    assert.match(html, new RegExp(`<h1[^>]*>[^<]*${heading}`, 'i'));
    assert.deepEqual(attr(html, 'data-simulator'), [simulator]);
    assert.match(html, /<noscript\b/i, 'alternativa sem JavaScript');
    assert.match(html, /<script\b[^>]*type=["']module["'][^>]*>/i);
    assert.equal(attr(html, 'aria-current').filter(value => value === 'page').length, 1);

    const ids = attr(html, 'id');
    assert.equal(new Set(ids).size, ids.length, 'IDs únicos');
    for (const ref of attr(html, 'aria-labelledby').flatMap(value => value.split(/\s+/))) {
      assert.ok(ids.includes(ref), `aria-labelledby ":${ref}" deve referenciar um ID real`);
    }

    const hrefs = attr(html, 'href');
    for (const [target] of pages) {
      assert.ok(hrefs.some(href => href === target || href === './' + target),
        `link de navegação para ${target}`);
    }
    for (const ref of [...hrefs, ...attr(html, 'src')]) {
      if (ref.startsWith('#')) {
        assert.ok(ids.includes(ref.slice(1)), `fragmento local ${ref}`);
      } else if (!/^(?:[a-z]+:|\/\/)/i.test(ref)) {
        assert.ok(existsSync(path.join(root, ref.split(/[?#]/)[0])), `arquivo local ${ref}`);
      }
    }
    for (const src of attr(html, 'src')) {
      assert.doesNotMatch(src, /^(?:https?:|\/\/)/i, 'sem scripts ou recursos externos');
    }
    assert.doesNotMatch(html, /<[^>]+\bon\w+\s*=/i, 'sem manipuladores de evento inline');
  });
}

test('sintaxe dos módulos e suporte explícito à impressão', () => {
  for (const module of ['app.mjs', 'model.mjs']) {
    const check = spawnSync(process.execPath, ['--check', path.join(root, module)], { encoding: 'utf8' });
    assert.equal(check.status, 0, check.stderr);
  }
  assert.match(read('styles.css'), /@media\s+print\b/);
  assert.match(read('app.mjs'), /\b(?:window\.)?print\s*\(/);
});

const rowObject = (model, word) => Object.fromEntries(getRow(model, word).map(({ word, count }) => [word, count]));
const totalCounts = model => [...model.values()].reduce((sum, row) => sum + [...row.values()].reduce((x, y) => x + y, 0), 0);

test('o texto compartilhado entre as três lições reproduz as contagens publicadas', () => {
  const tokens = tokenize(DEFAULT_TEXT);
  assert.equal(tokens.length, 32);
  assert.equal(getVocabulary(tokens).length, 7);
  const model = buildModel(tokens);
  assert.equal(totalCounts(model), 31);
  assert.deepEqual(rowObject(model, 'joga'), { bola: 4, vôlei: 2, cartas: 1, xadrez: 1 });
  assert.deepEqual(rowObject(model, 'bia'), { joga: 8 });
  assert.deepEqual(rowObject(model, '.'), { bia: 7 });
  assert.equal(totalCounts(buildModel(tokens, 0)), 0);
  assert.equal(totalCounts(buildModel(tokens, 1)), 1);
  assert.equal(totalCounts(buildModel(tokens, 31)), 31);
});

test('tokenização interoperável com exercícios PT-BR e sem perda de palavras', () => {
  assert.deepEqual(tokenize('Bia joga bola, vôlei e cartas.'), ['bia', 'joga', 'bola', ',', 'vôlei', 'e', 'cartas', '.']);
  assert.deepEqual(tokenize('VÔLEI, PAÇOCA PÃO, VI LI MIL. cafe\u0301'), ['vôlei', ',', 'paçoca', 'pão', ',', 'vi', 'li', 'mil', '.', 'café']);
  assert.deepEqual(tokenize('123!'), []);
  assert.equal(formatOutput(['bia', 'joga', 'vôlei', '.']), 'Bia joga vôlei.');
});

test('amostragem usa pesos didáticos, probabilidades corretas e top-k com empate', () => {
  const row = getRow(buildModel(tokenize(DEFAULT_TEXT)), 'joga');
  const weights = temperature => temperatureWeights(row, temperature).map(option => option.count);
  assert.deepEqual(weights(1), [4, 2, 1, 1]);
  assert.deepEqual(weights(2), [2, 1, 1, 1]);
  assert.deepEqual(weights(4), [1, 1, 1, 1]);
  const top2 = filterOptions(row, 'top-k', 2);
  assert.deepEqual(top2.map(option => option.word), ['bola', 'vôlei']);
  assert.equal(top2[0].count / top2.reduce((sum, entry) => sum + entry.count, 0), 2 / 3);
  assert.equal(filterOptions(temperatureWeights(row, 4), 'top-k', 2).length, 4);
  assert.deepEqual(filterOptions(row, 'least').map(option => option.word), ['cartas', 'xadrez']);
  assert.equal(chooseWeighted(row, () => 0), 'bola');
  assert.equal(chooseWeighted(row, () => 0.5), 'vôlei');
  assert.equal(chooseWeighted(row, () => 0.999), 'xadrez');
  assert.equal(chooseWeighted([], () => 0), null);
});

test('camada de LoRA separável preserva a base e reproduz os valores didáticos', () => {
  const base = buildModel(tokenize(DEFAULT_TEXT));
  const adaptation = buildModel(tokenize(ADAPTATION_TEXT));
  assert.equal(tokenize(ADAPTATION_TEXT).length, 12);
  assert.equal(totalCounts(adaptation), 11);
  const baseline = rowObject(base, 'joga');
  assert.deepEqual(baseline, { bola: 4, vôlei: 2, cartas: 1, xadrez: 1 });
  for (const [alpha, expected] of [
    [0, { bola: 4, vôlei: 2, cartas: 1, xadrez: 1 }],
    [0.5, { bola: 4, vôlei: 2, cartas: 2, xadrez: 1.5 }],
    [1, { bola: 4, vôlei: 2, cartas: 3, xadrez: 2 }],
    [2, { bola: 4, vôlei: 2, cartas: 5, xadrez: 3 }],
  ]) {
    const combined = combineModels(base, adaptation, alpha);
    assert.deepEqual(rowObject(combined, 'joga'), expected);
    assert.deepEqual(rowObject(base, 'joga'), baseline, 'modelo-base intacto');
  }
  assert.equal(totalCounts(combineModels(base, adaptation, 1)), 42);
});

// Contrato DOM mínimo para exercitar os manipuladores de eventos sem dependências.
// Não substitui testes de browser (layout, teclado, CSS de impressão, ARIA real).
class TextNode {
  constructor(text) { this.textContent = String(text); }
}
class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.dataset = {};
    this.style = {};
    this.checked = this.hidden = this.disabled = false;
    this.classList = {
      toggle: (name, enabled) => {
        const tokens = new Set(this.className.split(/\s+/).filter(Boolean));
        if (enabled ?? !tokens.has(name)) tokens.add(name);
        else tokens.delete(name);
        this.className = [...tokens].join(' ');
      },
    };
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  get className() { return this.getAttribute('class') ?? ''; }
  set className(value) { this.setAttribute('class', value); }
  get id() { return this.getAttribute('id') ?? ''; }
  set id(value) { this.setAttribute('id', value); }
  get value() {
    if (this.tagName === 'select') {
      const options = this.children.filter(child => child.tagName === 'option');
      return options.some(option => option.value === this._value) ? this._value : (options[0]?.value ?? '');
    }
    return this._value ?? this.getAttribute('value') ?? '';
  }
  set value(value) { this._value = String(value); }
  get textContent() { return this.children.map(child => child.textContent).join(''); }
  set textContent(value) { this.children = [new TextNode(value)]; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) {
    this.children = children;
    if (this.tagName === 'select') this._value = undefined;
  }
  addEventListener(name, callback) {
    const callbacks = this.listeners.get(name) ?? [];
    callbacks.push(callback);
    this.listeners.set(name, callbacks);
  }
  emit(name) {
    for (const callback of this.listeners.get(name) ?? []) callback({ type: name, target: this });
  }
  click() { if (!this.disabled) this.emit('click'); }
}
function walk(root) {
  return [root, ...(root.children ?? []).flatMap(child => child instanceof Element ? walk(child) : [])];
}
const find = (root, predicate, description) => {
  const result = walk(root).find(predicate);
  assert.ok(result, `esperado no DOM: ${description}`);
  return result;
};
const byClass = (root, className) => find(root, el => el.className.split(/\s+/).includes(className), className);
const byButton = (root, name) => find(root, el => el.tagName === 'button' && el.textContent === name, name);
const field = (root, name) => {
  const label = find(root, el => el.tagName === 'label' && el.textContent === name, name);
  return find(root, el => el.id === label.getAttribute('for'), `controle de ${name}`);
};
function rowCells(root, word) {
  const row = find(root, el => el.tagName === 'tr' && el.children[0]?.textContent === word, `linha ${word}`);
  return row.children.map(cell => cell.textContent);
}
function setValue(node, value, event) { node.value = value; node.emit(event); }

test('integração de eventos dos três simuladores em DOM mínimo', async () => {
  const roots = Object.fromEntries(pages.map(([, simulator]) => {
    const root = new Element('section');
    root.dataset.simulator = simulator;
    return [simulator, root];
  }));
  const previousDocument = globalThis.document;
  const previousWindow = globalThis.window;
  const previousRandom = Math.random;
  let printCalls = 0;
  globalThis.document = {
    readyState: 'complete',
    querySelectorAll: selector => selector === '[data-simulator]' ? Object.values(roots) : [],
    createElement: tag => new Element(tag),
    createTextNode: value => new TextNode(value),
  };
  globalThis.window = { print: () => { printCalls += 1; } };
  try {
    await import('../app.mjs');
    for (const root of Object.values(roots)) {
      assert.doesNotMatch(root.textContent, /Não foi possível iniciar/);
      const elements = walk(root);
      for (const control of elements.filter(e => ['input', 'textarea', 'select'].includes(e.tagName))) {
        assert.ok(control.id);
        assert.ok(elements.some(e => e.tagName === 'label' && e.getAttribute('for') === control.id));
      }
      assert.ok(elements.some(e => e.getAttribute('role') === 'status' && e.getAttribute('aria-live') === 'polite'));
    }

    const training = roots.training;
    assert.match(training.textContent, /32 tokens identificados\. 31 pares/);
    assert.match(byClass(training, 'sim-current').textContent, /0 de 31/);
    assert.ok(byButton(training, 'Voltar').disabled);
    byButton(training, 'Avançar um par').click();
    assert.match(byClass(training, 'sim-current').textContent, /1 de 31.*bia → joga/);
    assert.equal(rowCells(training, 'bia')[2], '1');
    byButton(training, 'Ver tudo').click();
    assert.match(byClass(training, 'sim-current').textContent, /31 de 31/);
    assert.equal(rowCells(training, 'joga')[3], '4');
    assert.equal(rowCells(training, 'joga')[5], '2');
    setValue(field(training, 'Representação'), 'cards', 'change');
    assert.equal(walk(training).filter(el => el.className.split(/\s+/).includes('sim-bigram-card')).length, 31);
    byButton(training, 'Zerar contagens').click();
    assert.equal(walk(training).filter(el => el.className.split(/\s+/).includes('sim-bigram-card')).length, 0);
    byButton(training, 'Imprimir todos os cartões').click();
    assert.equal(printCalls, 1);
    assert.equal(walk(training).filter(el => el.className.split(/\s+/).includes('sim-bigram-card')).length, 31);
    const trainingInput = field(training, 'Texto de treinamento');
    setValue(trainingInput, 'Paçoca, pão.', 'input');
    assert.match(training.textContent, /4 tokens identificados\. 3 pares/);
    byButton(training, 'Ver tudo').click();
    assert.equal(walk(training).filter(el => el.className.split(/\s+/).includes('sim-bigram-card')).length, 3);
    setValue(trainingInput, '<img src=x onerror=alert(1)> pão', 'input');
    assert.equal(walk(training).filter(el => el.tagName === 'img').length, 0);
    setValue(trainingInput, ' ', 'input');
    assert.match(training.textContent, /pelo menos dois tokens/);
    assert.ok(byButton(training, 'Avançar um par').disabled);
    setValue(trainingInput, 'palavra '.repeat(501), 'input');
    assert.match(training.textContent, /no máximo 500 tokens/);

    const sampling = roots.sampling;
    const samplingInput = field(sampling, 'Texto de treinamento');
    const samplingPrefix = field(sampling, 'Token anterior');
    assert.equal(samplingPrefix.value, 'joga');
    assert.equal(rowCells(sampling, 'bola')[3], '50%');
    assert.equal(rowCells(sampling, 'vôlei')[3], '25%');
    setValue(field(sampling, 'Temperatura'), '4', 'change');
    assert.equal(rowCells(sampling, 'bola')[3], '25%');
    assert.equal(rowCells(sampling, 'cartas')[3], '25%');
    setValue(field(sampling, 'Temperatura'), '1', 'change');
    setValue(field(sampling, 'Estratégia de seleção'), 'top-k', 'change');
    assert.match(rowCells(sampling, 'bola')[3], /^66,7%$/);
    assert.match(rowCells(sampling, 'vôlei')[3], /^33,3%$/);
    assert.equal(rowCells(sampling, 'cartas')[3], '0%');
    Math.random = () => 0.9999;
    byButton(sampling, 'Sortear próximo token').click();
    assert.match(byClass(sampling, 'sim-output').textContent, /joga → vôlei/);
    setValue(samplingPrefix, 'bia', 'change');
    Math.random = () => 0;
    byButton(sampling, 'Gerar frase a partir do token').click();
    assert.match(byClass(sampling, 'sim-output').textContent, /Bia joga bola\./);
    setValue(samplingInput, '', 'input');
    assert.ok(byButton(sampling, 'Sortear próximo token').disabled);
    setValue(samplingInput, 'Café pão.', 'input');
    assert.equal(samplingPrefix.value, 'café');
    assert.match(rowCells(sampling, 'pão')[3], /^100%$/);

    const lora = roots.lora;
    const intensity = field(lora, 'Intensidade da adaptação');
    assert.deepEqual(rowCells(lora, 'cartas').slice(1), ['1', '2', '3', '12,5%', '27,3%']);
    setValue(intensity, '0', 'change');
    assert.deepEqual(rowCells(lora, 'cartas').slice(1), ['1', '2', '1', '12,5%', '12,5%']);
    setValue(intensity, '0.5', 'change');
    assert.deepEqual(rowCells(lora, 'cartas').slice(1, 4), ['1', '2', '2']);
    setValue(intensity, '2', 'change');
    assert.deepEqual(rowCells(lora, 'cartas').slice(1), ['1', '2', '5', '12,5%', '35,7%']);
    setValue(field(lora, 'Texto de adaptação'), 'Paçoca voa.', 'input');
    setValue(field(lora, 'Intensidade da adaptação'), '0', 'change');
    setValue(field(lora, 'Token anterior'), 'paçoca', 'change');
    assert.ok(byButton(lora, 'Sortear próximo token').disabled);
    byButton(lora, 'Restaurar textos e peso').click();
    assert.deepEqual(rowCells(lora, 'cartas').slice(1), ['1', '2', '3', '12,5%', '27,3%']);
  } finally {
    Math.random = previousRandom;
    if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument;
    if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
  }
});
