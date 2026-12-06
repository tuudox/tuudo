# TUUDO

Aplicativo pessoal independente em React, TypeScript, Vite e Supabase. A interface usa CSS próprio e não utiliza Tailwind; a identidade visual combina tons azul-esverdeados, Manrope para interface e Sora para títulos.

A direção visual aprovada em 19/10/2026 usa tema escuro em todos os módulos. A aparência antiga é migrada uma vez para o novo padrão, preservando a privacidade dos valores; escolhas de tema feitas depois continuam salvas. Hoje reúne progresso real das tarefas, semana, saldo cadastrado, agenda e treinos em uma grade alinhada. Veja [a integração visual](docs/VISUAL-APROVADO.md). O mock-up de referência permanece separado em `mockup/`.

## Executar

Node 24. Execute `npm ci`. Copie `.env.example` para `.env.local` e preencha a chave publicável do projeto TUUDO. Execute `npm run dev`. Para validar: `npm run lint`, `npm run build`, `npx playwright install chromium`, `npm test`.

Sem configuração de banco, a tela de acesso oferece somente a demonstração. O cliente aceita exclusivamente o host Supabase dedicado documentado em `src/lib/supabase.ts`; uma variável errada não deve conectar a outro banco.

## Entrega atual

- Login por e-mail/senha, cadastro com confirmação, solicitação de recuperação e nova senha.
- Tarefas da conta: captura, leitura e conclusão no Supabase, sem persistência local do conteúdo privado.
- Sessões isoladas; saída fecha a interface da conta e apaga a sessão local. A demonstração tem armazenamento próprio, nunca importado automaticamente.
- Conflitos de edição detectados por versão; erros mantêm o formulário aberto e pedem recarregamento.
- Hoje reúne agenda, tarefas, saldos e atividade recente de treinos; os atalhos levam aos módulos correspondentes.
- Finanças sincroniza um snapshot versionado por usuário, com contas, lançamentos, cartões, investimentos, cotações, conciliação e histórico. Orçamentos e preferências de alertas usam tabelas próprias. O snapshot continua em JSONB e é validado antes da leitura, gravação e restauração.
- Treinos sincroniza uma ficha por usuário, sessões, cardio, metas, medidas, fotos e exercícios personalizados. O catálogo ilustrado é carregado quando a busca ou biblioteca é aberta; imagens e catálogo ficam fora do cache offline inicial.
- Agenda combina eventos próprios do TUUDO e calendários Google autorizados. Compromissos do TUUDO são sincronizados no Supabase e podem gerar notificações locais no dispositivo, conforme a permissão do navegador.
- Embarques sincroniza ciclos, cursos e horas extras em um snapshot separado por usuário. A importação do backup FinZen é iniciada pelo titular e mantém os dados no TUUDO.
- Manifest, ícones 192/512, shell offline, fontes locais e atualização automática da PWA. Login e sincronização real exigem conexão; notificações dependem do suporte e das permissões do navegador.

A demonstração mantém uma data fictícia e armazenamento próprio, sem misturar dados com contas autenticadas. A sessão usa `tuudo.auth.v1`. Sessões possuem tokens de acesso do usuário; nenhuma chave administrativa é enviada ao cliente.

## Infraestrutura exclusiva

- GitHub privado: https://github.com/tuudox/tuudo
- Supabase: `iqsuankjqwpklwvlnfgy`, organização `tuudo`, região São Paulo (`sa-east-1`).
- Vercel: projeto `tuudo`, ID `prj_0vkagG9QHbDZLjdollEufrMfF2zN`, conta Tuudo.

Somente conexões Tuudo foram usadas. FinZen e GymVym não foram lidos, alterados ou reutilizados. Migração futura só por arquivo fornecido pelo usuário.

## Banco e segurança

As migrações em `supabase/migrations/` criam as tabelas por módulo e definem políticas RLS por `auth.uid()`. Orçamentos identificam a moeda na chave única; os registros anteriores recebem BRL. O snapshot financeiro permanece em JSONB, mas a aplicação valida referências, datas, moedas e valores antes de usá-lo. Anônimos não recebem acesso às tabelas privadas; nenhuma chave administrativa é enviada ao cliente.

Antes de confirmar cadastro e recuperação em um ambiente, configure Authentication > URL Configuration no Supabase: Site URL para o endereço do aplicativo e Redirect URLs explícitas para `/` e `/recuperar`. O envio de e-mail depende da configuração/limites do Supabase; SMTP dedicado ainda não foi instalado.

## Validação

Build e análise estática; testes Playwright para demonstração, navegação móvel, shell offline e telas de acesso. O banco passou por teste transacional de CRUD próprio, isolamento entre duas contas, bloqueio de alteração de proprietário e negação a anônimos. Também foi testado com duas contas temporárias reais: login, captura, conclusão, recarga, saída, outra conta e falha de gravação offline. As contas foram removidas, sem dados de teste restantes. Veja `docs/validation/`.

## Documentação

- [Plano original](docs/TUUDO-plano.md)
- [Identidade original](docs/TUUDO-identidade.svg)
- [Direção visual aprovada](docs/DIRECAO-VISUAL.md)

O inventário do plano original é histórico. Consulte este README para o estado atual.

## Aplicação hospedada

Use https://tuudo-tuudox.vercel.app/ (endereço estável). A proteção da Vercel pode solicitar login. Veja [docs/OPERACAO.md](docs/OPERACAO.md) para publicação, migrações, backup completo e limites operacionais.

