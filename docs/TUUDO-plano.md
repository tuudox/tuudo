# TUUDO — plano de fundação

Versão 0.1 · 17 de outubro de 2026 · proposta técnica e visual para revisão.

## 1. Mandato e limites

TUUDO será um produto novo: uma central pessoal para dinheiro, movimento e tempo. PWA em português brasileiro, pensado primeiro para celular, com uso confortável no computador. Os cinco módulos são finanças, treinos, assistente pessoal, metas e agenda.

FinZen e GymVym permanecem integralmente preservados. Não compartilhar código, autenticação, banco, buckets, variáveis, domínio ou pipeline. Nenhum SQL, exportação, alteração de configuração ou leitura de registros desses projetos foi executado nesta etapa. A consulta ao Supabase limitou-se à lista de projetos.

Migração futura será somente de dados fornecidos por JSON/CSV. Não haverá conexão direta ao banco antigo, replicação ou reaproveitamento de suas credenciais. O esquema legado ainda é desconhecido; o importador só será fechado depois de receber amostras anonimizadas.

Esta entrega contém planejamento e estudo visual. Não cria infraestrutura, não publica, não instala dependências e não altera repositórios remotos.

## 2. Inventário verificado

| Recurso | Estado observado | Uso no TUUDO | Ação necessária |
|---|---|---|---|
| GitHub MCP | Ferramentas disponíveis; identidade autenticada `marcio-financeiro` | Repositório privado, revisão e automação | Conectar `tuudox` ou conceder acesso explícito ao repo |
| `tuudox/tuudo` | Consulta retornou 404 | Repositório pretendido | Concluir criação e liberar acesso; 404 não comprova inexistência de repo privado |
| Supabase MCP | Conectado; lista contém apenas FinZen e gymvym | Novo Auth, Postgres e Storage | Criar projeto dedicado TUUDO e limitar o trabalho a ele |
| Vercel MCP | Consulta autenticada confirmou time ODS12 | Hospedagem e previews | Definir esse time ou conectar o destino correto; criar projeto TUUDO depois |
| Figma e Canva | Ferramentas expostas; autenticação não testada | Biblioteca visual e comunicação | Opcionais; não bloqueiam o produto |
| Navegador e Chrome DevTools | Ferramentas disponíveis; sessão não testada | Testes de instalação, layout e fluxos | Usar na implementação |
| Revisão de código | Ferramentas expostas; não exercitadas | Revisão antes da publicação | Usar quando existir código |
| Busca web | Exercitada com documentação oficial | Conferir APIs e compatibilidade | Disponível |
| Imagens | Ferramenta disponível; não exercitada | Ilustrações futuras | Opcional; marca inicial vetorial |

Skills úteis já instaladas: frontend-design e design-dna para direção visual; Supabase e supabase-postgres-best-practices para dados; vercel-react-best-practices para React; deployments-cicd, env-vars e verification para publicação; webapp-testing e web-design-guidelines para validação; plugin-management para conexões. Foram consultadas nesta etapa as instruções de processo, plugins, design e Supabase. As demais serão carregadas quando aplicáveis. A skill FinZen não é dependência do TUUDO: não estamos trabalhando no projeto FinZen.

**Recomendação de instalação imediata: nenhuma.** As capacidades essenciais já estão presentes. Falta ajustar acesso, não adicionar mais ferramentas.

Busca no catálogo confirmou Google Calendar, Outlook Calendar e Linear disponíveis e não instalados. São opcionais: escolher apenas o calendário realmente usado quando houver integração externa; Linear apenas se o acompanhamento pelo GitHub deixar de bastar. Figma também é opcional. Não é necessário instalar bancos adicionais, plataformas de app nativo ou conectores financeiros para o MVP.

Um conector do Codex ajuda durante o desenvolvimento; ele não fornece automaticamente OAuth ou integração aos usuários finais do TUUDO. Sincronização de calendário no produto exigirá aplicação OAuth própria, consentimento e implementação separada.

## 3. Escopo funcional

Premissa inicial: uso individual, com isolamento entre contas desde o primeiro dia. Compartilhamento familiar e equipes ficam para depois.

| Área | MVP | Critério de aceite principal |
|---|---|---|
| Hoje | Próximos compromissos, tarefas, treino e visão financeira resumida | Exibir somente dados do usuário e indicar atualização/estado vazio |
| Finanças | Contas manuais, categorias, receitas, despesas, transferências e orçamento mensal | Transferências atômicas, sem contar como receita/despesa; totais reconciliáveis |
| Treinos | Biblioteca pessoal de exercícios, fichas, sessões, séries, carga, repetições e descanso | Retomar sessão interrompida sem duplicar séries |
| Assistente pessoal | Captura de tarefas/notas e resumo por regras; IA em etapa posterior | Toda sugestão de escrita mostra prévia e pede confirmação |
| Metas | Objetivo, unidade, prazo, marcos e registros de progresso | Progresso calculado sem dupla contagem e editável com histórico |
| Agenda | Eventos próprios, dia/semana, tarefas com prazo e recorrência básica | Fuso consistente e ocorrências sem duplicação |

Fora do primeiro MVP: Open Finance, corretoras, pagamentos, prescrição médica, integração com wearables, sincronização bidirecional de calendários, compartilhamento, voz contínua e execução autônoma de IA. Cartões com fechamento/fatura/parcelamento entram como extensão financeira após contas e transferências estarem corretas.

Navegação móvel: Hoje, Finanças, Treinos, Agenda e Mais. Metas e Assistente ficam em Mais e têm atalhos na tela Hoje; captura rápida acessível em todas as telas. No desktop, os cinco módulos aparecem na barra lateral. Sem menus dependentes apenas de ícones.

## 4. Arquitetura proposta

Decisão: React + TypeScript em Vite, Tailwind e React Router. SPA é adequada ao uso autenticado e à distribuição como PWA; não há necessidade de SSR no MVP. Versões exatas e runtime serão conferidos ao iniciar, fixados no manifesto e registrados em lockfile. Não usar dependências `latest` sem resolução registrada.

```text
PWA React / TypeScript / Tailwind — Vercel
 ├─ Módulos: Hoje · Finanças · Treinos · Assistente · Metas · Agenda
 ├─ TanStack Query: estado remoto; formulários tipados + validação Zod
 ├─ Service worker: shell e assets versionados
 ├─ IndexedDB: rascunhos locais autorizados e fila de sincronização
 ├─ Supabase Auth → sessão individual
 ├─ Supabase Data API → Postgres com grants mínimos + RLS
 └─ Supabase Edge Functions → IA, segredos e integrações futuras
```

Escolher Supabase Edge Functions como backend do domínio evita manter a mesma regra em dois ambientes. Vercel serve a interface; suas funções só serão adicionadas se uma necessidade específica justificar. Realtime e vetores não são requisitos iniciais.

Estrutura prevista:

```text
src/app/          rotas, providers, layout
src/features/    today, finance, workouts, assistant, goals, calendar
src/components/  componentes de interface compartilhados
src/lib/         cliente Supabase, datas, moeda e validação
src/offline/     IndexedDB, fila, conflitos e limpeza
supabase/        migrations, testes SQL, funções e dados sintéticos
tests/           testes de domínio e fluxos de navegador
docs/            decisões, especificação e operação
```

Interface → serviços do módulo → cliente tipado/API. Componentes não carregam regras contábeis ou SQL. Evitar estado global duplicado; contexto de sessão e preferências apenas. Componentes acessíveis de base podem usar Radix; ícones Lucide com rótulos. Bibliotecas propostas serão verificadas antes de instalar.

## 5. Modelo de dados preliminar

| Domínio | Entidades propostas | Regras |
|---|---|---|
| Identidade | profiles, preferences | Perfil ligado a auth.users; locale, timezone e moeda |
| Finanças | accounts, categories, transactions, transaction_entries, budgets | Valor inteiro em unidade mínima; moeda explícita; transferências com partidas balanceadas na mesma moeda |
| Treinos | exercises, workout_templates, template_items, workout_sessions, workout_sets | Catálogo pessoal no MVP; histórico preserva exercício e unidade usados |
| Assistente | tasks, notes, assistant_threads, assistant_messages, action_proposals | Conversas opcionais; propostas com estado pendente/confirmada/executada/falhou |
| Metas | goals, goal_milestones, goal_progress | Unidade e fonte do progresso explícitas; vínculos tipados aos módulos |
| Agenda | calendar_events, recurrence_exceptions | Instante UTC + fuso IANA; eventos de dia inteiro usam datas locais |
| Operação | import_batches, import_rows, audit_events, push_subscriptions | Auditoria mínima sem conteúdo sensível; assinaturas privadas por usuário |

Todas as entidades pessoais terão UUID, user_id, created_at, updated_at e controle de versão quando editáveis offline. As relações devem verificar proprietário, inclusive nas chaves compostas pai/filho: um usuário não pode associar uma série à sessão de outro ou um lançamento à conta de outro. Índices começam pelos filtros reais, como (user_id, occurred_on), (user_id, starts_at) e FK utilizadas.

Finanças: data contábil como date; instante de criação separado. Não calcular dinheiro com ponto flutuante; validar escala e limites seguros no JavaScript. Saldo inicial é lançamento identificável. Edição de transferência ocorre em transação de banco. MVP usa BRL; conversão entre moedas exige modelo posterior. Arquivar contas/categorias referenciadas; evitar exclusão em cascata do histórico financeiro.

## 6. Autenticação, privacidade e isolamento

Supabase novo com Auth próprio. Login inicial por e-mail e senha; confirmação e recuperação precisam ser testadas. E-mail transacional de produção terá provedor SMTP dedicado quando necessário. OAuth social é opcional.

RLS em cada tabela exposta, grants mínimos e políticas por operação. Autorização depende do proprietário autenticado e das relações, nunca de metadados editáveis pelo usuário. UPDATE valida linha existente e novo proprietário. Views devem respeitar RLS. Storage privado com caminho por usuário e políticas próprias. Funções privilegiadas serão exceção documentada.

Frontend recebe somente URL do novo projeto e publishable key. Chaves secretas/service role, senha do banco, chave de IA e tokens de provedores ficam no backend/gerenciador de segredos. Não pedir senhas ou tokens pelo chat. Não incluir conteúdo financeiro, de treino ou conversas em logs de aplicação.

Testes com duas contas demonstram isolamento em SELECT/INSERT/UPDATE/DELETE, relações, funções e arquivos. Logout limpa cache e dados locais da conta; troca de usuário invalida consultas. Exportação e exclusão de conta terão confirmação, escopo claro e política de retenção antes do lançamento. Os dados devem poder ser exportados sem depender da IA.

## 7. PWA e offline

Manifest com nome TUUDO, ícones próprios 192/512 e maskable, start_url, theme_color e standalone; HTTPS e rotas com fallback para a SPA. Incluir instrução de instalação adaptada à plataforma.

Service worker guarda shell/assets, sem armazenar indiscriminadamente respostas autenticadas. Primeiro lançamento pode exigir rede. Atualização disponível aparece como ação; não recarregar no meio de um treino ou formulário com alterações.

Offline em etapas: primeiro shell e rascunhos de tarefas/treinos; depois fila idempotente com UUID de operação e chave única por usuário. Versão divergente produz conflito visível; relógio local não decide quem vence. Finanças exige confirmação online no MVP. Estado deve distinguir salvo no dispositivo, sincronizando, sincronizado e conflito. Fila é separada por conta e suspensa ao expirar sessão.

Armazenamento do navegador pode ser removido pelo sistema; rascunho local não é backup. Push é opcional e requer consentimento. No iOS, suporte de push depende da instalação na tela inicial e das condições da plataforma. Não prometer alarmes exatos nem execução contínua em segundo plano. A instalação PWA dispensa publicação na App Store; serviços de hospedagem, banco, e-mail e IA podem ter custos próprios.

## 8. Assistente e IA

Começar com captura estruturada e resumos por regras, úteis sem provedor pago. Na fase de IA, usar interface de provedor substituível no backend, limite de consumo por usuário e prazo de requisição. Falha da IA não bloqueia CRUD dos módulos.

Consulta de contexto limitada ao usuário autenticado. Conteúdo importado, notas e mensagens são dados não confiáveis. O modelo não recebe segredos nem executa SQL. Ferramentas de escrita têm schemas validados e allowlist. Para “registre uma despesa de R$ 50”, mostrar conta, categoria, data e valor antes de confirmar. Revalidar autorização no servidor e tornar execução idempotente; “confirmado” e “executado” são estados diferentes.

Nenhuma movimentação bancária, publicação ou alteração externa autônoma. Consentimento explícito antes de enviar dados pessoais a um provedor. Escolha de fornecedor, orçamento, retenção e modelo ficam pendentes até essa fase; nenhuma chave de IA é necessária agora.

## 9. Contrato de importação futura

Pipeline: arquivo → validação → mapeamento → simulação → reconciliação → confirmação → lote importado. Nenhuma escrita no sistema de origem.

JSON terá schema_version, source, exported_at, timezone, currency e coleções tipadas. CSV UTF-8 terá layout por entidade, cabeçalho explícito, datas ISO e convenção monetária declarada. Formatos reais serão definidos com amostra; não presumir estrutura do FinZen.

Detectar duplicação por origem + identificador externo + usuário; registrar checksum do arquivo e lote. Segunda importação do mesmo lote não duplica registros. Colisões com edições locais exigem revisão. Validar referências, linhas inválidas, unidades, fuso, categorias e totais antes de gravar. Arquivos grandes passam por staging e limites de tamanho, sem transação monolítica ilimitada.

Relatório informa lidos, válidos, duplicados, rejeitados e totais antes/depois. Desfazer lote só remove registros criados por ele que não receberam mudanças ou dependências posteriores; demais casos exigem resolução explícita. Nunca apagar todos os dados para tentar novamente. CSV exportado precisa neutralizar células interpretáveis como fórmulas.

## 10. Roadmap por entregas

Ordem baseada em dependências; não constitui promessa de prazo.

| Etapa | Entrega | Condição para avançar |
|---|---|---|
| 0 — Fundação documental | Este plano, inventário e identidade | Escopo e decisões visíveis; acessos pendentes identificados |
| 1 — Base isolada | Repo, React/TS/Tailwind, navegação, tokens, CI e shell PWA com dados sintéticos | Build, tipos, rotas, teclado e layout móvel funcionando |
| 2 — Conta e dados | Supabase TUUDO, Auth, migrations e RLS | Duas contas isoladas; nenhuma referência a bancos legados |
| 3 — Dinheiro | Contas, movimentos, transferências e orçamento | Testes de saldo, atomicidade e reconciliação passam |
| 4 — Rotina | Agenda, tarefas, metas e tela Hoje | Fuso, recorrência básica e progresso sem duplicação |
| 5 — Movimento | Fichas, sessões, séries e rascunhos offline | Sessão retoma e sincroniza uma única vez |
| 6 — Assistente | Resumo por regras; depois IA com prévia | Confirmação, isolamento, limites e falhas testados |
| 7 — Migração e beta | Importação JSON/CSV, exportação, instalação e operação | Simulação reconciliada, reimportação idempotente e restauração ensaiada |

Cada etapa termina em incremento utilizável. Preview usa dados sintéticos ou ambiente de desenvolvimento dedicado; nunca acessa produção automaticamente. Integração com calendário externo, cartões e push vêm depois do núcleo estável.

## 11. Verificação e publicação

CI: instalação pelo lockfile, lint, TypeScript, testes de domínio e build. Fluxos Playwright cobrem login, lançamento/transferência, sessão de treino, evento, meta, confirmação do assistente e importação. Testes SQL cobrem isolamento e relações. Não criar testes que apenas repitam detalhes do componente.

Validar em Safari/iPhone real quando disponível, Android e desktop; emulador não comprova suporte real de instalação/push. Acessibilidade: contraste AA, foco visível, leitura por teclado, nomes acessíveis, alvos mínimos de 44 px e movimento reduzido. Medir desempenho em dispositivo intermediário; metas iniciais de LCP ≤ 2,5 s, INP ≤ 200 ms e CLS ≤ 0,1 serão avaliadas, sem alegar aprovação antes da medição.

Vercel: projeto novo, GitHub privado autorizado, variáveis separadas por ambiente e fallback de SPA. Supabase de desenvolvimento distinto da produção quando houver ambiente remoto com dados reais; disponibilidade/custo de projetos extras deve ser conferida antes. Migrations revisadas com estratégia de compatibilidade; rollback da interface não desfaz mudanças de banco. Backups e ensaio de restauração antes de importar dados reais; retenção conforme plano contratado, sem pressupor cobertura gratuita.

## 12. Identidade original — “espaço para o seu dia”

Conceito: um organizador que abre espaço, reunindo partes da vida sem misturá-las. A assinatura visual são os dois U do nome, tratados como duas trilhas abertas com alturas complementares. Marca proposta do zero; não implica pesquisa de disponibilidade jurídica ou registro.

Direção escolhida: azul mineral, branco frio e amarelo pontual. A alternativa de cinco módulos com cores saturadas foi descartada por fragmentar a leitura; haverá uma marca unificada, com etiquetas discretas por domínio.

| Token | Valor | Uso |
|---|---|---|
| mineral | #174E69 | Ação principal e marca |
| ink | #142F3D | Texto principal |
| mist | #F3F7FA | Fundo |
| surface | #FFFFFF | Superfícies |
| signal | #F2CE63 | Destaques com texto ink |
| muted | #526776 | Texto secundário |
| border | #CCD9E1 | Divisores |
| danger | #B42335 | Erros, acompanhados de texto/ícone |

Tipografia proposta: Sora em títulos e marca; Source Sans 3 em interface; números tabulares para valores e séries. Hospedar localmente quando implementado, com licenças e acentos verificados. Alternativas de sistema enquanto fontes não estiverem disponíveis.

Escala: 12/14/16/20/28/40 px; corpo mínimo 16 px no móvel. Espaçamento 4/8/12/16/24/32/48. Cantos 12 px em campos e 20 px em painéis; botões com altura mínima 44 px. Sombras leves, sem vidro ou fundos animados. Transições de 140–200 ms e respeito a prefers-reduced-motion.

Tela Hoje usa agenda vertical como eixo; a próxima ação ganha destaque. Finanças mostra valores e listas; treino prioriza série atual e controles grandes; agenda usa tempo explícito. Não transformar todos os módulos em cartões idênticos. Interface oferece tema claro inicial; tema escuro só após contraste e estados completos.

Tom: direto e acolhedor. “Seu dia, com espaço para o que importa.” Botões: “Registrar despesa”, “Começar treino”, “Criar meta”. Erros dizem o que aconteceu e como resolver. Progresso sem culpa e sem pontuações artificiais.

O arquivo TUUDO-identidade.svg é uma prancha visual estática com marca, paleta e composição da tela Hoje. Conteúdo inteiramente demonstrativo; não é aplicativo funcional nem tela conectada.

## 13. Próximas conexões necessárias

1. GitHub: concluir `tuudox/tuudo` privado e autorizar o conector para esse repositório. A sessão atual usa outra conta. Preferir OAuth/instalação com acesso restrito; não enviar senha ou PAT no chat.
2. Supabase: disponibilizar projeto novo TUUDO e informar sua referência após criação. O acesso atual já funciona, mas só lista projetos antigos. Não reutilizar nenhum deles. Se o limite do plano impedir criação, resolver capacidade sem excluir ou pausar o FinZen.
3. Vercel: indicar o time de destino. ODS12 já está acessível; outro time exige conexão. Essa decisão será necessária para publicar, não para preparar a base local.

Nenhuma credencial é necessária para ler/revisar esta entrega ou iniciar uma interface local com dados sintéticos. SMTP, OAuth de agenda, IA e domínio só serão solicitados na fase que os utilizar.

## 14. Referências verificadas

- [Vite — guia oficial](https://vite.dev/guide/)
- [Tailwind — instalação com Vite](https://tailwindcss.com/docs/installation/using-vite)
- [Supabase — RLS e grants](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [WebKit — Web Push em apps da tela inicial](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)

Documentação consultada em 17/10/2026. O índice Markdown do changelog Supabase não pôde ser lido pelo navegador desta sessão; verificar mudanças relevantes novamente antes de implementar. Não há versões, preços ou capacidade gratuita garantidos neste plano.
