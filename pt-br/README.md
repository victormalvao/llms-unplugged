# LLMs Unplugged em português brasileiro

Recorte independente do site no fork de Victor Malvão. A aplicação Astro reutiliza o CSS da capa, as cores, as ilustrações e o símbolo de website/. O cabeçalho local, as seis páginas e os simuladores permitem uso sem internet. O tema completo da ANU e os serviços do site oficial não são necessários.

## Windows

Na raiz do clone da branch mvp-pt-br, com Node 24, abra o PowerShell e execute

```powershell
cd pt-br
npm ci
npm run build
Start-Process .\dist\index.html
```

Para um servidor local, use npm run dev. O comando gera a distribuição e inicia a prévia do Astro. Reinicie após editar. Execute node --test para validar o modelo.

## Hospedagem estática

Use a branch mvp-pt-br, raiz do repositório, comando de build `cd pt-br && npm ci && npm run build` e pasta pública `pt-br/dist`. Também é possível enviar somente o conteúdo de dist para um servidor estático. Mantenha a extensão .html e os caminhos relativos. Não use o fluxo de publicação do site original nem o CNAME da ANU.

## Créditos e escopo

Ben Swift e Cybernetic Studio, ANU School of Cybernetics, são os responsáveis pelo projeto original. Consulte website/LICENSE e os créditos na página Sobre. A referência para o exemplo dos sorvetes é [a tradução de Anna Luisa](https://hackmd.io/@FXRxrcbfRsqIC7C_H-PyEg/r1TQfVTJfg). O exercício foi abreviado e adaptado para cartões. Treinamento e Amostragem vieram do ramo pt-br-extensao, com traduções e adaptações de Victor Hugo Candido Malvão. A geração de frases faz parte de Amostragem. Nenhuma tradução de Geração foi atribuída a outro aluno. Os simuladores locais são implementações didáticas. A versão está em revisão.

Para gerar o HTML portátil, execute `python portable.py` após o build, com Python 3.10 ou posterior.
