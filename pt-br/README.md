# LLMs Unplugged em português brasileiro

A pasta llms-original, na raiz do fork, preserva a árvore oficial de [17/12/2026](https://github.com/ANUcybernetics/llms-unplugged/tree/772f941d51c9f699a00e497a9bf0984153ec4de5). O código de maio em website fornece apenas a imagem de Aleatoriedade ponderada, que deixou de ser uma atividade isolada na edição atual.

A partir de pt-br, com Node 24, execute

```sh
npm ci
node --test
npm run dev
```

A prévia serve a pasta compilada em HTTP. Depois de editar, reinicie a prévia. Para gerar só o site, execute npm run build. Sirva pt-br/dist na raiz do domínio.

## Como editar

- src/textos traz as três atividades adaptadas. Mantenha os créditos de Anna Luisa e Victor Hugo Candido Malvão. Os simuladores didáticos ficam em app.mjs, model.mjs e public/sorteio.js.
- traducao reúne as traduções da capa, títulos, navegação, créditos e catálogo.
- build.mjs prepara .br usando os arquivos oficiais de llms-original/website, os layouts Astro e a versão fixada de astro-theme-university. A paleta de anu.css foi extraída do CSS publicado em /modules/. A compilação local dispensa o repositório GitLab da ANU e os slides institucionais.
- A página original de módulos mantém o CardList e o agrupamento por tema. Somente as atividades com adaptação local são geradas. EN indica recursos em inglês no site original.
- Para atualizar a base, revise a nova árvore oficial em uma branch de desenvolvimento e confira as adaptações antes da produção. A versão original é fixada para evitar mudanças automáticas de autoria e conteúdo.

O Render acompanha mvp-pt-br e executa testes e compilação antes de publicar. O endereço /versao.json informa o commit publicado.

## Produção

1. Desenvolva na branch develop-pt-br. Pull requests para ela passam pela validação sem publicar.
2. Um push em develop-pt-br dispara .github/workflows/pt-br.yml. O GitHub faz a instalação limpa, executa os testes e verifica páginas e índice de busca.
3. Após aprovação, a automação avança mvp-pt-br para o commit testado, sem sobrescrever histórico divergente. Se houver divergência, incorpore a produção ao desenvolvimento antes de repetir.
4. O Render detecta a atualização e reconstrói a versão. A última etapa do workflow verifica o SHA em /versao.json e a resposta das páginas. Alterações diretas em mvp-pt-br iniciam o Render em paralelo com o CI. Use develop-pt-br para garantir a validação prévia.

A versão oficial incorporada fica fixa até uma atualização revisada do código. O fluxo não publica alterações vindas diretamente do repositório australiano.
