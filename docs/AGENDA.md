# Google Agenda no TUUDO

## Estado em 18/10/2026

Implementação inicial somente de leitura, compartilhada entre Hoje e Agenda. O usuário cria eventos no Calendário do iPhone; pelas capturas, o calendário padrão “Marcio Vinicius” pertence ao Google. Calendários iCloud não são importados por esta conexão.

Google Cloud exclusivo: projeto TUUDO, ID tuudo-512004, número 1069293555478, criado sem organização nem conta de faturamento vinculada. Google Calendar API ativada. OAuth externo em modo de testes; um usuário de teste autorizado, correspondente à conta atual do proprietário no Google Cloud. Não houve contratação ou upgrade, nem alteração de FinZen/GymVym.

Cliente OAuth web “TUUDO Web — Agenda”. Origens autorizadas: https://tuudo-tuudox.vercel.app, https://tuudo.vercel.app, http://127.0.0.1:4277 e http://localhost:4277. O fluxo usa pop-up e não requer URI de redirecionamento. URLs temporárias da Vercel não são autorizadas.

VITE_GOOGLE_CLIENT_ID é um identificador público, configurado em .env.local e nos ambientes development, preview e production do projeto Vercel Tuudo. Não usar client secret ou chaves administrativas no navegador. Nenhum segredo OAuth foi baixado ou salvo no repositório.

## Autorização e consulta

O usuário deve entrar no TUUDO e clicar em Conectar Google Agenda, escolher a conta correta e permitir somente os escopos calendar.calendarlist.readonly e calendar.events.readonly. A conexão Google é separada do login Supabase; não substitui nem vincula identidades do TUUDO.

O seletor inicialmente procura um calendário com nome “Marcio Vinicius”; se não existir, seleciona o principal da conta. O usuário pode escolher outros calendários pela lista. Nomes iguais não são prova de eventos duplicados: não juntar compromissos por título ou horário. A identidade é composta por calendário e ID do evento.

Consulta paginada de eventos de hoje em America/Sao_Paulo, expandindo recorrências e considerando o fim exclusivo dos eventos de dia inteiro. Eventos cancelados e convites recusados pelo próprio usuário são omitidos. Campos exibidos: título, horário, duração, origem, local quando houver e link seguro para abrir no Google Agenda. Não há criação, edição ou exclusão de eventos. Falha na consulta de um calendário impede apresentar o conjunto parcial como completo.

## Dados e duração da sessão

Autorização de curta duração, somente em memória do navegador. Não há refresh token, gravação em localStorage/sessionStorage, consulta no servidor, nova tabela Supabase ou cache offline de eventos. Reabrir/recarregar o app ou expirar a autorização requer conectar novamente por ação do usuário. A expiração limpa eventos; a saída do TUUDO desmonta o estado e cancela consultas pendentes. Trocar seleção cancela consultas antigas.

Desconectar desta sessão remove os dados locais em memória; não revoga o consentimento Google. A interface explica como revogar nas conexões da Conta Google. Os eventos são buscados diretamente do Google, usando Authorization no cabeçalho, nunca token na URL. Respostas recebem cache: no-store; o service worker não tem regra de cache para APIs externas.

O backup diário continua restrito a public.tasks. Esta integração não adiciona tabelas ou dados ao backup.

## Validação e limites

Testes com dados fictícios cobrem fuso horário, paginação, recorrências consultadas com singleEvents, cancelamento/recusa, URLs de eventos, seleção de calendários, estado compartilhado entre páginas, ausência do token Google no armazenamento persistente, desconexão, expiração, consentimento negado e layout móvel. Captura local ignorada pelo Git: docs/validation/google-agenda-mobile.png.

Build, lint e 30 testes aprovados. A CI usa um identificador fictício para habilitar a interface e intercepta biblioteca Google, autenticação e APIs com respostas sintéticas; não concede permissões nem acessa agendas reais. Localmente, configurar VITE_GOOGLE_CLIENT_ID antes do build para executar o mesmo fluxo de interface. O identificador da CI não deve ser usado na publicação da Vercel.

Autorização e conferência dos eventos reais pelo titular permanecem necessárias após a publicação. Antes de disponibilizar a integração além dos usuários de teste, revisar os requisitos de branding, política de privacidade e verificação do Google. A tela atual informa o uso dos dados antes da autorização. Persistência da conexão e consulta em segundo plano exigem outra arquitetura e não fazem parte desta etapa.

Referências oficiais: [modelo de token](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [referência OAuth JavaScript](https://developers.google.com/identity/oauth2/web/reference/js-reference), [lista de calendários](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list), [consulta de eventos](https://developers.google.com/workspace/calendar/api/v3/reference/events/list).
