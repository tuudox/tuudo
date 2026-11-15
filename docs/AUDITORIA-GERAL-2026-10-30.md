# Auditoria geral do TUUDO — 30/10/2026

## Conclusão

Foram corrigidos problemas de segurança, apresentação e carregamento identificados na auditoria. A proteção de gravação do placar foi aplicada diretamente no Supabase de produção e verificada. As correções web foram publicadas posteriormente; o acompanhamento de produção está registrado na atualização de 14/11/2026. Esta auditoria não é certificação de segurança, contábil, fiscal, acessibilidade ou investimentos.

## Correções concluídas

- Revogadas em produção as permissões públicas de gravação das quatro RPCs de placar. A interface de Estudos agora mantém apenas leitura do ranking e informa que o progresso local continua salvo. Gravação futura precisa validar respostas no servidor.
- Criado e verificado o índice telegram_link_codes_user_id_idx para a chave estrangeira.
- Preparada CSP de bloqueio para as rotas principais; páginas antigas em /estudos/ seguem em modo report-only por conterem scripts inline. Inicialização do tema movida para arquivo externo.
- Corrigida a data demonstrativa fixa de 17/10 para usar a data atual do calendário.
- Contraste do rótulo de perfil dos treinos elevado para 6,90:1.
- Agenda, Embarques, Dados e Telegram passaram a carregar sob demanda.
- Criado robots.txt para impedir indexação pública do app privado.
- Atualizados fast-uri e serialize-javascript dentro das versões compatíveis.
- Corrigido o callback/dependência do alarme de descanso para remover o aviso correspondente do lint.
- O botão flutuante de lançamento foi ocultado em Finanças e Agenda, onde duplicava ações e podia cobrir conteúdo.
- Data do mapa de calor agora é capturada na inicialização do relatório, sem chamada de data impura durante renderização.

## Pendências e riscos

### Histórico de migrations

O histórico foi reconciliado com o schema remoto: versões de Estudos receberam os timestamps registrados em produção e as migrations de orçamento e snapshot foram registradas como aplicadas depois de conferir tabelas, políticas, triggers e índices. Agora há 34 versões locais e 34 remotas. A migration de notícias também foi aplicada e registrada.

### Proteção contra senhas vazadas

O Supabase está no plano Free, que não oferece proteção de senha vazada. A documentação informa disponibilidade no Pro ou superior: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.

### CSP

A CSP em modo de bloqueio está ativa nas rotas principais. As páginas antigas de Estudos permanecem em report-only até remover scripts e handlers inline; ativar bloqueio sem refatorar esses usos interromperia essas páginas.

### Alarmes em segundo plano

A correção do aviso de dependência está feita. O funcionamento com tela bloqueada ainda requer teste em aparelho real, com permissões e push configurados; não pode ser confirmado pelo build local.

### Performance

Build local: chunk inicial 392 kB minificado (122,41 kB gzip), abaixo dos 675 kB anteriores. O catálogo de exercícios continua em chunk separado de cerca de 834 kB (151 kB gzip), e o precache do PWA é de aproximadamente 3,2 MiB. Falta medir LCP/INP em uso real.

### Dependências

Restam quatro alertas baixos transitivos na árvore de build/Workbox, todos originados em `deepmerge@4.3.1`. O advisory oficial ainda não informa versão corrigida. Não foi aplicado downgrade major do `vite-plugin-pwa` nem override arbitrário. A dependência está na árvore de desenvolvimento/build, não nas dependências de runtime. No resultado verificado não havia alertas moderados, altos ou críticos.

### Panorama semanal de investimentos no Telegram

Migration e Edge Function foram implantadas. O job ativo tuudo-weekly-telegram-investment-news roda segunda às 08:00 de Brasília; a Vault contém tuudo_push_cron_secret e um disparo de diagnóstico autorizado retornou HTTP 200 com zero destinatários, sem enviar mensagem. A preferência inicia desativada para evitar habilitação sem consentimento. Falta ativar na tela do Telegram e executar o teste de entrega para confirmar o recebimento pelo usuário.

### Supabase advisors

- get_study_leaderboard permanece SECURITY DEFINER para leitura agregada pública limitada; o advisor continua sinalizando a função.
- study_phase_attempts e telegram_pending_actions estão com RLS sem políticas e acesso restrito a funções/credenciais privilegiadas.
- pg_net está no schema public e atende jobs ativos; não mover sem plano de migração.
- telegram_link_codes_user_id_idx aparece sem uso por ser recém-criado; agenda_reminder_deliveries_event_id_idx também não tem uso observado. Não remover sem medir carga.

### Finanças e dados

O snapshot financeiro é armazenado em JSONB por usuário, protegido por RLS e validado no cliente/restauração. Isso mantém isolamento, mas limita integridade referencial e consultas relacionais. O backup exportado contém dados pessoais e financeiros legíveis; não foi confirmado backup automático integral. Nenhum lançamento, conta ou cartão foi alterado.

## Validação

- npm run build: concluído e gerou PWA. Permanecem aviso de chunk do catálogo e de depreciação inlineDynamicImports.
- npm run lint: código 0; 10 avisos restantes, relacionados principalmente a sincronização de estado em efeitos React.
- Lighthouse em demonstração móvel: Hoje com acessibilidade 100; Treinos com 96 antes da correção de contraste. Telas autenticadas e leitor de tela não foram validados.
- Sessão isolada do Chrome: inspeção visual de Hoje, Finanças, Treinos, Agenda, Mais e Embarques. A data divergente do cabeçalho foi corrigida localmente. Não houve acesso a dados pessoais.
- Supabase: histórico de migrations alinhado; migrations do placar e de notícias aplicadas; ACL do placar verificada; índice confirmado. O disparo de diagnóstico da rotina semanal retornou HTTP 200 sem destinatários.
- Agendamentos observados: resumo matinal, cotações em dias úteis, lembretes de agenda, descanso e panorama semanal às segundas 08:00. O envio pessoal do panorama começa desativado até o usuário ativar a preferência.
- Vercel: o commit `ae6856874fb9f784bda3bdb92dfee08bf587770c` está publicado; deploy confirmado READY e produção respondeu HTTP 200.
- A suíte de testes não foi executada nesta rodada.

## Próximas ações

1. Validar CSP em preview e publicar as correções web.
3. Testar notificações de descanso em aparelho real com tela bloqueada.
4. Revisar experiência autenticada e acessibilidade com leitor de tela.
5. Reduzir ou justificar os avisos lint restantes, o chunk do catálogo e o precache.
6. Ativar a preferência do panorama semanal e confirmar a entrega de teste pelo Telegram.

## Limites

A revisão de investimentos avaliou coerência de cálculos no código; não recomenda ativos nem apura impostos. A auditoria não substitui teste de intrusão. Dados reais do usuário não foram modificados.

## Atualização de acompanhamento — 14/11/2026

- As migrations de orçamento e snapshot foram aplicadas e verificadas em produção. As tabelas `category_budgets` e `finance_snapshots` permitem leitura a usuários autenticados; o papel `anon` não tem SELECT.
- `npm audit` continua apontando quatro alertas baixos transitivos para `deepmerge@4.3.1`, incluído pela cadeia `vite-plugin-pwa → workbox-build → @rollup/plugin-node-resolve`. O [advisory oficial do GitHub](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) ainda não indica versão corrigida. Não aplicar downgrade incompatível nem override especulativo; reavaliar quando upstream publicar uma correção.
- A proteção contra senhas vazadas depende de plano Supabase superior ao Free. A mitigação exige decisão de plano, não alteração de código.
- As páginas legadas em `/estudos/` mantêm CSP report-only por conter scripts e handlers inline. A correção completa requer migrar esses usos para arquivos externos (ou política segura por nonce/hash) e validar as páginas antes de ativar bloqueio.
- `pg_net` continua no schema `public`, com privilégios públicos revogados, e atende jobs ativos de lembretes. Alterá-la requer plano de migração e validação dos jobs.

Esses itens são pendências explícitas de upstream, plano contratado ou refatoração coordenada; não foram tratados como corrigidos.
