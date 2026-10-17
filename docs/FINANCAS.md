# Finanças — primeira tela

Resumo mensal, realizado e pendente separados, seleção de moeda BRL/USD, saldos por conta e movimentações com busca e filtros. Abertura local de backup FinZen JSON: contas, categorias e transactions. Nenhum conteúdo do arquivo é enviado ou persistido; ao desmontar a tela ou recarregar, os dados pessoais saem da interface. O original permanece intacto.

O arquivo privado não está no repositório. Os exemplos e testes são sintéticos. O parser validou localmente o backup fornecido (5 contas, 376 movimentações). Validação inclui formato, IDs, referências de contas/categorias, moedas, datas e valores. Esta primeira tela é somente leitura; não importa para o Supabase e não serve como migração definitiva.

Os saldos são os informados no backup e não uma reconstrução histórica. O resultado mensal considera apenas transactions, separado por moeda e situação; não representa patrimônio nem conciliação contábil. Cartões, transferências, câmbio e investimentos exigem telas e conciliação posteriores para evitar dupla contagem.

Verificação: seis testes Playwright aprovados, incluindo filtros, separação de moedas/meses, realizado/pendente, arquivo inválido sem perda do conjunto anterior, ausência de envio de dados e descarte na recarga; navegação móvel sem transbordamento e shell offline. Build e lint aprovados.
