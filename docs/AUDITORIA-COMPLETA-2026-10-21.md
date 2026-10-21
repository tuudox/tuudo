# Auditoria do TUUDO — correções aplicadas em 21/10/2026

## Escopo e limite

Revisão estática do código, das regras financeiras e de investimentos, dos módulos de agenda, treinos e embarques, das políticas Supabase/RLS, dos fluxos de backup, dos cabeçalhos de segurança, da documentação, do lint, do build e dos testes automatizados. A revisão não navegou pelas telas autenticadas do navegador nem capturou telas em execução; portanto, validação visual de celular e desktop ainda é uma etapa separada. Os achados de UI se limitam ao código e a testes automatizados.

Não foram fornecidas diretrizes contábeis ou fiscais próprias. A revisão financeira avalia coerência interna e usa referências oficiais para apuração de renda variável; ela não certifica conformidade fiscal ou contábil.

## Correções aplicadas

- Orçamentos agora são separados por moeda na tabela, na chave única, nos filtros, nas telas e no backup. Registros antigos recebem BRL. A migração nova preserva a estrutura existente.
- O gasto por categoria soma compras no cartão e lançamentos de conta, desconta estornos e ignora o movimento que paga a fatura, evitando duplicidade. A moeda também limita quais contas participam dos relatórios.
- Os relatórios dizem quando entradas, saídas e resultado incluem pendências. O valor pendente fica separado e a projeção de caixa tem seu próprio cartão.
- O snapshot financeiro é validado antes de ser exibido ou gravado. A validação verifica estrutura, vínculos, datas, moedas, valores e operações de investimento, além da validação usada em backup/restauração. RLS continua isolando os dados por usuário.
- Compras de investimento incluem taxas no custo de aquisição e no débito da conta; vendas e proventos são líquidos das taxas. Vendas acima da posição registrada são recusadas. Cotações em USD usam câmbio declarado e histórico identifica preços antigos.
- A interface não promete apuração de imposto de renda: rentabilidade e custo da carteira continuam como estimativas antes dos tributos. A apuração de renda variável exige regras por classe, compensação de prejuízos, retenções e documentos fiscais, que o app não implementa.
- Datas de embarque, vencimento de cursos e horas extras são validadas tanto na aplicação quanto na função de restauração Supabase. Desembarque anterior ao embarque é rejeitado, intervalos que se sobrepõem não podem ser cadastrados e os totais anuais unem intervalos para não contar os mesmos dias duas vezes.
- A restauração de backup agora atualiza tarefas, finanças, agenda e embarques dentro de uma única chamada transacional. Se um dos grupos falhar na validação ou gravação, toda a restauração é revertida. A tela deixou de fazer chamadas separadas para agenda e embarques.
- O site recebeu `nosniff`, política de referenciador, proteção contra framing, restrição de permissões do navegador e CSP em modo de relatório. Os relatórios agora chegam ao endpoint `/api/csp-report`, que limita tamanho e lote e grava somente diretiva e origens, removendo caminhos e parâmetros potencialmente pessoais.
- O índice que faltava em `agenda_reminder_deliveries.event_id` foi adicionado e aplicado ao Supabase para acelerar consultas relacionadas ao evento. A verificação do advisor não apontou outros itens de performance além desse índice.
- Chaves duplicadas dos importadores foram consolidadas. Os mapas preservam os aliases mais completos de exercícios; o lint não aponta mais duplicidades nesses arquivos.
- A biblioteca de exercícios é carregada quando a busca, a ficha personalizada ou a visualização do exercício precisa dela. O bloco de entrada da área de treinos caiu de cerca de 1,01 MB para cerca de 136 KB no build. Catálogo e imagens de exercícios saíram do cache offline inicial, que antes incluía cerca de 5,55 MB de recursos.
- README, documentação de operação e documentação da Agenda foram atualizados para descrever módulos sincronizados, backup completo, eventos próprios do TUUDO, integração Google somente leitura e dependências das notificações.
- A compra de investimento inclui as taxas no valor equivalente em reais. O teste de carteira também cobre captura diária de histórico e cotações manuais.

## Pontos de arquitetura e limitações

Os dados financeiros permanecem em um snapshot JSONB isolado por RLS. A validação na aplicação reduz corrupção e falhas de leitura/gravação, mas não substitui integridade relacional no banco. Uma migração gradual de movimentos, faturas, operações e vínculos para tabelas normalizadas é melhoria de arquitetura, não uma correção segura para fazer automaticamente junto das mudanças desta rodada.

O CSP permanece em modo de relatório para observar incompatibilidades sem bloquear recursos. A proteção contra senhas vazadas não foi habilitada porque a organização está no plano Free; a documentação atual do Supabase informa que esse recurso exige Pro ou superior. `pg_net` (0.20.4) aparece instalado em `public`, não é relocável e atende dois jobs ativos do `pg_cron` que enviam lembretes. Mover ou recriar a extensão sem um plano de migração validado pode interromper as notificações.

As alterações de moeda, restauração e índice de lembretes estão registradas em migrações locais e aplicadas no projeto de produção. O build correspondente foi publicado pela Vercel.

O cálculo de investimento não substitui corretora, nota de negociação ou contador. Regras tributárias variam por ativo e operação. Referências oficiais: [Ganho líquido](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/renda-variavel/bolsa-de-valores-1/ganho-liquido), [Bolsa de valores](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/renda-variavel/bolsa-de-valores-1/bolsa-de-valores), [Deduções](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/renda-variavel/bolsa-de-valores-1/deducoes) e [Fundos de investimento](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/renda-variavel/fundos-de-investimento-no-brasil).

## Validação

`npm run lint` concluiu sem erros e manteve seis avisos `react(set-state-in-effect)` em sincronizações de estado com dados externos ou troca de conta. `npm run build` concluiu com sucesso; o catálogo de exercícios continua como chunk carregado sob demanda (~834 KB), enquanto a entrada da área de treinos permanece em ~136 KB. O cache inicial do PWA ficou em ~3 MB. Foram aprovados 39 testes unitários de backup, offshore, biblioteca de exercícios, finanças, investimentos e coleta CSP; `git diff --check` não encontrou erros de whitespace.

A revisão visual manual completa em celular e desktop ainda não foi feita: os testes locais de interface foram bloqueados por restrição de loopback. As migrações de orçamento/moeda, restauração e índice de lembretes foram aplicadas ao Supabase e verificadas. A criação de uma ramificação de staging foi tentada, mas o plano Free não oferece branching. O código foi publicado em produção na Vercel no commit `fe1eb93` e o deploy foi confirmado como pronto.
