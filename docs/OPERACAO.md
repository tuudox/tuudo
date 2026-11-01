# Operação e publicação

## Projeto e endereço

O endereço estável do aplicativo é https://tuudo-tuudox.vercel.app/. O projeto está na Vercel como `tuudo` e usa o Supabase exclusivo do TUUDO (`iqsuankjqwpklwvlnfgy`, São Paulo). A proteção de acesso da Vercel pode solicitar autenticação antes de abrir o app.

## Publicação

A integração GitHub/Vercel publica a branch configurada depois que as alterações são enviadas. Antes da publicação, execute `npm run lint`, `npm run build` e os testes Playwright relacionados às áreas alteradas. Migrações em `supabase/migrations/` precisam ser aplicadas ao projeto Supabase antes de publicar código que dependa das colunas ou funções novas.

Os segredos de servidor ficam nas variáveis de ambiente do projeto Vercel. O cliente recebe somente as chaves públicas documentadas em `.env.example`; nenhuma chave administrativa deve entrar no repositório ou bundle.

## Autenticação e acesso

Configure Authentication > URL Configuration no Supabase com o endereço estável como Site URL e URLs de retorno explícitas para `/` e `/recuperar`. O envio de e-mail depende da configuração de e-mail do projeto Supabase. Não compartilhe senhas nem tokens de sessão.

As tabelas privadas usam RLS vinculada ao usuário autenticado. Ao adicionar uma tabela ou função RPC, inclua políticas e permissões mínimas, valide entradas no servidor e acrescente a tabela ao backup completo quando ela guardar dados do usuário.

## Relatórios de Content Security Policy

A política CSP permanece em `Report-Only`. Violações são enviadas ao endpoint `/api/csp-report` e aparecem nos logs de execução do Vercel como `CSP_REPORT`. O coletor limita cada envio a 16 KiB e 20 registros, guardando apenas a diretiva e a origem de cada URL; caminhos e parâmetros são descartados. Revise os relatórios antes de considerar uma política bloqueante.

## Backup e restauração

A tela “Dados e backup” exporta um arquivo JSON completo com tarefas, orçamentos, snapshot financeiro, preferências de alertas, planejamento de treinos, eventos da agenda, dados de embarque, metas de água e registros de consumo. O arquivo é salvo pelo navegador no dispositivo escolhido pelo usuário. A restauração confere estrutura, identificadores, datas, valores e vínculos antes de substituir os dados da conta; ela é transacional no Supabase.

O backup exportado é responsabilidade do titular. Guarde uma cópia fora do dispositivo e teste a restauração com cuidado. O backup não inclui usuários, credenciais, arquivos de mídia externos ou configuração de infraestrutura. Fotos corporais e imagens de exercícios personalizados ficam dentro dos dados do treino e tornam o arquivo maior.

Não há nesta configuração um backup automático integral confirmado. Uma automação antiga de tarefas, se ainda aparecer no Codex, não deve ser considerada backup de finanças, agenda, treinos ou embarques.

## Dados sincronizados

- Finanças: snapshot JSONB validado na aplicação, orçamentos por mês/moeda/categoria e preferências de alertas.
- Treinos: ficha, sessões, cardio, metas, medidas, fotos e exercícios personalizados.
- Agenda: eventos próprios do TUUDO sincronizados no banco; calendários Google consultados conforme a autorização ativa.
- Embarques: ciclos, cursos e horas extras em snapshot separado, com importação iniciada pelo usuário.
- Tarefas: tabela própria com RLS por usuário.
- Água: meta diária, horários e intervalo de lembretes, mais registros individuais de consumo com RLS por usuário. A rotina push depende da Edge Function `water-reminders`, do job `tuudo-water-reminders` no `pg_cron` e da permissão push em cada aparelho; veja [docs/AGUA.md](AGUA.md).

Eventos e notificações podem depender da permissão e dos limites do navegador. Eventos Google seguem a autorização e as permissões concedidas pelo titular.

## Diagnóstico e revisão financeira

Em **Mais → Saúde do app**, o usuário pode verificar conexão, PWA, notificações e integrações vinculadas. A tela não exibe tokens nem identificadores. O estado local de treino distingue registros guardados no aparelho daqueles sincronizados na conta; quando houver alterações pendentes, a área Treinos oferece sincronização manual.

Em **Finanças → Revisão do mês**, filtre lançamentos pendentes ou os que ainda estão em “Outros”/sem categoria, edite categorias e marque receitas/despesas como recebidas/pagas. Compras de cartão com categoria a revisar levam à tela de faturas. A revisão não altera registros até que o usuário edite ou confirme a ação.

As preferências visuais de contraste e texto são locais ao navegador e podem ser ajustadas em Mais → Preferências.

## Integração Google Agenda

As instruções de credenciais, escopos e limites ficam em [docs/AGENDA.md](AGENDA.md). Revise os escopos OAuth antes de alterá-los. Tokens de renovação são mantidos criptografados no Supabase e devem ser removidos quando o titular desconectar a conta.

## Atalhos, fluxo de caixa e privacidade

O comando **Buscar** no topo (Ctrl/Cmd+K) pesquisa tarefas, eventos próprios, eventos Google carregados para a data atual, fichas/exercícios e registros financeiros. Resultados financeiros abrem o mês e o filtro correspondentes. A busca só consulta os dados da sessão atual.

Em **Hoje**, tarefas, agenda, recomendação de treino, próximos vencimentos e itens financeiros sem categoria ficam acessíveis no mesmo resumo. Em **Finanças**, o calendário de 30 dias agrupa recebimentos, contas e faturas pelas datas cadastradas; ele mostra fluxo previsto e não deve ser lido como projeção do saldo. A Revisão do mês também sinaliza pares com mesma descrição, conta, data e valor como possíveis duplicatas; a pessoa confere antes de editar ou excluir.

Em **Treinos → Evolução**, a comparação de cargas usa a sessão concluída mais recente e a sessão anterior daquele exercício. É um histórico do próprio registro, não recomendação automática para aumentar peso.

**Mais → Notificações** resume permissões do aparelho, lembretes de agenda e preferências de treino/Telegram, com links para ajustar cada módulo. O histórico de entrega de push não é armazenado/exibido nessa central. No Telegram, o histórico dos panoramas permanece em sua configuração.

Em **Dados e backup**, o titular pode consultar Saúde do app, rever integrações, exportar/restaurar sua cópia e excluir a própria conta. A exclusão exige digitar `EXCLUIR`, revoga a autorização da Agenda Google quando conectada e remove a conta autenticada; as tabelas TUUDO que referenciam `auth.users` com `ON DELETE CASCADE` removem seus registros e os caches locais conhecidos são limpos. A Edge Function `delete-account` deve estar publicada junto com a versão web. Não há garantia de apagar exportações já baixadas pelo titular nem dados que permaneçam em serviços externos ao TUUDO.

Antes de substituir a conta numa restauração, o app baixa uma cópia de segurança dos dados atuais; se essa exportação falhar, a restauração não começa. O painel de conexões em **Dados e backup** mostra Telegram, Google Agenda e push deste aparelho, permitindo desconectar cada integração. O histórico do Telegram inclui resumo diário, carteira e panorama semanal; falhas recuperáveis podem ser reenviadas com a sessão autenticada do titular. O histórico não expõe conteúdo de agenda ou financeiro desnecessário.

Em **Finanças → Revisão do mês**, além de categorias, pendências e possíveis duplicatas de mesmo valor/conta/descrição em datas próximas, é possível localizar lançamentos marcados como pagos ou recebidos com data futura. A análise mensal também compara as maiores mudanças de gastos por categoria com o mês anterior.
