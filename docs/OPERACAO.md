# Operação e publicação — 17/10/2026

## Endereço principal

https://tuudo-tuudox.vercel.app/ é o endereço estável. URLs com identificador de implantação apontam para versões específicas e não recebem as próximas mudanças.

Vercel: projeto tuudo, prj_0vkagG9QHbDZLjdollEufrMfF2zN. Supabase exclusivo: iqsuankjqwpklwvlnfgy, organização tuudo, São Paulo.

## Publicação e Git

A integração GitHub da Vercel está conectada a tuudox/tuudo. A instalação GitHub está restrita a esse repositório. A conta tuudox foi adicionada ao Git Credential Manager sem remover as contas existentes. O histórico local acompanha origin/main.

As variáveis públicas do Supabase estão configuradas nos ambientes production, preview e development. A proteção da Vercel foi mantida. Nenhuma chave administrativa é incluída no cliente ou no repositório.

## Autenticação

Site URL: https://tuudo-tuudox.vercel.app. URLs de retorno explícitas incluem / e /recuperar no endereço estável e nos endereços locais autorizados. Links antigos da primeira prévia continuam permitidos para e-mails já enviados.

Cadastro e recuperação estão implementados. O usuário confirmou a criação da própria conta. O ensaio final de entrega e troca de senha deve ser concluído pelo titular na própria caixa de entrada, sem compartilhar senhas. Por escolha do usuário, permanece o envio padrão do Supabase até existir domínio e serviço de envio exclusivos.

A proteção contra senhas vazadas depende do plano Pro e não foi ativada; nenhum plano pago foi contratado.

## Backup das tarefas

Primeiro arquivo salvo em .backups/, pasta ignorada pelo Git. Formato JSON tuudo.tasks.backup, versão 1, com projeto, data e tables.tasks. O primeiro snapshot continha zero tarefas. O ensaio de restauração passou em tabela temporária, incluindo uma linha sintética para verificar a fidelidade dos campos; a transação foi revertida e a produção permaneceu intacta.

Automação Backup diário TUUDO: todos os dias às 22h, America/Sao_Paulo, com notificações apenas em falhas. Executada pelo Codex local; depende da disponibilidade do computador, aplicativo e conexão Tuudo. Verificar execuções no aplicativo. Este é um backup dos dados de tarefas, não uma cópia integral de usuários, autenticação ou infraestrutura. Novas tabelas precisam ser adicionadas ao escopo antes de usar novos módulos com dados reais. Os arquivos ficam neste computador; cópia externa ainda não foi configurada.

## Validação existente

Build, lint e quatro testes Playwright aprovados. Login, captura, conclusão, recarga, saída e isolamento entre duas contas foram validados com contas temporárias removidas depois do teste. RLS por operação e acesso anônimo negado passaram em teste transacional. Finanças, Treinos, Agenda, Metas e Assistente ainda usam exemplos.

FinZen e GymVym permanecem preservados e não compartilham recursos com este projeto.

## Agenda Google — 18/10/2026
Integração inicial somente leitura nas páginas Hoje e Agenda, por autorização Google independente do login Supabase. Projeto Google exclusivo TUUDO (tuudo-512004), sem faturamento vinculado. Configuração e limites em AGENDA.md. A autorização é temporária e os eventos ficam em memória; não foram criadas tabelas nem ampliado o escopo do backup. A autorização real pelo titular ainda precisa ser concluída após publicar.
