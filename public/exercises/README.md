# Catálogo de exercícios

Importado em 19/10/2026.

- Dados originais: https://github.com/yuhonas/free-exercise-db — licença publicada Unlicense (LICENSE.md).
- Tradução comunitária: https://github.com/gugeldev/exercicios-bd-ptbr — CC0 1.0 (TRANSLATION-LICENSE).
- source.json e translations-ptbr.json preservam os arquivos recebidos.
- scripts/import-exercise-catalog.mjs gera src/features/workouts/exercise-catalog.json e import-report.json. Inclui correções de nomes ambíguos, tradução de três movimentos novos e referências aos caminhos de imagem oferecidos pelo catálogo original.
- 871 exercícios têm instruções em português. Cinco movimentos sem instruções de origem foram excluídos; não foram inventadas orientações para eles.
- As instruções são informações de catálogo, não uma avaliação profissional da execução individual.

## Imagens

As imagens do catálogo original foram importadas para `public/exercises/<id>/<0|1>.jpg`, de modo que sejam servidas localmente e usadas pela PWA sem depender de links externos em tempo de execução. O importador é `scripts/import-exercise-images.mjs`; o catálogo recalcula `hasImages` a partir dos arquivos presentes quando `scripts/import-exercise-catalog.mjs` é executado. `import-report.json` registra quantos arquivos e pares foram incorporados; `image-download-report.json` registra o resultado da transferência.

**Procedência e risco:** a fonte é o repositório [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db). O mantenedor declarou que não sabe a origem das imagens nem se elas são livres de royalties ([issue #2](https://github.com/yuhonas/free-exercise-db/issues/2)). A licença Unlicense do catálogo de dados não confirma os direitos das fotografias. A importação foi feita com autorização expressa do proprietário do TUUDO, que aceita esse risco. Isso não é uma afirmação de que as imagens estejam livres de direitos autorais.

Os demais exercícios exibem instruções, identificação muscular e aviso explícito de ausência de foto. Não são usados links externos de imagens em tempo de execução. As fichas geradas agora selecionam seus nomes diretamente do catálogo traduzido, priorizando os exercícios que têm fotos locais.
