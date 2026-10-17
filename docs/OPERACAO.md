# Operação e publicação — 17/10/2026

## Versão para teste

- URL: https://tuudo-krd90h6n2-tuudox.vercel.app/
- Vercel: dpl_3xR4bTEptAkyEN7JT3CBffFehnai, projeto prj_0vkagG9QHbDZLjdollEufrMfF2zN.
- Ambiente Vercel: staging (preview). Estado consultado: READY.
- Código do aplicativo: commit 2b06a5021b194f61b1ba4e91950563d1bc083bc1 no GitHub privado tuudox/tuudo.
- Supabase: iqsuankjqwpklwvlnfgy, organização tuudo, região sa-east-1.

A prévia mantém a proteção Vercel. Um navegador sem sessão Vercel pode encontrar o login da plataforma antes do login TUUDO. O navegador embutido do usuário acessou a aplicação e foi usado na verificação hospedada. Não foi desativada nenhuma proteção.

## Verificação hospedada

No navegador autenticado: login com conta temporária, captura de tarefa, conclusão confirmada, recarga com conclusão persistida e saída. Consulta ao banco confirmou done=true e version=1. Após encerrar a sessão, a conta temporária e suas tarefas foram removidas. O teste automático externo encontrou o login de proteção da Vercel e não foi tratado como teste de aplicação aprovado.

Testes locais: build, lint e quatro testes Playwright aprovados. O fluxo local com banco real validou também isolamento entre contas A/B e manutenção do formulário em falha offline. O teste SQL transacional validou políticas por operação e acesso anônimo negado.

## Autenticação e retorno

Site URL do Supabase configurada para a prévia hospedada. Allowlist contém URLs exatas para a prévia (/ e /recuperar), localhost:5173, 127.0.0.1:5173 e 127.0.0.1:4273. Também contém os aliases do projeto TUUDO. Não foram usados domínios curinga de terceiros.

A interface implementa cadastro/confirmacão e recuperação de senha. A entrega efetiva dos e-mails ainda deve ser ensaiada pelo usuário com a própria conta; o serviço padrão de e-mail do Supabase tem restrições e SMTP dedicado ainda não foi configurado.

## GitHub e próximos deploys

Os arquivos foram gravados no GitHub pela conexão Tuudo. O Git local continua sem credencial para tuudox e não possui o histórico remoto baixado. Não criar um histórico independente nem forçar push. Depois de autenticar o Git como tuudox, baixar o histórico mantendo as alterações locais.

A Vercel não recebeu acesso Git ao repositório privado: a primeira conexão retornou repo_not_found. Esta prévia foi publicada pelos arquivos da mesma revisão do código. Para ativar publicação automática por push, o usuário deve autorizar a integração GitHub da Vercel exclusivamente para tuudox/tuudo. Não autorizar FinZen ou GymVym como parte deste fluxo.

Uma primeira publicação sem target explícito foi classificada pela API como production e serve o acesso demonstrativo sem banco configurado. Ela não é a URL validada de teste. Use a URL staging acima; nenhum dado privado foi gravado nessa primeira publicação.

Nenhum segredo administrativo foi incluído em fonte, GitHub ou frontend. As únicas variáveis do cliente são a URL e a chave publicável do Supabase exclusivo.
