# Direção aprovada integrada ao Tuudo

19 de outubro de 2026. Complemento após a conferência do usuário na versão publicada: veja a seção final para a correção da migração e a aplicação aos módulos detalhados.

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

## Correção da integração completa

A reprodução no site público confirmou que uma preferência antiga `{theme: 'light'}` mantinha a interface clara, enquanto uma sessão nova abria escura. A primeira entrega também deixou superfícies claras fixas em cards de contas, projeção das análises e cabeçalhos de investimentos; a reformulação de composição estava concentrada em Hoje. Não houve evidência para atribuir a divergência ao cache.

A aparência agora tem versão 2. A preferência antiga é migrada uma única vez para escuro sem alterar `hideValues`. O script anterior à renderização usa a mesma regra. Escolher claro após essa migração continua válido, inclusive após recarregar. Um botão “Alternar tema” está disponível no cabeçalho. Os mecanismos existentes de atualização da PWA foram preservados.

`modules-refresh.css` estende a identidade aprovada aos componentes reais de resumo financeiro, contas, faturas, orçamento, análises, patrimônio, câmbio, lançamentos, cadastros, conciliação, agenda, treinos, metas, assistente, Mais e dados/backup. Inclui navegação financeira por abas, lançamento rápido no desktop, cabeçalhos compactos, cards e espaçamentos consistentes, formulários escuros e cores de resultado legíveis. Explicações da projeção ficam disponíveis em um detalhe expansível; os avisos de projeção incompleta continuam visíveis. As barras de recebido/pago usam somente os totais já calculados pelo produto.

O formato de dados e as regras de finanças, persistência, login e calendário não foram substituídos. Metas continua mostrando o estado vazio enquanto o produto não possui metas cadastradas; não foram copiadas metas ou conversas fictícias do mock-up.

Validação desta correção: 24 testes passaram, incluindo migração de preferência antiga com privacidade preservada, escolha posterior do claro, todos os módulos em desktop/celular, cards de contas e investimentos preenchidos por respostas simuladas, análise financeira, lançamento rápido, acesso e calendário. A rotina `docs/validation/capture-approved-modules.mjs` captura 16 telas em 1440 e 390 pixels, começando com a preferência antiga clara. As 32 verificações locais passaram, sem erros de execução nem rolagem horizontal. Imagens em `docs/validation/modules-local/`; evidências da versão pública são registradas separadamente em `docs/validation/modules-public/` após a publicação.
