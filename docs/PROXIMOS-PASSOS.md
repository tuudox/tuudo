# Retomada do TUUDO

Pendências registradas em 17/10/2026. Em 18/10/2026, o usuário pediu continuar e autorizou a retomada pelas correções de navegação abaixo. Não agendar trabalho automaticamente.

## Correções solicitadas para a próxima etapa

1. Implementado: ao editar cartão ou conta, ou abrir novo cadastro, levar a rolagem ao formulário e o foco ao campo Nome, inclusive ao reabrir o mesmo cadastro. Verificação em computador e celular.
2. Implementado: abas Cadastros para contas e cartões e Faturas para compras, parcelas e pagamentos. Textos de orientação e testes acompanham os novos nomes.

## Integração de agenda na página Hoje

O usuário pediu mostrar seus compromissos reais na página Hoje, conectando Google Agenda e/ou iCloud. A captura enviada mostra grupos Gmail e iCloud no aplicativo Calendário do iPhone; essa exibição conjunta não comprova sincronização entre os provedores. Há ainda outro grupo de conta visível parcialmente. Não presumir que conectar apenas Google trará todos os eventos.

Na retomada, identificar em qual calendário o usuário costuma salvar os compromissos e permitir selecionar os calendários exibidos. Proposta inicial: consulta de eventos com horário, duração e origem, começando pelo Google se ele contiver os compromissos principais; avaliar a conexão iCloud para os demais. Criar e editar eventos ficam para etapa posterior. Verificar possíveis calendários duplicados sem presumir que títulos iguais significam eventos idênticos. Não migrar, excluir ou publicar calendários para viabilizar a integração. Nenhuma conexão ou alteração de agenda foi feita nesta etapa.

Confirmação pelas capturas posteriores: o calendário padrão selecionado é “Marcio Vinicius”, dentro do grupo Gmail. O usuário cria eventos pelo aplicativo Calendário do iPhone. Portanto, começar pela conexão Google e selecionar esse calendário para a página Hoje. Não é necessário mudar seu hábito de criar eventos pelo iPhone. Os calendários iCloud continuam separados e não devem ser considerados incluídos nessa primeira conexão. O endereço da conta correspondente ao grupo Gmail ainda deve ser confirmado no momento da autorização, sem presumir que seja a outra conta Google exibida nas capturas.

## Sequência recomendada, ainda não autorizada para execução

1. Aplicar as duas correções acima e revisar a navegação no celular.
2. Conferir com o backup os saldos, pagamentos parciais e totais, ajustes, estornos e saldo projetado. Preservar a interpretação dos saldos já realizados e evitar duplicidade de pagamentos.
3. Implementar persistência financeira de testes no ambiente exclusivo do TUUDO, com isolamento por usuário, controle de acesso, importação revisável e prevenção de duplicatas. Hoje os ajustes financeiros ficam apenas na memória e desaparecem ao recarregar. Preservar integralmente FinZen e GymVym; nenhuma escrita nos bancos antigos ou uso das suas credenciais.
4. Construir orçamento por categoria usando as categorias e os orçamentos do backup, diferenciando consumo de cartão do pagamento da fatura para evitar contar a mesma despesa duas vezes.
5. Depois da validação do núcleo financeiro, avançar para investimentos, câmbio e patrimônio, conforme a prioridade do usuário.

Base anterior: cadastro de contas e cartões, conta padrão por cartão, exceção por fatura e pagamento total/parcial/com ajuste. Google Agenda: implementação inicial somente leitura e configuração Google preparadas em 18/10/2026; a autorização real e a conferência dos eventos pelo usuário permanecem pendentes (ver AGENDA.md). A persistência financeira permanece pendente.
