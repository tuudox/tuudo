# Agenda no TUUDO

## Estado em 21/10/2026

O TUUDO mantém compromissos próprios editáveis e os mostra junto aos eventos Google autorizados. Os compromissos TUUDO são salvos na tabela privada `agenda_events`, aparecem no Hoje e na Agenda e podem ser editados, excluídos e incluídos no backup completo. Eventos Google continuam em modo somente leitura; calendários iCloud não são importados por esta conexão.

Google Cloud exclusivo: projeto TUUDO, ID tuudo-512004, número 1069293555478, criado sem organização nem conta de faturamento vinculada. Google Calendar API ativada. OAuth externo em modo de testes; um usuário de teste autorizado, correspondente à conta atual do proprietário no Google Cloud. Não houve contratação ou upgrade, nem alteração de FinZen/GymVym.

Cliente OAuth web “TUUDO Web — Agenda”. Origens autorizadas: https://tuudo-tuudox.vercel.app, https://tuudo.vercel.app, http://127.0.0.1:4277 e http://localhost:4277. O fluxo usa pop-up e não requer URI de redirecionamento. URLs temporárias da Vercel não são autorizadas.

VITE_GOOGLE_CLIENT_ID é um identificador público, configurado em .env.local e nos ambientes development, preview e production do projeto Vercel Tuudo. Não usar client secret ou chaves administrativas no navegador. Nenhum segredo OAuth foi baixado ou salvo no repositório.

## Autorização e consulta

O usuário deve entrar no TUUDO e clicar em Conectar Google Agenda, escolher a conta correta e permitir somente os escopos calendar.calendarlist.readonly e calendar.events.readonly. A conexão Google é separada do login Supabase; não substitui nem vincula identidades do TUUDO.

O seletor inicialmente procura um calendário com nome “Marcio Vinicius”; se não existir, seleciona o principal da conta. O usuário pode escolher outros calendários pela lista. Nomes iguais não são prova de eventos duplicados: não juntar compromissos por título ou horário. A identidade é composta por calendário e ID do evento.

Consulta paginada de eventos de hoje em America/Sao_Paulo, expandindo recorrências e considerando o fim exclusivo dos eventos de dia inteiro. Eventos cancelados e convites recusados pelo próprio usuário são omitidos. Campos exibidos: título, horário, duração, origem, local quando houver e link seguro para abrir no Google Agenda. Eventos Google não podem ser criados, editados ou excluídos no TUUDO. Falha na consulta de um calendário impede apresentar o conjunto parcial como completo.

Compromissos TUUDO são criados com título, data, horário, duração, observação e lembrete opcional. O painel Hoje os inclui quando são do dia atual. A aplicação pede permissão de notificações ao ativar um lembrete e registra a assinatura push deste dispositivo. O serviço envia aviso mesmo quando o TUUDO está fechado, condicionado ao suporte do navegador, à permissão local, à assinatura e à configuração ativa do servidor.

## Dados e duração da sessão

O código de autorização de uso único é trocado pela Edge Function `google-calendar`. Ela guarda tokens de acesso e renovação criptografados na tabela privada `google_calendar_connections`, usando AES-GCM e uma chave de 32 bytes mantida como segredo da função. RLS está ativa e somente `service_role` acessa a tabela. O navegador mantém o token de acesso apenas em memória e pede à função que o renove antes de expirar, ao voltar à página ou após uma resposta 401. O refresh token não chega ao navegador.

Os eventos Google são buscados diretamente do Google, usando Authorization no cabeçalho, nunca token na URL. Respostas recebem cache: no-store; o service worker não tem regra de cache para APIs externas. Ao desconectar, o navegador limpa o estado local e a função apaga os tokens criptografados e solicita a revogação ao Google. A saída do TUUDO desmonta o estado e cancela consultas pendentes. Trocar seleção cancela consultas antigas. Eventos próprios e configurações de lembrete são isolados pela RLS por usuário; a tabela de entregas push só é acessível pelo serviço.

Eventos próprios são incluídos no backup completo em “Dados e backup”. A restauração completa chama uma única função transacional; se a validação de qualquer grupo falhar, as alterações de tarefas, finanças, agenda e embarques são revertidas juntas.

## Validação e limites

Testes com dados fictícios cobrem fuso horário, paginação, recorrências consultadas com singleEvents, cancelamento/recusa, URLs de eventos, seleção de calendários, estado compartilhado entre páginas, persistência local do access token, desconexão, expiração, consentimento negado e layout móvel. Captura local ignorada pelo Git: docs/validation/google-agenda-mobile.png.

Build e testes automatizados aprovados. A CI usa um identificador fictício e respostas sintéticas; não concede permissões nem acessa agendas reais. O projeto Vercel Tuudo tem `VITE_GOOGLE_CLIENT_ID` configurado nos ambientes development, preview e production. As migrações da tabela segura estão aplicadas no Supabase Tuudo e a Edge Function está ativa com validação JWT obrigatória.

Ainda é necessário confirmar no Supabase que os segredos `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GOOGLE_TOKEN_ENCRYPTION_KEY` estão definidos. Os conectores disponíveis não permitem ler nem verificar a presença desses segredos. Depois de publicar o cliente web atualizado, o titular deve conectar a conta correta e validar os eventos reais. Antes de disponibilizar a integração além dos usuários de teste, revisar os requisitos de branding, política de privacidade e verificação do Google. A agenda é somente leitura; criação, edição, exclusão e sincronização com iCloud não fazem parte desta etapa.

Referências oficiais: [modelo de token](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [referência OAuth JavaScript](https://developers.google.com/identity/oauth2/web/reference/js-reference), [lista de calendários](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list), [consulta de eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events/list).
