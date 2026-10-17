# Finanças — primeira tela

Resumo mensal, realizado e pendente separados, seleção de moeda BRL/USD, saldos por conta e movimentações com busca e filtros. Abertura local de backup FinZen JSON: contas, categorias e transactions. Nenhum conteúdo do arquivo é enviado ou persistido; ao desmontar a tela ou recarregar, os dados pessoais saem da interface. O original permanece intacto.

O arquivo privado não está no repositório. Os exemplos e testes são sintéticos. O parser validou localmente o backup fornecido (5 contas, 376 movimentações). Validação inclui formato, IDs, referências de contas/categorias, moedas, datas e valores. Esta primeira tela é somente leitura; não importa para o Supabase e não serve como migração definitiva.

Os saldos são os informados no backup e não uma reconstrução histórica. O resultado mensal considera apenas transactions, separado por moeda e situação; não representa patrimônio nem conciliação contábil. Cartões, transferências, câmbio e investimentos exigem telas e conciliação posteriores para evitar dupla contagem.

Verificação: seis testes Playwright aprovados, incluindo filtros, separação de moedas/meses, realizado/pendente, arquivo inválido sem perda do conjunto anterior, ausência de envio de dados e descarte na recarga; navegação móvel sem transbordamento e shell offline. Build e lint aprovados.

## Projeção do fim do mês

Saldo das contas selecionadas no backup + receitas pendentes − despesas pendentes com vencimento até o fim do mês escolhido, incluindo atrasadas. Não somar novamente os lançamentos pagos/recebidos. Moedas não são misturadas. A busca e o filtro de situação afetam a lista, não a projeção; conta e moeda afetam ambos. Para meses anteriores ao snapshot ou arquivos sem data reconhecida, a projeção fica indisponível. A estimativa ainda não concilia faturas, transferências, câmbio ou investimentos em tabelas próprias.

## Cartões e faturas — consulta local

Nova visão em Finanças compartilha o backup aberto com Resumo e contas, sem enviar dados nem persistir registros privados. Ao sair da rota ou recarregar, o arquivo precisa ser aberto novamente. O leitor agora aceita credit_cards e card_transactions e valida IDs, referência de cartão, categorias, datas e numeração de parcelas. Backups antigos sem essas tabelas continuam abrindo as contas.

Faturas agrupadas pelo fatura_referencia, e não pela data da compra. Cada linha soma apenas valor_parcela, sem multiplicar por parcelas nem somar valor_total. Registros pagos/abertos mantêm o status do arquivo; faturas com ambos são exibidas como registros mistos. Não há confirmação de pagamento bancário nem ação de pagar. Datas de fechamento/vencimento são os dias cadastrados, sem inferir regras de processamento do emissor. Limite cadastrado é informativo; limite disponível não é inferido.

Próximas faturas mostram somente compras/parcelas futuras em aberto já presentes no backup, sem gerar parcelas novas. Valores de cartão tratados em BRL conforme o formato legado, que não contém moeda por cartão. Câmbio e cartões em outras moedas exigem formato explícito antes de suporte.

Os valores dos cartões não entram automaticamente no saldo projetado, pois pagamentos de fatura podem já existir em transactions. A conciliação será uma etapa própria para evitar dupla contagem. Cartões inativos permanecem consultáveis para preservar o histórico.

Validação local do arquivo fornecido: 7 cartões e 358 registros, sem envio dos dados. Nove testes passaram, cobrindo parcela versus valor total, status misto, referências inválidas, navegação entre faturas e abas, filtro/busca e layout móvel sem transbordamento.
