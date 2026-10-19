# TUUDO

Aplicativo pessoal independente em React, TypeScript, Vite, Tailwind e Supabase. Identidade aprovada: azul mineral, navegação azul profunda, amarelo solar, Sora e Source Sans 3 locais.

A direção visual aprovada em 19/10/2026 usa tema escuro em todos os módulos. A aparência antiga é migrada uma vez para o novo padrão, preservando a privacidade dos valores; escolhas de tema feitas depois continuam salvas. Hoje reúne progresso real das tarefas, semana, saldo cadastrado, agenda e treinos em uma grade alinhada. Veja [a integração visual](docs/VISUAL-APROVADO.md). O mock-up de referência permanece separado em `mockup/`.

## Executar

Node 24. Execute `npm ci`. Copie `.env.example` para `.env.local` e preencha a chave publicável do projeto TUUDO. Execute `npm run dev`. Para validar: `npm run lint`, `npm run build`, `npx playwright install chromium`, `npm test`.

Sem configuração de banco, a tela de acesso oferece somente a demonstração. O cliente aceita exclusivamente o host Supabase dedicado documentado em `src/lib/supabase.ts`; uma variável errada não deve conectar a outro banco.

## Entrega atual

- Login por e-mail/senha, cadastro com confirmação, solicitação de recuperação e nova senha.
- Tarefas da conta: captura, leitura e conclusão no Supabase, sem persistência local do conteúdo privado.
- Sessões isoladas; saída fecha a interface da conta e apaga a sessão local. A demonstração tem armazenamento próprio, nunca importado automaticamente.
- Conflitos de edição detectados por versão; erros mantêm o formulário aberto e pedem recarregamento.
- Hoje, Finanças, Treinos, Agenda, Metas e Assistente com o visual aprovado. Finanças, agenda, metas e treinos ainda são exemplos; somente as tarefas estão conectadas.
- Manifest, ícones 192/512, shell offline, fontes locais e atualização manual da PWA. Login e tarefas reais exigem conexão.

A demonstração mantém a data fictícia de 17/10/2026 e as tarefas na chave `tuudo.demo.tasks.v1`. A sessão usa `tuudo.auth.v1`. Sessões possuem tokens de acesso do usuário; nenhuma chave administrativa é enviada ao cliente.

## Infraestrutura exclusiva

- GitHub privado: https://github.com/tuudox/tuudo
- Supabase: `iqsuankjqwpklwvlnfgy`, organização `tuudo`, região São Paulo (`sa-east-1`).
- Vercel: projeto `tuudo`, ID `prj_0vkagG9QHbDZLjdollEufrMfF2zN`, conta Tuudo.

Somente conexões Tuudo foram usadas. FinZen e GymVym não foram lidos, alterados ou reutilizados. Migração futura só por arquivo fornecido pelo usuário.

## Banco e segurança

A migração em `supabase/migrations/` cria `tasks`, com RLS para SELECT/INSERT/UPDATE/DELETE por `auth.uid()`. O cliente só pode editar `title` e `done`. Proprietário, datas e versão não são editáveis pela API. O trigger de atualização roda como chamador, com search_path vazio. Anônimos não recebem acesso à tabela.

Antes de confirmar cadastro e recuperação em um ambiente, configure Authentication > URL Configuration no Supabase: Site URL para o endereço do aplicativo e Redirect URLs explícitas para `/` e `/recuperar`. O envio de e-mail depende da configuração/limites do Supabase; SMTP dedicado ainda não foi instalado.

## Validação

Build e análise estática; testes Playwright para demonstração, navegação móvel, shell offline e telas de acesso. O banco passou por teste transacional de CRUD próprio, isolamento entre duas contas, bloqueio de alteração de proprietário e negação a anônimos. Também foi testado com duas contas temporárias reais: login, captura, conclusão, recarga, saída, outra conta e falha de gravação offline. As contas foram removidas, sem dados de teste restantes. Veja `docs/validation/`.

## Documentação

- [Plano original](docs/TUUDO-plano.md)
- [Identidade original](docs/TUUDO-identidade.svg)
- [Direção visual aprovada](docs/DIRECAO-VISUAL.md)

O inventário do plano original é histórico. Consulte este README para o estado atual.

## Aplicação hospedada

Use https://tuudo-tuudox.vercel.app/ (endereço estável). A proteção da Vercel pode solicitar login. Veja docs/OPERACAO.md para configuração, validação e limites do backup diário de tarefas.

