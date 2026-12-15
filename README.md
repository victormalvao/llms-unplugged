# LLMs Unplugged — Letramento em IA (PT-BR)

Versão enxuta de extensão acadêmica com três lições traduzidas e adaptadas ao contexto brasileiro. Os exercícios funcionam sem cadastro, backend, chaves de API ou serviços externos.

## Conteúdo

- `index.html`: Treinamento — contagem de bigramas em tabela e cartões.
- `amostragem.html`: Amostragem — temperatura e regras de seleção.
- `lora.html`: LoRA — analogia de uma camada de adaptação sobre um modelo-base.
- `model.mjs`: tokenização em português e modelo didático compartilhado.
- `app.mjs` e `styles.css`: simuladores e apresentação das lições.
- `test/`: verificações automatizadas.

O recurso de impressão do modo cartões permite imprimir ou salvar como PDF pelo navegador. O gerador original de apostilas Typst/WASM e as lições fora deste escopo não integram esta versão.

## Executar localmente

Na raiz do projeto:

```sh
python3 -m http.server 8000
```

Abra http://localhost:8000. É necessário servir os arquivos por HTTP porque os simuladores usam módulos JavaScript. Não é necessário instalar dependências.

## Testar

Com Node.js 22 ou posterior:

```sh
npm test
```

## Limites pedagógicos

O modelo de bigramas é uma simplificação didática: não é um LLM neural. A temperatura usa uma transformação manual de pesos; a adaptação por soma de contagens representa a ideia de base fixa e camada separada, mas não executa o LoRA real.

O material resulta de tradução, contextualização e revisão das lições, ainda sujeito à avaliação humana e à aplicação com o público-alvo. A versão oficial em inglês permanece no ramo principal do fork.

## Origem e atribuição

Projeto original [LLMs Unplugged](https://github.com/ANUcybernetics/llms-unplugged), Ben Swift / Cybernetic Studio, ANU School of Cybernetics. A versão de referência das três lições é o commit [de254c4](https://github.com/victormalvao/llms-unplugged/tree/de254c47001a96da9443593517d22fcc3ba3c3c1/website/src/content/lessons). A interface desta versão foi construída especificamente para o material em português.

Consulte LICENSE e NOTICE.md para as atribuições e condições da versão de referência.
