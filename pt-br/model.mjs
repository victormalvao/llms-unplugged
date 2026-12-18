// Motor independente para as atividades LLMs Unplugged em português brasileiro.
// Este é um modelo didático de bigramas; não é uma rede neural.

export const DEFAULT_TEXT = [
  'Bia joga bola.',
  'Bia joga bola.',
  'Bia joga bola.',
  'Bia joga bola.',
  'Bia joga vôlei.',
  'Bia joga vôlei.',
  'Bia joga cartas.',
  'Bia joga xadrez.',
].join(' ');

export const ADAPTATION_TEXT =
  'Bia joga cartas. Bia joga cartas. Bia joga xadrez.';

export const MAX_TEXT_LENGTH = 10_000;
export const MAX_TOKEN_COUNT = 2_000;

/**
 * O tokenizador didático divide o texto em palavras, vírgulas e pontos.
 * Acentos são preservados (incluindo caracteres originalmente decompostos);
 * pontuação diferente, números, espaços e hífens separam palavras.
 */
export function tokenize(text) {
  if (typeof text !== 'string') {
    throw new TypeError('O texto de treinamento deve ser uma string.');
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw new RangeError(`Use no máximo ${MAX_TEXT_LENGTH} caracteres.`);
  }
  const normalized = text.normalize('NFC').toLocaleLowerCase('pt-BR');
  const tokens = normalized.match(/\p{L}[\p{L}\p{M}]*|[.,]/gu) ?? [];
  if (tokens.length > MAX_TOKEN_COUNT) {
    throw new RangeError(`Use no máximo ${MAX_TOKEN_COUNT} tokens.`);
  }
  return tokens;
}

/** Vocabulário único, na ordem da primeira ocorrência. */
export function getVocabulary(tokens) {
  return [...new Set(tokens)];
}

/**
 * Cada linha mapeia um token anterior aos pesos de suas possíveis continuações.
 * pairLimit é o número de pares processados na simulação passo a passo.
 * Inclui linhas vazias para que o vocabulário possa aparecer antes do treino.
 */
export function buildModel(tokens, pairLimit = Math.max(0, tokens.length - 1)) {
  if (!Number.isFinite(pairLimit) || pairLimit < 0) {
    throw new RangeError('O número de pares deve ser finito e não negativo.');
  }
  const model = new Map(getVocabulary(tokens).map(word => [word, new Map()]));
  const pairs = Math.min(Math.floor(pairLimit), Math.max(0, tokens.length - 1));
  for (let i = 0; i < pairs; i += 1) {
    const row = model.get(tokens[i]);
    const next = tokens[i + 1];
    row.set(next, (row.get(next) ?? 0) + 1);
  }
  return model;
}

/** Apenas continuações com peso estritamente positivo. */
export function getRow(model, word) {
  const row = model.get(word);
  if (!row) return [];
  return [...row.entries()]
    .filter(([, count]) => Number.isFinite(count) && count > 0)
    .map(([next, count]) => ({ word: next, count }));
}

function positiveOptions(options) {
  return options
    .filter(({ count }) => Number.isFinite(count) && count > 0)
    .map(({ word, count }) => ({ word, count }));
}

/**
 * Temperatura de papel: divide as contagens por T, arredonda para baixo
 * e mantém, para cada alternativa já elegível, pelo menos um cartão.
 * Não confundir com a temperatura por logits de um LLM moderno.
 */
export function temperatureWeights(options, temp = 1) {
  if (!Number.isFinite(temp) || temp <= 0) {
    throw new RangeError('A temperatura precisa ser maior que zero.');
  }
  return positiveOptions(options).map(({ word, count }) => ({
    word,
    count: Math.max(1, Math.floor(count / temp)),
  }));
}

/**
 * Seleciona alternativas sem alterar os pesos ou o array original.
 * top-k inclui todos os empates no limite, conforme a proposta da atividade.
 */
export function filterOptions(options, strategy = 'normal', k = 2) {
  const eligible = positiveOptions(options);
  if (strategy === 'normal') return eligible;

  if (strategy === 'greedy') {
    const highest = Math.max(...eligible.map(({ count }) => count));
    return eligible.filter(({ count }) => count === highest);
  }
  if (strategy === 'least') {
    const lowest = Math.min(...eligible.map(({ count }) => count));
    return eligible.filter(({ count }) => count === lowest);
  }
  if (strategy === 'top-k') {
    if (!Number.isInteger(k) || k < 1) {
      throw new RangeError('Top-k precisa de um número inteiro positivo.');
    }
    if (eligible.length <= k) return eligible;
    const ranked = eligible.map(({ count }) => count).sort((a, b) => b - a);
    const cutoff = ranked[k - 1];
    return eligible.filter(({ count }) => count >= cutoff);
  }

  throw new RangeError(`Estratégia desconhecida: ${strategy}`);
}

/** Sorteio ponderado; cada token ocupa uma faixa proporcional ao seu peso. */
export function chooseWeighted(options, rng = Math.random) {
  const eligible = positiveOptions(options);
  if (eligible.length === 0) return null;

  const total = eligible.reduce((sum, { count }) => sum + count, 0);
  if (!Number.isFinite(total)) {
    throw new RangeError('A soma dos pesos deve ser finita.');
  }

  const random = rng();
  if (!Number.isFinite(random) || random < 0 || random >= 1) {
    throw new RangeError('A fonte aleatória deve retornar um valor em [0, 1).');
  }
  let remaining = random * total;
  for (const { word, count } of eligible) {
    if (remaining < count) return word;
    remaining -= count;
  }
  // Protege contra erro residual de ponto flutuante.
  return eligible[eligible.length - 1].word;
}

/**
 * Modelo combinado = base + alpha × adaptação.
 * O modelo-base e a adaptação permanecem intactos; o resultado tem mapas próprios.
 * Esta é apenas uma analogia de adaptação separável, não a fatoração de LoRA.
 */
export function combineModels(base, adapter, alpha = 1) {
  if (!Number.isFinite(alpha) || alpha < 0) {
    throw new RangeError('O peso da adaptação deve ser finito e não negativo.');
  }

  const combined = new Map([...base].map(([word, row]) => [word, new Map(row)]));
  if (alpha === 0) return combined;

  for (const [word, row] of adapter) {
    if (!combined.has(word)) combined.set(word, new Map());
    const target = combined.get(word);
    for (const [next, count] of row) {
      const weighted = alpha * count;
      if (!Number.isFinite(weighted)) {
        throw new RangeError('O peso da adaptação deve ser finito.');
      }
      if (weighted <= 0) continue;
      const sum = (target.get(next) ?? 0) + weighted;
      if (!Number.isFinite(sum)) {
        throw new RangeError('A soma dos pesos deve ser finita.');
      }
      target.set(next, sum);
    }
  }
  return combined;
}

/** Conversão dos tokens em texto de leitura, sem espaço antes de pontuação. */
export function formatOutput(tokens) {
  let result = '';
  let sentenceStart = true;
  for (const token of tokens) {
    if (token === '.' || token === ',') {
      result += token;
      if (token === '.') sentenceStart = true;
      continue;
    }
    const word = sentenceStart
      ? token.replace(/^\p{L}/u, first => first.toLocaleUpperCase('pt-BR'))
      : token;
    if (result) result += ' ';
    result += word;
    sentenceStart = false;
  }
  return result;
}

export function lookupSentence(pair, digit) {
  if (!Number.isInteger(pair) || pair < 0 || pair > 99 ||
      !Number.isInteger(digit) || digit < 0 || digit > 9)
    throw new RangeError('Use os números de 00 a 99 e de 0 a 9.');
  const animal = pair < 60 ? 'gato' : 'cachorro';
  const verb = digit < (pair < 60 ? 5 : 2) ? 'sentou' : digit < 8 ? 'correu' : 'dormiu';
  return {animal, verb, sentence: 'O ' + animal + ' ' + verb + '.'};
}

export function vectorDistance(model, a, b) {
  if (!model.has(a) || !model.has(b)) throw new Error('Selecione duas linhas do modelo.');
  const cells = [...model.keys()].map(word=>{
    const first = model.get(a).get(word) || 0;
    const second = model.get(b).get(word) || 0;
    return [word, first, second, Math.abs(first-second)];
  });
  return {cells, distance:cells.reduce((sum, row)=>sum+row[3],0)};
}
