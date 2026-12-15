# Fluxo de manutenção — extensão PT-BR

## Escopo

Manter somente as três lições traduzidas: Treinamento, Amostragem e LoRA. O material didático deve funcionar sem computador, e os simuladores são um complemento local no navegador. Não reproduzir toda a interface nem trazer de volta materiais de terceiros fora do escopo.

## Divisão de responsabilidades

- **Orquestrador:** define interfaces e critérios de aceitação, revisa diferenças, integra resultados e controla os commits.
- **Motor:** altera `model.mjs` e `test/model.test.mjs`. Preserva acentos e cedilha, mantém a implementação sem dependências e usa funções puras.
- **Simuladores:** altera `app.mjs` e `styles.css`. Usa os contratos do motor, não duplica a matemática nem envia textos dos participantes para serviços externos.
- **Conteúdo:** altera as três páginas HTML. Preserva a atribuição de origem, títulos, listas e referências das lições revisadas.
- **QA independente:** verifica integração, casos-limite, navegação, acessibilidade e impressão; mantém os testes de integração.

## Critérios de aceitação

1. Os textos de exemplo mantêm as contagens da versão revisada: 32 tokens / 31 pares na base, 12 tokens / 11 pares na adaptação.
2. Tokenização PT-BR preserva palavras como vôlei, pão, paçoca, vi, li e mil.
3. O treinamento não altera o texto; a amostragem não altera a base; a camada LoRA é separável.
4. `npm test` deve passar antes de publicar. Verificar também as páginas em um navegador, quando disponível.
5. A aplicação usa somente recursos locais. Não incluir identificadores de participantes, PDFs literários externos, dependências pesadas, segredos ou chaves de API.

Não redefinir a branch principal nem publicar a demonstração sem orientação explícita do responsável pelo projeto.
