# TUUDO no Telegram

O bot usa a Bot API do Telegram e funções do Supabase já usado pelo TUUDO. A primeira versão não usa IA, OCR nem serviços pagos: interpreta formatos conhecidos em português e pede confirmação antes de registrar. Texto de observação pode acompanhar uma despesa ou compromisso; fotos e PDFs ainda não são lidos.

## Ativação

1. No Telegram, abra `@BotFather`, envie `/newbot`, escolha um nome e um usuário para o bot. Guarde o token que o BotFather mostrar em local seguro.
2. No projeto Supabase `iqsuankjqwpklwvlnfgy`, abra **Project Settings → Edge Functions → Secrets** e cadastre `TELEGRAM_BOT_TOKEN` com o token do BotFather.
3. Crie um segredo aleatório com letras, números, `_` e `-` (pelo menos 32 caracteres) e cadastre como `TELEGRAM_WEBHOOK_SECRET` nos mesmos Secrets. Não envie esses valores pelo chat nem os coloque no código do TUUDO.
4. A função `telegram-bot` precisa estar publicada com a verificação JWT desligada; ela autentica cada chamada do Telegram pelo cabeçalho de segredo. O endpoint publicado é `https://iqsuankjqwpklwvlnfgy.supabase.co/functions/v1/telegram-bot`.
5. Configure o webhook do bot para esse endpoint, enviando `secret_token` igual ao valor de `TELEGRAM_WEBHOOK_SECRET` e os eventos `message` e `callback_query`. Faça essa configuração em um cliente HTTP local para não expor o token do BotFather no histórico do navegador.
6. Publique o TUUDO, entre em **Mais → TUUDO no Telegram**, gere o código de vinculação e envie `/start CÓDIGO` ao bot em uma conversa privada.

O código de vinculação dura 10 minutos, é usado uma vez e é guardado no banco apenas como hash. A conexão pode ser removida na mesma tela ou com `/sair` no Telegram.

## Mensagens reconhecidas

- Consultas: `saldo`, `despesas do mês`, `agenda hoje`, `agenda amanhã`.
- Despesas: `gastei 42,50 no almoço`; `despesa pendente de 80 reais na farmácia`; `gastei 64,16 de GNV no cartão Bradesco`. Pode incluir `ontem`, uma data `dd/mm` ou `nota: ...`.
- Compromissos: `marcar dentista amanhã às 14h`; `marcar reunião 25/10 às 10:30 nota: levar os exames`.

O bot apresenta a conta ou cartão, o valor ou o horário detectado e aguarda o botão **Confirmar e salvar**. Compras com cartão são incluídas na fatura prevista do cartão informado e ficam em aberto; o saldo da conta bancária não é alterado. Se o cartão não puder ser identificado sem ambiguidade, o bot pede que você especifique um cadastrado no TUUDO. Despesas sem indicação de cartão vão para a primeira conta ativa em reais, que aparece na prévia. A consulta de despesas soma gastos em conta e compras por cartão sem duplicar pagamentos de faturas. Compromissos recebem, por padrão, duração de uma hora e lembrete 15 minutos antes. Use apenas conversa privada com o bot. O Telegram não oferece criptografia de ponta a ponta em conversas com bots.

## Panorama semanal de investimentos

Depois de publicar a migration e a Edge Function `telegram-weekly-investment-news`, o usuário pode ativar **Mais → TUUDO no Telegram → Panorama semanal**. Com a opção ligada e um chat vinculado, o TUUDO envia às segundas-feiras às 8h (`America/Sao_Paulo`) até cinco notícias da semana de segunda a domingo anterior, sobre ações brasileiras, FIIs, juros, resultados corporativos e regulação. O agendamento do banco usa `11:00 UTC`, correspondente às `08:00` no fuso `America/Sao_Paulo` usado atualmente pelo projeto.

A coleta usa a busca pública JSON do GDELT, sem chave ou API paga, e aceita apenas páginas HTTPS de órgãos oficiais e veículos pré-selecionados. O TUUDO consulta a página original e exige data e metadados legíveis; itens sem verificação são omitidos. O texto factual é baseado no título/descrição publicados pela fonte. O impacto é uma leitura genérica, marcada como interpretação e incerteza; não é recomendação nem previsão de retorno. Se menos de cinco notícias passarem pela validação, o envio explica o motivo. O TUUDO não usa IA para compor este panorama.

O panorama é independente da tarefa semanal do ChatGPT. Não existe endpoint no projeto autorizado a receber o resultado dessa tarefa e nenhuma integração com ela foi criada.

## Resumo diário configurável

Em **Mais → TUUDO no Telegram**, com o chat vinculado, o usuário pode ligar ou desligar o resumo diário, escolher os dias da semana e o horário entre 06:00 e 22:45 em intervalos de 15 minutos. O fuso é sempre `America/Sao_Paulo`. Contas existentes mantêm o padrão anterior: todos os dias às 7h. Novas conexões sem preferência gravada também usam esse padrão até o usuário alterar a configuração.

O cron do Supabase chama a Edge Function a cada 15 minutos; a função filtra os destinatários pelo horário e dia configurados antes de carregar agenda, tarefas, Google Agenda ou dados financeiros. O registro por usuário e data continua evitando duplicidade. A tabela `telegram_morning_preferences` tem RLS por usuário; segredos e conteúdo do resumo não são expostos pelo diagnóstico do app.

## Diagnóstico e acessibilidade

Em **Mais → Saúde do app**, o diagnóstico mostra a conexão do aparelho, o estado do PWA, permissões de notificação, alterações de treino pendentes e o estado das conexões Telegram/Google. A checagem pode ser repetida manualmente e não altera os dados. Em Preferências, o usuário pode aumentar o texto baseado em escala e reforçar contraste, foco e bordas.

### Credenciais, implantação e uso

- Não há variáveis novas nem chave de notícias para configurar. A função reaproveita `TELEGRAM_BOT_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY` e o segredo `tuudo_push_cron_secret` no Supabase/Vault; o código não lê nem expõe esses valores no navegador.
- A função precisa ser publicada com a verificação JWT da plataforma desligada, pois ela aceita chamadas autenticadas pelo próprio código: token de cron validado no Vault para a rotina e JWT de usuário validado no Supabase Auth para o teste manual.
- Aplicar `supabase/migrations/20261030122833_telegram_weekly_investment_news.sql` e publicar as funções no projeto TUUDO. Como o repositório não possui `supabase/config.toml`, publique a nova função com a verificação JWT da plataforma desligada (a própria função valida o JWT de usuário ou o segredo de cron): `supabase functions deploy telegram-weekly-investment-news --no-verify-jwt`. Publique também `telegram-bot` com `supabase functions deploy telegram-bot --no-verify-jwt` para aplicar o limite de tentativas do código de vinculação. A migration instala o agendamento semanal e as tabelas/RLS do recurso.
- Em **Mais → TUUDO no Telegram**, vincule o chat pelo código temporário, ative **Receber o panorama semanal** e use **Enviar panorama de teste agora**. O teste consulta a semana anterior naquele momento e verifica tanto a busca quanto o envio real ao chat. A opção semanal começa desligada.
- O histórico, acessível apenas ao dono da conta pela RLS, registra semana, conteúdo, fontes e estado (`Enviado`, `Falhou` ou `Em andamento`). Um envio semanal já iniciado não é repetido automaticamente se seu resultado ficar incerto; isso evita duplicar partes da mensagem no Telegram. Um teste manual gera uma linha de histórico separada.
- Para desativar, desligue a opção no TUUDO. Para pausar a agenda global, remova o job `tuudo-weekly-telegram-investment-news` do `pg_cron`; não é necessário remover segredos compartilhados com as outras notificações.

O envio não deve ser considerado ativo até a migration e a função estarem publicadas, o bot configurado, o chat vinculado e uma mensagem de teste confirmada no Telegram.

## Consulta de orçamento pelo Telegram
Com o bot vinculado, envie **orçamento** ou **limites** para ver os limites e gastos categorizados do mês. Após confirmar uma despesa ou compra no cartão, o bot também envia um aviso para categorias que atingiram 80% ou mais do limite mensal. O cálculo reutiliza `category_budgets` e o snapshot financeiro existentes, considera compras de cartão e ignora pagamentos de fatura vinculados para não contar duas vezes. Não requer novas credenciais nem um provedor de IA; exige os limites de categoria cadastrados no TUUDO.
