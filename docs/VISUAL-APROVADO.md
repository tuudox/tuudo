# Direção aprovada integrada ao Tuudo

19 de outubro de 2026.

O usuário aprovou a estrutura do mock-up, pediu tema escuro, aprovou a paleta e autorizou a integração ao projeto, com a observação de alinhar tamanhos de cards e espaçamentos.

## O que mudou

- Hoje tem duas colunas de mesma largura e bordas alinhadas nas três linhas. Cada par acompanha a altura do conteúdo mais alto, sem cortar conteúdo. No celular a grade vira uma coluna com margens e intervalos uniformes.
- Progresso circular calculado com as tarefas do fluxo existente. Carregamento e erros não aparecem como progresso concluído. Captura, conclusão, reabertura e persistência continuam em `useTasks` e `CaptureDialog`.
- Semana e próximo compromisso usam a conexão de calendário existente; a demonstração identifica explicitamente o compromisso ilustrativo. A agenda da tela inicial resume até três eventos; o módulo Agenda mantém todos os eventos, controles e informações de conexão.
- Saldo preserva a consulta e a soma já utilizadas na tela inicial. O rótulo agora especifica contas em reais; a explicação sobre composição fica em um detalhe expansível. Não foram introduzidos histórico de saldo, rentabilidade, tempo livre ou metas fictícios.
- Atalhos para treinos e assistente abrem os módulos reais. O temporizador fictício do mock-up não foi copiado para o produto.
- Paleta compartilhada escura, cabeçalhos mais compactos, controles e espaçamentos aplicados à estrutura existente. Finanças, relatórios e treinos receberam correções de superfícies que antes tinham cores claras fixas. Formulários, filtros e regras financeiras permanecem nos componentes atuais.
- Escuro é o padrão para instalações sem preferência. A escolha clara salva continua válida e ambos os temas podem ser alternados em Mais → Preferências. O tema é aplicado antes da renderização inicial e também à cor da barra do navegador.

## Paleta

Fundo #0D171F; navegação #0C1C27; superfície #162630; destaque mineral #214252; texto #E8F0F4; texto secundário #A4B7C2; divisores #2A3B47; ação #94CBE1; foco solar #EDCE79. Sora e Source Sans 3 locais foram preservadas.

## Limites e preservação

Não houve migração de banco, mudança de autenticação, gravação em contas reais ou publicação. O mock-up permanece disponível separadamente. A maior reformulação de composição está em Hoje; os módulos detalhados mantêm sua estrutura e receberam a identidade compartilhada. Gráficos financeiros adicionais dependem de dados e cálculos reais e não foram substituídos por curvas ilustrativas.

## Verificação

Build TypeScript/Vite/PWA concluído. Análise estática sem erros, com avisos já existentes no aplicativo e no mock-up de referência.

16 testes de navegador distintos passaram: 13 da primeira execução e mais três de captura/persistência/foco, rotas móveis com planejamento de treino e navegação após rolagem. O teste de rolagem foi estabilizado para aguardar o carregamento da tela antes de tentar rolar. Cobertura inclui tema padrão e preferência clara existente, alternância e persistência, privacidade monetária, lançamento rápido, acesso/cadastro/recuperação, navegação, calendário com serviços simulados e progresso da conta autenticada com saldo obtido de respostas controladas. Nenhum serviço real recebeu dados de teste.

A grade de Hoje foi medida em desktop: larguras e alturas iguais dentro de cada linha e colunas coincidentes entre linhas. Também foram verificadas larguras 1024, 390 e 360 sem rolagem horizontal. Capturas finais desktop e celular foram inspecionadas visualmente, com estado de demonstração explicitado.

Prévias finais: `docs/validation/tuudo-escuro-desktop.png`, `docs/validation/tuudo-escuro-mobile.png` e `docs/validation/tuudo-escuro-mobile-viewport.png`.

Prévia local do aplicativo: http://127.0.0.1:4382/. Sem configuração de conta, escolha “Conhecer demonstração”. A configuração de serviços é a do projeto e não foi adicionada ou publicada nesta alteração.
