# Finanças — primeira tela

Resumo mensal, realizado e pendente separados, seleção de moeda BRL/USD, saldos por conta e movimentações com busca e filtros. Abertura local de backup FinZen JSON: contas, categorias e transactions. Nenhum conteúdo do arquivo é enviado ou persistido; ao desmontar a tela ou recarregar, os dados pessoais saem da interface. O original permanece intacto.

O arquivo privado não está no repositório. Os exemplos e testes são sintéticos. O parser validou localmente o backup fornecido (5 contas, 376 movimentações). Validação inclui formato, IDs, referências de contas/categorias, moedas, datas e valores. Esta primeira tela é somente leitura; não importa para o Supabase e não serve como migração definitiva.

Os saldos são os informados no backup e não uma reconstrução histórica. O resultado mensal considera apenas transactions, separado por moeda e situação; não representa patrimônio nem conciliação contábil. Cartões, transferências, câmbio e investimentos exigem telas e conciliação posteriores para evitar dupla contagem.

Verificação: seis testes Playwright aprovados, incluindo filtros, separação de moedas/meses, realizado/pendente, arquivo inválido sem perda do conjunto anterior, ausência de envio de dados e descarte na recarga; navegação móvel sem transbordamento e shell offline. Build e lint aprovados.

## Projeção do fim do mês

Saldo das contas selecionadas + receitas e despesas pendentes com vencimento até o fim do mês escolhido, incluindo atrasadas. Não somar novamente os lançamentos pagos/recebidos. Moedas não são misturadas. Operações de investimentos vinculadas já ajustam o saldo de caixa; a projeção não trata ativos como dinheiro disponível nem projeta cotações. A busca e o filtro de situação afetam a lista, não a projeção; conta e moeda afetam ambos. Para meses anteriores ao snapshot ou arquivos sem data reconhecida, a projeção fica indisponível.

## Cartões e faturas — consulta local

Nova visão em Finanças compartilha o backup aberto com Resumo e contas, sem enviar dados nem persistir registros privados. Ao sair da rota ou recarregar, o arquivo precisa ser aberto novamente. O leitor agora aceita credit_cards e card_transactions e valida IDs, referência de cartão, categorias, datas e numeração de parcelas. Backups antigos sem essas tabelas continuam abrindo as contas.

Faturas agrupadas pelo fatura_referencia, e não pela data da compra. Cada linha soma apenas valor_parcela, sem multiplicar por parcelas nem somar valor_total. Registros pagos/abertos mantêm o status do arquivo; faturas com ambos são exibidas como registros mistos. Não há confirmação de pagamento bancário nem ação de pagar. Datas de fechamento/vencimento são os dias cadastrados, sem inferir regras de processamento do emissor. Limite cadastrado é informativo; limite disponível não é inferido.

Próximas faturas mostram somente compras/parcelas futuras em aberto já presentes no backup, sem gerar parcelas novas. Valores de cartão tratados em BRL conforme o formato legado, que não contém moeda por cartão. Câmbio e cartões em outras moedas exigem formato explícito antes de suporte.

Os valores dos cartões não entram automaticamente no saldo projetado, pois pagamentos de fatura podem já existir em transactions. A conciliação será uma etapa própria para evitar dupla contagem. Cartões inativos permanecem consultáveis para preservar o histórico.

Validação local do arquivo fornecido: 7 cartões e 358 registros, sem envio dos dados. Nove testes passaram, cobrindo parcela versus valor total, status misto, referências inválidas, navegação entre faturas e abas, filtro/busca e layout móvel sem transbordamento.

## Lançamentos — alterações de teste na sessão

A aba Lançamentos permite adicionar/editar receitas, despesas e transferências e confirmar pendências. Os dados ficam somente em memória; nenhuma alteração é enviada ao Supabase ou gravada no arquivo original. Ao trocar o backup, sair da rota ou recarregar, o estado é descartado. As menções anteriores a somente leitura descrevem as etapas iniciais; agora as alterações locais são explicitamente identificadas como testes.

Saldos do backup continuam sendo a base: operações já realizadas não são reaplicadas durante a abertura. Uma edição estorna somente o efeito anterior do registro e aplica o novo efeito, uma vez. Pendências não alteram saldo até confirmação. Transferências são uma operação local única com débito/crédito em contas diferentes da mesma moeda; não viram receita/despesa. Câmbio fica fora deste formulário. A projeção inclui transferências pendentes, com entradas e saídas mostradas na memória de cálculo; para todas as contas da mesma moeda elas se compensam.

A lista inclui as 16 transferências presentes no backup fornecido, sem reconstruir seus efeitos já incorporados ao saldo de referência. Formulário com valor decimal em centavos, descrição, data, conta, categoria e situação. Categorias digitadas são rótulos de teste. Filtros por mês/tipo/situação e busca por texto. Não há exclusão, recorrência, anexos nem gravação financeira em produção nesta etapa.

Verificação: build/lint aprovados; 11 testes aprovados. Casos cobrem centavos, confirmação repetida sem débito duplicado, edição de pago para pendente, conservação do total em transferências, bloqueio de mesma conta/câmbio, criação/edição/confirmação no celular, cancelamento do diálogo e descarte após recarga. O arquivo original não foi modificado.

## Melhorias de entrada: valor, descrição e compra no cartão

Valor agora tem máscara de centavos: apenas dígitos permanecem no campo; últimos dois dígitos são os centavos (123456 → 1.234,56). Colagem de valor monetário formatado também é normalizada. Limite de valor preservado e validado novamente ao salvar.

Descrição sugere até seis combinações de descrição/categoria do histórico local correspondente ao tipo: receitas, despesas ou compras de cartão. Selecionar sugestão preenche ambos os campos, com categoria editável. Não há IA nem envio a serviços. Combinações ambíguas de categoria aparecem como opções distintas; parcelas repetidas não duplicam a mesma sugestão.

Novo lançamento agora inclui Compra no cartão, para cartão ativo. Campos: valor total em BRL, data da compra, primeira fatura explícita, número de parcelas (1–120) e categoria. A soma em centavos das parcelas é exatamente o total; diferenças de um centavo são distribuídas pelas primeiras parcelas. A primeira fatura deve ser no mês da compra ou depois; a regra de fechamento não é inferida. Ao salvar, abre Cartões e faturas no mês escolhido. Os registros ficam em aberto e não afetam os saldos das contas. Nesta etapa, criação de compra não inclui edição/reparcelamento de compras antigas.

13 testes aprovados, incluindo digitação com máscara, bloqueio visual de letras, sugestões e categoria editável, compra com parcelas e passagem de ano, preservação de saldo das contas e total exato. Tudo continua restrito à sessão de teste.

## Gestão de compras, recorrência e estornos

Autocomplete agora recupera também valor e conta (ou cartão) da sugestão selecionada. A ordenação usa data de registro/atualização quando disponível e data do lançamento como alternativa. Descrição, categoria, conta e valor permanecem editáveis.

Compra parcelada aceita valor total ou valor de cada parcela. No segundo modo, não divide novamente: total = valor informado × quantidade. Primeira fatura sugerida a partir da data da compra, dia de fechamento e vencimento do cartão, avançando por faturas cujos débitos estão todos pagos. No dia do fechamento, considera-se o ciclo seguinte. Fechamentos no dia 29–31 são limitados ao último dia do mês. A escolha continua visível e editável; não é permitido criar compra em fatura anterior à sugerida. Não existe conexão bancária para confirmar processamento ou horário de corte do emissor. Verificação local no backup: cartão Amazon → primeira fatura 2026-11 para compra em 2026-10-17.

Recorrência mensal é independente de parcelamento. Guarda um modelo local, cria 12 previsões de valor integral e gera meses adicionais ao navegar para períodos futuros. IDs determinísticos evitam duplicação. Excluir um mês cria uma exceção para ele não reaparecer; excluir este e os próximos encerra a recorrência. Alterações futuras preservam os registros anteriores. Nenhuma cobrança real é processada e a recorrência não continua fora da sessão.

Cartões e faturas agora oferece Editar, Excluir e Estornar em cada lançamento. Nas compras com purchase_group_id conhecido, é possível aplicar edição/exclusão ao registro, a este e próximos, ou a toda a compra, inclusive anteriores. Sem grupo identificado, somente o registro individual é alterado. Edição em lote usa valor por lançamento, mantém quantidade/número de parcelas e não muda datas de todos em bloco. A exclusão tem confirmação com escopo e quantidade; remove créditos vinculados aos registros excluídos.

Estorno parcial ou total do lançamento selecionado gera crédito negativo separado na fatura escolhida, mantendo o original. Em compra parcelada, o limite é o da parcela escolhida, não de toda a compra. Não permite estornar mais que o valor restante nem reduzir o original abaixo dos créditos já registrados. É registro de simulação, não solicitação de reembolso ao banco/loja. Todas essas operações preservam saldos das contas.

Validação: build/lint e 18 testes aprovados; inclui conta/valor recuperados, primeira fatura fechada/paga, valor de parcela sem nova divisão, recorrência ampliada sem duplicação, edição/cancelamento futuro, exceção de um mês, estorno parcial com limite e exclusão com confirmação. Grupos do backup lidos localmente, sem exportação privada para código ou serviços. UI móvel testada sem transbordamento horizontal.

## Cards de contas e cartões como atalhos

Os cards de conta selecionam a conta, limpam busca/situação da lista e levam o foco para suas movimentações no mês corrente da consulta. Os cards de cartão fazem o mesmo para as compras da fatura selecionada. O título identifica o destino e há opção de voltar a todas as contas/cartões. São botões nativos com nome acessível, foco visível e acionamento por teclado; não mudam dados nem descartam a sessão de teste.

Teste de navegação cobre conta e cartão, limpeza dos filtros, conteúdo correto, foco na lista, acionamento por Enter, retorno a todos e layout móvel.

## Conciliação de faturas (sessão de testes)
Abra um cartão em Cartões e faturas para definir uma conta BRL por fatura. Faturas abertas sem conta deixam a projeção explicitamente incompleta. O mês da fatura determina a previsão de vencimento; pendências antigas também entram.
Despesas existentes podem ser vinculadas manualmente sem novo débito. Cada despesa só pode pertencer a uma fatura; valores acima do restante não são vinculáveis. Registros já pagos no backup compõem a base e não exigem novo pagamento. Vincule pagamentos apenas aos registros ainda abertos. Não há reconhecimento automático por descrição.
Novo pagamento pode ser parcial, pago ou previsto. Pago usa o mesmo ajuste de saldo dos lançamentos; previsto é descontado uma única vez na projeção. Para editar um pagamento vinculado, desvincule, edite em Lançamentos e vincule novamente. Desvincular preserva a despesa. Estornos abertos reduzem a fatura correspondente, sem converter excedente em saldo bancário. Todos os ajustes continuam somente em memória.

## Conciliação de saldos por conta
A aba Conciliação compara lançamentos por CSV e registra a conferência do saldo final. O importador aceita colunas Data, Descrição e Valor ou Débito e Crédito, com datas DD/MM/AAAA ou AAAA-MM-DD e valores decimais em formato brasileiro ou internacional. Valores debitados podem vir negativos ou identificados por D; créditos, positivos ou C. Arquivos têm limite de 5 MB e 5.000 linhas.
O TUUDO vincula automaticamente apenas itens únicos com mesma data e mesmo valor; sugestões próximas ficam para confirmação manual. A tela destaca itens do extrato sem par no TUUDO, lançamentos pagos da conta sem par no extrato e diferenças de valor em vínculos confirmados. Transferências são comparadas no sentido da conta selecionada. Vínculos e linhas importadas ficam no retrato financeiro e no backup completo; reimportar o mesmo arquivo na mesma conta é bloqueado. Excluir um lote apaga somente a cópia do extrato e seus vínculos, preservando os lançamentos financeiros.
Também é possível registrar o saldo do extrato, a data de referência, o saldo atual que o TUUDO registrou no momento da conferência e uma observação. A diferença é calculada como extrato menos TUUDO; valores positivos significam que o extrato está acima e negativos que está abaixo. Importar, vincular ou registrar um saldo não altera saldos nem cria lançamentos. O TUUDO não reconstrói saldos históricos por dia. Os valores de NOMAD e RICO são exibidos na moeda da conta, sem converter USD para BRL.

## Contas, cartões e pagamento no topo
A aba Contas e cartões permite criar e editar os cadastros e definir uma conta BRL padrão por cartão. Essa conta alimenta a projeção das faturas ainda sem exceção. Arquivar conta e desativar cartão preservam histórico; exclusão exige confirmação e só permite cadastros sem vínculos (contas também sem saldo). Saldo e moeda de contas existentes permanecem preservados; novas contas aceitam saldo inicial não negativo. Contas arquivadas deixam as opções de novos lançamentos e pagamentos, mantendo consultas históricas.
Ao abrir um cartão, o foco e a rolagem levam ao pagamento no topo, antes das compras. Pagar fatura abre um diálogo com a conta padrão ou a exceção daquela fatura. Escolher outra conta não altera o cadastro do cartão. Cada pagamento registra a própria conta; pagamentos parciais podem usar contas diferentes.
As opções são Total (saldo ainda sem pagamento), Parcial (valor informado) e Quitar com ajuste do valor cobrado. Esta última registra a diferença positiva ou negativa com motivo e data separadamente das compras. Valores são calculados em centavos. Não há débito real: a despesa paga ajusta o saldo da sessão; a prevista reserva o valor na projeção e pode ser marcada como paga depois, debitando uma única vez.
Desvincular preserva a despesa e o ajuste; não é estorno de pagamento. Estornos bancários ou desfazer pagamento requerem revisão separada. O saldo conciliado aparece no topo e a fatura quitada na sessão é identificada no cartão; a lista de compras mantém a situação original dos registros do backup.
Validação: testes de pagamentos com diferenças para mais e menos, preservação das compras e da conta padrão, previsão seguida de confirmação sem duplicidade, exclusão protegida, cadastro e fluxo completo em celular. Captura visual local em docs/validation/pagamento-fatura-mobile.png (dados fictícios, não versionada).

## Navegação dos cadastros — 18/10/2026
As abas financeiras agora usam Cadastros e Faturas para distinguir manutenção de contas/cartões da consulta e pagamento de faturas. Ao editar conta/cartão ou abrir novo cadastro, a tela rola até o formulário e o foco vai ao campo Nome, inclusive ao clicar novamente no mesmo cadastro. Teste cobre computador e celular. Suíte completa: 26 testes aprovados; build e lint aprovados.

## Investimentos — operações e proventos
Patrimônio mostra posições importadas e operações registradas de NOMAD/RICO. Compras aumentam quantidade e custo da posição; vendas reduzem a quantidade e o custo médio proporcional; não é possível vender mais unidades do que a posição disponível. O valor atual das compras é uma estimativa a partir do valor de mercado por unidade da última posição conhecida; ativos sem cotação usam o valor da compra como ponto de partida. Não há cotação automática.
Dividendos, JCP, rendimentos de fundos e outros proventos ficam registrados em separado, com total anual e histórico. BRL é a base dos resumos. Para operações em USD, a pessoa informa a cotação usada e o registro guarda moeda, valor e equivalência em reais. Taxas são opcionais. O histórico permite editar, excluir e filtrar operações.
As posições importadas são uma fotografia do saldo-base. Para evitar reaplicar compras que já estejam nessa fotografia, novas operações anteriores à data-base são bloqueadas. Cada nova operação seleciona a conta de caixa associada (NOMAD/RICO); a moeda da operação precisa corresponder à moeda da conta. Compras debitam valor e taxas; vendas e proventos creditam o valor líquido. Editar ou excluir uma operação conciliada reverte seu efeito e aplica o novo efeito uma vez. Operações antigas, criadas antes da conciliação, não são recalculadas retroativamente; ao editar uma, apenas o novo valor movimenta o saldo, e excluí-la não estorna caixa que nunca foi lançado. O saldo em caixa e o valor estimado dos ativos permanecem separados. Não registre a mesma operação também em Lançamentos. Nenhuma ordem é enviada à corretora. As operações ficam no mesmo retrato financeiro do app e entram no backup completo.
Validação: testes cobrem compra, venda, provento em USD, limite da posição, data-base, débito/crédito da conta, edição e exclusão sem duplicar o efeito, moeda incompatível, preservação das contas vinculadas e backup completo; teste de fluxo em celular confirma a atualização do saldo NOMAD.


## Importação assistida de extrato CSV ou PDF
Na Conciliação, os itens sem correspondência podem ser revisados por categoria e importados em lote como receitas ou despesas pagas conforme o sinal do extrato. Descrições idênticas a um lançamento existente, na mesma conta, data, tipo e valor, são vinculadas em vez de duplicadas. Os saldos atuais não são alterados, pois a importação serve para completar o histórico já representado pelo saldo-base. Itens ambíguos devem ser revisados antes de importar. Além de CSV, são aceitos PDFs digitais de até 10 MB e 100 páginas com texto selecionável; a extração é local no aparelho, sem IA e sem envio do arquivo a terceiros. PDFs escaneados sem camada de texto e OFX não são aceitos. A integração do Telegram não importa extratos: nela, fotos de comprovantes geram prévias de despesas separadas da conciliação.

## Metas e simulador
A nova visão Metas e custos guarda metas de economia dentro do snapshot financeiro e acompanha o valor atualizado manualmente. Criar ou atualizar meta não movimenta contas. O simulador estima o custo acumulado a partir do gasto mensal, período e inflação anual informada; a inflação é uma hipótese editável, sem previsão de mercado ou cálculo de rendimento.
# Orçamento por categoria

Em **Finanças → Orçamento**, escolha o mês e defina um limite para cada categoria. O TUUDO soma os gastos do mês naquela categoria, compara com o valor planejado e mostra o saldo disponível. Ao chegar a 80% do limite, aparece “Quase no limite”; ao atingir ou ultrapassar 100%, aparece “Limite ultrapassado”. Conta e cartão são consolidados pelo mesmo relatório para evitar somar a fatura novamente. Os limites são separados por mês e moeda e ficam sincronizados na conta autenticada.

