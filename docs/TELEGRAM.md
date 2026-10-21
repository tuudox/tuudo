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
