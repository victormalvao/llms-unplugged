import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TEXT,
  ADAPTATION_TEXT,
  MAX_TEXT_LENGTH,
  MAX_TOKEN_COUNT,
  tokenize,
  getVocabulary,
  buildModel,
  getRow,
  temperatureWeights,
  filterOptions,
  chooseWeighted,
  combineModels,
  formatOutput,
} from '../model.mjs';

const base = buildModel(tokenize(DEFAULT_TEXT));
const adapter = buildModel(tokenize(ADAPTATION_TEXT));
const baseRow = [
  { word: 'bola', count: 4 },
  { word: 'vôlei', count: 2 },
  { word: 'cartas', count: 1 },
  { word: 'xadrez', count: 1 },
];
const totalPairs = model =>
  [...model.values()].reduce(
    (sum, row) => sum + [...row.values()].reduce((total, count) => total + count, 0),
    0,
  );

test('tokenização brasileira preserva acentos, cedilha, NFC e palavras válidas', () => {
  assert.deepEqual(
    tokenize('VÔLEI, Pa\u0303o, PAÇOCA. VI LI mil'),
    ['vôlei', ',', 'pão', ',', 'paçoca', '.', 'vi', 'li', 'mil'],
  );
  assert.deepEqual(tokenize('Olá! casa-azul 23; sol?'), ['olá', 'casa', 'azul', 'sol']);
  assert.deepEqual(tokenize(''), []);
  assert.deepEqual(tokenize('123 !?  '), []);
  assert.throws(() => tokenize(null), TypeError);
  assert.throws(() => tokenize('a'.repeat(MAX_TEXT_LENGTH + 1)), RangeError);
  assert.throws(() => tokenize('a '.repeat(MAX_TOKEN_COUNT + 1)), RangeError);
});

test('vocabulário respeita a primeira ocorrência', () => {
  assert.deepEqual(getVocabulary(['bia', 'joga', 'bola', 'bia', '.']), [
    'bia', 'joga', 'bola', '.',
  ]);
});

test('texto-base: 32 tokens, 31 pares e pesos 4, 2, 1, 1 na linha joga', () => {
  assert.equal(tokenize(DEFAULT_TEXT).length, 32);
  assert.equal(totalPairs(base), 31);
  assert.deepEqual(getRow(base, 'joga'), baseRow);
  assert.deepEqual(getRow(base, '.'), [{ word: 'bia', count: 7 }]);
  assert.deepEqual(getRow(base, 'bia'), [{ word: 'joga', count: 8 }]);
});

test('treinamento incremental: um par por passo e limites nas bordas', () => {
  const tokens = tokenize(DEFAULT_TEXT);
  for (const count of [0, 1, 2, 12, 31]) {
    assert.equal(totalPairs(buildModel(tokens, count)), count);
  }
  assert.equal(buildModel(tokens, 0).size, getVocabulary(tokens).length);
  assert.equal(totalPairs(buildModel(tokens, 500)), 31);
  assert.equal(totalPairs(buildModel(tokens, 1.8)), 1);
  assert.deepEqual(buildModel([]), new Map());
  assert.deepEqual(getRow(buildModel(['bia']), 'bia'), []);
  assert.deepEqual(getRow(base, 'inexistente'), []);
  assert.throws(() => buildModel(tokens, -1), RangeError);
  assert.throws(() => buildModel(tokens, NaN), RangeError);
});

test('temperatura de papel: 1, 2 e 4', () => {
  const counts = temp => temperatureWeights(baseRow, temp).map(({ count }) => count);
  assert.deepEqual(counts(1), [4, 2, 1, 1]);
  assert.deepEqual(counts(2), [2, 1, 1, 1]);
  assert.deepEqual(counts(4), [1, 1, 1, 1]);
  assert.deepEqual(temperatureWeights([{ word: 'x', count: 0 }], 1), []);
  assert.deepEqual(temperatureWeights([], 1), []);
  assert.throws(() => temperatureWeights(baseRow, 0), RangeError);
  assert.throws(() => temperatureWeights(baseRow, -1), RangeError);
  assert.deepEqual(counts(1), [4, 2, 1, 1]);
});

test('estratégias normal, gulosa, menor peso e top-k preservam o modelo', () => {
  const words = options => options.map(({ word }) => word);
  assert.deepEqual(filterOptions(baseRow, 'normal'), baseRow);
  assert.deepEqual(words(filterOptions(baseRow, 'greedy')), ['bola']);
  assert.deepEqual(words(filterOptions(baseRow, 'least')), ['cartas', 'xadrez']);
  assert.deepEqual(words(filterOptions(baseRow, 'top-k', 2)), ['bola', 'vôlei']);
  assert.deepEqual(words(filterOptions(baseRow, 'top-k', 3)), [
    'bola', 'vôlei', 'cartas', 'xadrez',
  ]);
  assert.deepEqual(filterOptions([], 'greedy'), []);
  assert.deepEqual(filterOptions([], 'least'), []);
  assert.deepEqual(filterOptions([], 'top-k', 2), []);
  assert.throws(() => filterOptions(baseRow, 'top-k', 0), RangeError);
  assert.deepEqual(words(filterOptions(temperatureWeights(baseRow, 4), 'top-k', 2)),
    ['bola', 'vôlei', 'cartas', 'xadrez']);
  assert.deepEqual(getRow(base, 'joga'), baseRow);
});

test('sorteio ponderado respeita fronteiras e pesos fracionários', () => {
  assert.equal(chooseWeighted(baseRow, () => 0), 'bola');
  assert.equal(chooseWeighted(baseRow, () => 0.499999), 'bola');
  assert.equal(chooseWeighted(baseRow, () => 0.5), 'vôlei');
  assert.equal(chooseWeighted(baseRow, () => 0.75), 'cartas');
  assert.equal(chooseWeighted(baseRow, () => 0.875), 'xadrez');
  assert.equal(chooseWeighted(baseRow, () => 0.999999), 'xadrez');
  assert.equal(chooseWeighted([{ word: 'zero', count: 0 }, { word: 'x', count: 0.5 }],
    () => 0.99), 'x');
  assert.equal(chooseWeighted([]), null);
  assert.throws(() => chooseWeighted(baseRow, () => 1), RangeError);
});

test('camada de adaptação: pesos 0, 0,5, 1 e 2 sem mutar a base', () => {
  assert.equal(tokenize(ADAPTATION_TEXT).length, 12);
  assert.equal(totalPairs(adapter), 11);
  assert.deepEqual(getRow(adapter, 'joga'), [
    { word: 'cartas', count: 2 }, { word: 'xadrez', count: 1 },
  ]);
  const counts = alpha => getRow(combineModels(base, adapter, alpha), 'joga')
    .map(({ count }) => count);
  assert.deepEqual(counts(0), [4, 2, 1, 1]);
  assert.deepEqual(counts(0.5), [4, 2, 2, 1.5]);
  assert.deepEqual(counts(1), [4, 2, 3, 2]);
  assert.deepEqual(counts(2), [4, 2, 5, 3]);
  assert.equal(totalPairs(combineModels(base, adapter, 0.5)), 36.5);
  assert.equal(totalPairs(combineModels(base, adapter, 1)), 42);
  assert.equal(totalPairs(combineModels(base, adapter, 2)), 53);
  assert.deepEqual(getRow(base, 'joga'), baseRow);
  assert.throws(() => combineModels(base, adapter, -1), RangeError);
  const combined = combineModels(base, adapter, 1);
  combined.get('joga').set('bola', 100);
  assert.deepEqual(getRow(base, 'joga'), baseRow);
});

test('adaptação pode adicionar palavras; peso zero é cópia independente da base', () => {
  const extra = buildModel(tokenize('Bia lê cordel.'));
  assert.deepEqual(combineModels(base, extra, 0), base);
  const combined = combineModels(base, extra, 1);
  assert.deepEqual(getRow(combined, 'lê'), [{ word: 'cordel', count: 1 }]);
  assert.deepEqual(getRow(base, 'lê'), []);
});

test('formatação em português: espaço correto, acentos e maiúscula inicial', () => {
  assert.equal(formatOutput(['bia', 'joga', 'vôlei', '.']), 'Bia joga vôlei.');
  assert.equal(formatOutput(['olá', ',', 'mundo', '.', 'é', 'fácil', '.']),
    'Olá, mundo. É fácil.');
  assert.equal(formatOutput([]), '');
});
