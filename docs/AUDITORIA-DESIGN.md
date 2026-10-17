# Auditoria de design e UX — TUUDO

17/10/2026 · revisão b0ddbf7 · auditoria, sem alterações na interface.

## Método e limites

Skills aplicadas: Impeccable 4.3.1 (contexto e auditoria técnica) e Laws of UX Checklist. Contexto oficial da Impeccable executado; detector rodado sobre App, Finanças, componentes e autenticação. Leitura dos tokens, componentes e direção visual aprovada; inspeção no navegador da tela financeira no desktop e das telas Hoje/Finanças em quadros de viewport 390 × 600. Quadros móveis exercitam os breakpoints reais, mas não substituem ensaio em aparelho físico. Autenticação revisada pelo código e estado inicial móvel. Outros módulos revisados pelo código; não houve ensaio visual completo de cada estado de cada módulo. Não houve ensaio com leitor de tela nem auditoria WCAG integral. Dados financeiros privados não foram abertos no navegador nem enviados a ferramentas externas.

Captura: validation/auditoria-mobile.png (dados fictícios). Auditoria realizada pelo próprio agente que implementou as telas, sem revisão independente por outro agente.

## Resultado técnico

| Dimensão | Nota / 4 | Evidência |
|---|---:|---|
| Acessibilidade | 3 | Nomes e foco presentes; alvos de mês pequenos e select sem regra global de foco equivalente |
| Performance | 2 | Bundle principal de aproximadamente 516,5 kB minificado / 151 kB gzip; módulos carregados juntos |
| Responsividade | 3 | Composição em coluna e barra inferior funcionam; navegação e resumos densos no celular |
| Sistema visual / temas | 3 | Identidade coerente; cores e tamanhos repetidos fora dos tokens |
| Integridade da implementação | 3 | Separação entre exemplos e backup sinalizada; hierarquia e contexto de filtros merecem ajustes |
| Total | 14/20 | Bom, com pontos específicos a melhorar |

Notas são avaliação desta inspeção, não certificação de acessibilidade ou medição de desempenho em rede real.

## Recomendações prioritárias

### P2 — Trazer saldo projetado e contexto do período para o começo

Local: src/features/finance/FinanceScreen.tsx, blocos finance-source, finance-summary e finance-projection.

O título, o aviso de backup e o espaço vertical deixam os indicadores abaixo da primeira área visível; no celular a projeção vem depois de dois cartões. O usuário precisa rolar para responder à pergunta principal: quanto sobra no fim do mês? Sugestão: cabeçalho compacto, resumo com saldo de referência e saldo projetado em primeiro plano, com memória de cálculo expansível. Manter a indicação de estimativa e o limite atual referente a cartões.

### P2 — Levar o filtro de conta para perto dos totais

Local: FinanceScreen.tsx, finance-filters e accountIds.

A seleção de conta está na lista de movimentações, mas também altera o resultado e a projeção acima. Isso deixa o alcance do filtro pouco evidente. Sugestão: conta e moeda junto ao período, acima dos indicadores; busca e situação ficam junto à lista. Mostrar a conta escolhida no resumo.

### P2 — Aumentar alvos das setas de mês

Local: src/features/finance/finance.css, finance-month button.

CSS define 36 × 36 px no desktop e 30 × 30 px abaixo de 600 px. Sugestão: área clicável mínima de 44 × 44 px, mantendo o ícone compacto. É melhoria ergonômica e da checklist de UX; não foi classificada automaticamente como violação WCAG AA, cujo critério e exceções são distintos.

### P2 — Simplificar a barra móvel

Local: src/App.css, breakpoint max-width 760px, sidebar nav.

Seis destinos, largura mínima de 50 px e rótulos de 10 px deixam a navegação apertada. A direção visual já prevê Hoje, Finanças, Treinos, Agenda e Mais. Sugestão: aplicar esses cinco destinos; Metas e Assistente em Mais, mantendo atalhos contextuais. Essa mudança precisa preservar acesso direto e indicar o módulo ativo.

### P2 — Reduzir a interferência dos avisos

Local: src/components/PwaStatus.tsx e .pwa-notice.

A confirmação de que o shell está disponível offline ocupa uma parcela importante da altura no celular. Sugestão: confirmação discreta com fechamento; reservar destaque persistente para atualização disponível ou erro acionável. Não chamar de funcionamento integral offline, pois login e tarefas reais dependem da rede.

### P2 — Contexto de data fora da demonstração

Local: src/App.tsx, cabeçalho com data fixa de 17/10/2026.

A data fixa é apropriada na demonstração, mas passará a parecer atual na conta real. Sugestão: data atual para Hoje autenticado, data de referência do backup em Finanças e rótulo explícito nos demais exemplos. Nenhuma data de lançamento deve ser alterada.

### P2 — Carregar módulos sob demanda

Local: src/App.tsx, imports estáticos das rotas.

O build recente registrou bundle principal de aproximadamente 516,5 kB e aviso de tamanho. Sugestão: separar Finanças e futuros módulos por rota, com estado de carregamento acessível. Benefício potencial para abertura no celular; falta medir em rede lenta antes de quantificar ganho.

### P3 — Padronizar controles e acabamento

Local: src/index.css e src/features/finance/finance.css.

A regra de fonte/foco global inclui input e button, mas não select. Há diversas cores literais e valores de espaçamento fora dos tokens. O detector sinalizou somente a borda esquerda de 3 px dos cartões de conta como antipadrão estilístico; isso é uma preferência heurística, não um defeito funcional. Sugestão: padronizar fonte/foco de select, consolidar tokens e avaliar retirar a borda apenas se melhorar a leitura.

## O que preservar

- Azul profundo, amarelo solar, superfícies claras e combinação Sora / Source Sans 3.
- Seleção da navegação claramente identificada.
- Realizado e pendente separados; BRL e USD sem mistura.
- Origem dos dados e limite da projeção explícitos.
- Estados de erro e vazio; backup anterior preservado em falha de leitura.
- Foco do diálogo e alternativa de movimento reduzido existentes.

Contrastes amostrados por cálculo sRGB: #526776 / branco = 5,90:1; #526776 / #FBF6E3 = 5,45:1; #BED8E4 / #103B50 = 8,01:1; #142F3D / #F2CE63 = 9,17:1. Não implica aprovação de todos os textos ou estados.

## Checklist Laws of UX — Finanças

| Item | Resultado | Observação |
|---|---|---|
| Ação principal evidente | PASS | Abrir backup identificado no painel de origem |
| Até sete opções por grupo inicial | PASS | Seis destinos; não significa que sejam confortáveis no celular |
| Elementos relacionados agrupados | FAIL | Conta altera totais distantes |
| Feedback de carregamento | PASS | Estado Abrindo e aria-busy; latência de 400 ms não medida |
| Convenções da plataforma | PASS | Navegação, input de arquivo e selects nativos |
| Estados hover / foco | FAIL | Select sem padronização explícita equivalente aos outros controles |
| Progresso de fluxo em etapas | PASS | Não aplicável: abertura em etapa única |
| Alvos de toque 44 × 44 | FAIL | Setas de mês abaixo da meta |
| Estados vazios | PASS | Mensagem com orientação de filtros |
| Informação dividida em seções | PASS | Resumo, projeção, contas e lista |
| Hierarquia visual | FAIL | Projeção relevante distante do início |
| Complexidade progressiva | PASS | Filtros básicos e leitura sem edição |

8/12 nesta checklist heurística. Corrigir antes de ampliar o módulo. Recomendações Impeccable: adapt (controles e navegação), clarify (escopo dos filtros e data), optimize (rotas), polish (acabamento final).

## Próximo lote sugerido

1. Compactar cabeçalho de Finanças e elevar a projeção, sem mudar cálculos.
2. Reposicionar conta/moeda, ampliar toques e padronizar foco.
3. Ajustar navegação móvel e avisos, preservando todos os destinos.
4. Separar carregamento das rotas e conferir desktop/celular em uma rodada limitada.

Sem alterações em produção nesta auditoria. Impeccable 4.6.0 foi oferecida pelo carregador; usuário pediu atualizar depois desta auditoria, em etapa posterior.

## Correções aplicadas após a auditoria

- Projeção elevada ao primeiro resumo; cabeçalho e aviso de origem compactados, com privacidade e memória de cálculo expansíveis.
- Conta e moeda junto ao período; descrição da conta selecionada na projeção.
- Setas de mês com área de 44 × 44 px, inclusive no celular.
- Navegação móvel com Hoje, Finanças, Treinos, Agenda e Mais. Mais dá acesso a Metas e Assistente e permanece ativo nesses destinos. Desktop preserva os seis módulos.
- Confirmação de disponibilidade offline no fluxo da página, sem cobrir conteúdo; aviso de atualização continua acionável.
- Data atual no cabeçalho Hoje autenticado, no fuso America/Sao_Paulo; exemplos identificados como demonstração e Finanças com contexto próprio de referência.
- Finanças separado em JS/CSS por rota com fallback de carregamento. Bundle principal passou de cerca de 516,5 para 505,3 kB minificado; o aviso de tamanho permanece. O shell PWA ainda pré-armazena os arquivos para funcionar offline, portanto isso não representa redução equivalente em todos os bytes baixados na primeira visita.
- Fonte e foco dos selects e summaries padronizados; borda lateral decorativa das contas substituída por contorno simples.

Build e lint aprovados; sete testes Playwright passaram, incluindo navegação móvel, controle de conta afetando a projeção, área dos botões, expansão do cálculo e isolamento do backup. Conferência visual em desktop e quadros 390 × 600. Cálculos financeiros e banco não foram alterados.

A tentativa autorizada de atualizar a skill com npx impeccable update não encontrou instalação gerenciável no projeto/usuário: a skill vem de um plugin. Não foi criada instalação duplicada nem alterada a pasta do plugin. A atualização depende do mecanismo de atualização do plugin.
