# Treinos do Tuudo — implantação e pendências

Atualizado em 20/10/2026. O usuário autorizou implementar a fila completa, sem atualizações intermediárias, exceto dúvidas e decisões fora do plano. Uso principal: iPhone, pelo atalho do Safari na Tela de Início. Integrações com Apple Watch foram originalmente previstas para uma aquisição futura.

## Biblioteca e fichas
- [x] Catálogo local com 871 exercícios em português, nomes, instruções, músculos e equipamentos. Fonte Free Exercise DB + tradução comunitária CC0 de gugeldev/exercicios-bd-ptbr; correções de nomes ambíguos e tradução adicional de três movimentos. Cinco registros sem instruções de origem foram excluídos e listados em public/exercises/import-report.json.
- [x] Busca sem distinção de acentos, paginação, filtro por região, seleção pesquisável para adicionar e substituir exercícios.
- [x] Preservadas as 26 imagens de 13 exercícios iniciais. Em 19/10, diante da ressalva da fonte de tradução sobre direitos de imagem, o usuário escolheu manter somente esse conjunto enquanto verificamos os direitos. Nenhuma mídia adicional foi importada.
- [ ] Confirmar os direitos específicos das imagens existentes antes de ampliar o conjunto. Licenças dos dados não constituem confirmação de titularidade das fotografias.
- [x] Fichas por dia: nome, exercícios personalizados, região, séries, repetições/tempo, carga planejada e descanso; reordenação, remoção, substituição e rascunho cancelável.
- [x] Corpo inteiro (sem prioridade) ou todas as regiões desejadas, sem limite de três; considera todas as prioridades.
- [x] Equipamentos disponíveis e exclusões por nome exato; geração bloqueia configurações sem exercício compatível. Observações sobre lesões são armazenadas, sem interpretação clínica automática.
- [x] Tempo disponível de 10 a 120 minutos e sessão rápida de 20 minutos. Estimativa de duração usa 45 s por série mais descanso; não é garantia do tempo real. Adaptação altera a sessão, preservando a ficha regular.
- [x] Fluxo separado para começar uma ficha totalmente em branco e depois preencher os exercícios manualmente. Permite selecionar 1–7 dias; ao substituir a programação, mantém histórico, metas, cardio e medidas.
- [x] Geração generativa via Gemini no backend, restrita ao catálogo local e com validação dos exercícios retornados. A pessoa precisa entrar na conta, consentir com o envio de preferências básicas e editar a sugestão antes de salvar.
- [ ] Configurar `GEMINI_API_KEY` como variável secreta do projeto TUUDO na Vercel. A chave não deve ser enviada na conversa nem exposta no frontend. Para manter uso sem cobrança, usar projeto/chave no Free Tier e manter faturamento desativado; solicitações param ao atingir a cota. Confirmar a configuração antes de considerar a geração publicada.

## Treino no celular
- [x] Sessão com cópia da ficha, repetições/segundos, carga decimal, esforço opcional (1–10), aquecimento/trabalho, desfazer e encerramento parcial.
- [x] Próximo exercício durante descanso, imagens quando disponíveis e referência do treino anterior pelo mesmo nome/número de série, sem usar aquecimento.
- [x] Rascunhos locais por conta/sessão/exercício/série. Séries concluídas vão ao planejamento e ao backup. Rascunhos ainda não concluídos não sincronizam.
- [x] Pausar e retomar sessão/descanso; campos bloqueados enquanto pausado. Avaliação opcional de cansaço e dor muscular (0–10) no encerramento.
- [x] Corrigir quantidade, unidade, carga, tipo e esforço de séries de treinos encerrados, recalculando análises e metas.
- [x] Atalhos de navegação, botões com área de toque de pelo menos 44 px e layout sem rolagem horizontal nos testes de 390 × 844.

## Offline e preservação de dados
- [x] Cache por conta, fila de alterações offline e sincronização ao reconectar. Alterações concorrentes não são sobrescritas automaticamente: o usuário escolhe a versão após exportar uma cópia.
- [x] Atualizações online usam comparação do updated_at para evitar sobrescrita silenciosa. Versão devolvida pelo servidor é usada como base da próxima atualização.
- [x] App, catálogo e imagens atuais pré-carregados pelo service worker; recarga offline validada em build de produção.
- [x] Backup geral corrigido para preservar sessões, metas, cardio, medidas/fotos, equipamentos, exclusões e cargas planejadas. Teste de ida e volta incluído.
- Limites: precisa haver uma cópia previamente carregada; acesso offline depende da sessão local disponível. Não promete autenticação nova sem internet.

## Descanso e notificações
- [x] Cronômetro visual baseado em prazo absoluto, mais 30 s, encerramento, pausa e retomada.
- [x] Controle de ativação explícita de Web Push para treino; não remove as assinaturas dos lembretes financeiros ao desativar avisos de treino.
- [x] Backend workout-reminders publicado no Supabase Tuudo, com autenticação própria por segredo interno, controle de entrega por sessão/prazo e expiração. Job a cada 10 s só chama a função quando existe descanso elegível; rotina de limpeza do histórico.
- [x] Migração remota 20261019171251_workout_rest_reminders aplicada; RLS ativa, leitura anônima e escrita autenticada negadas na tabela interna; jobs conferidos.
- [x] Push de treino pede silent:true e abre /treinos; lembretes financeiros preservam /financas. Não há reprodução de áudio nem controle da música.
- [ ] Validação final no iPhone do usuário: permissão, app na Tela de Início, tela bloqueada, uso de outra página, fones/música, cancelamento e entrega. Push depende de internet e ajustes do iOS, com entrega sem precisão garantida. Som/vibração são controlados pelo sistema; não foi acrescentado áudio próprio para evitar interrupções.

## Evolução, corpo e análise
- [x] Registro/editoração de peso, cintura, peito, quadril, braço e coxa; gráfico e histórico por data.
- [x] Fotos privadas no planejamento, reduzidas a JPEG (até 20 imagens), comparação lado a lado e remoção por edição. JPEG/PNG/WebP e HEIC/HEIF quando o navegador consegue decodificar. Incluídas no backup e na exportação completa.
- [x] Resumo de 7/30 dias ou intervalo: treinos, aquecimento separado, trabalho, repetições, segundos, esforço médio, maior carga e volume. Datas no fuso de São Paulo. Volume exclui séries por tempo.
- [x] Mapa esquemático de frente/costas por sete regiões, com intensidade por séries ou frequência, seleção de região e totalização. Participações secundárias conhecidas podem ser incluídas sem duplicar volume global.
- [x] Tempo desde o último trabalho muscular, avaliação de dor/cansaço e referência ajustável de recuperação. Referência inicial de 48 h documentada pela ACSM; conclusão do intervalo não significa recuperação individual confirmada.
- Limite do mapa: agregação por região; não é um modelo anatômico preciso por cabeça muscular, nem medição de crescimento.
- [x] Exportação completa JSON (inclui medidas/fotos) e CSV de séries/cardio, com proteção contra fórmulas em textos exportados.

## Metas, revisão e incentivos
- [x] Metas de número de treinos, carga com mínimo de repetições, minutos/distância de cardio e medidas corporais (aumentar ou reduzir), com inicial, alvo, início, prazo e progresso automático.
- [x] Recorrência semanal para quantidade de treinos, minutos e distância; semana de segunda a domingo, limitada ao prazo da meta.
- [x] Editar, arquivar e restaurar metas, preservando dados ao gerar fichas.
- [x] Conquistas por treinos, minutos de cardio e primeira meta alcançada, sem punição por descanso.
- [x] Identifica dois treinos com teto de repetições atingido para sugerir revisão, sem aumento automático. Usuário escolhe e confirma a carga planejada. Relato de dor ou cansaço alto suprime a sugestão.
- [x] Lembrete para revisar a ficha após oito sessões com registros desde sua geração, sem afirmar que seja necessário trocá-la.

## Cardio e relógios
- [x] Caminhada, corrida, bicicleta, esteira, elíptico, escada e outro; data, duração, intensidade e distância opcional. Edição, histórico, resumo e metas.
- [x] Velocidade, inclinação e frequência cardíaca opcionais; vínculo independente/antes/depois da musculação e ficha relacionada.
- [x] Cronômetro contínuo/intervalado com pausa, retomada, rodadas e reaproveitamento da duração no registro. Estado local por conta; não emite som.
- [x] Importação revisável de GPX com horários e TCX com duração; evita duplicatas por origem/horário, descarta coordenadas e preserva o identificador ao editar. Não é conexão automática com relógio.
- [ ] Integração direta Redmi Watch 5 Active/Mi Fitness: depende de ponte compatível e autorização externa. Pergunta pendente ao usuário sobre uso de Strava. Não há conexão direta implementada ou prometida.
- [ ] Apple Saúde/HealthKit e app Apple Watch: exige versão nativa de iPhone/watchOS, credenciais/assinatura e validação em ambiente Apple. Pergunta pendente ao usuário se deve permanecer como etapa futura após concluir a versão web.
- [ ] Avisos, consulta de exercício e conclusão de séries diretamente no Apple Watch, após a etapa nativa.

## Validação e entrega
- Build aprovado; 35 testes de lógica/backup e 12 testes de navegador em build de produção aprovados, incluindo os módulos, a tela Hoje e o acesso às metas de treino após integrar o novo visual escuro aprovado. Fluxo móvel, fotos/medidas, pausa, importação GPX, prevenção de duplicatas, fila offline, conflitos e recarga/imagens sem rede conferidos.
- Testes de navegador usam Chromium com viewport de celular; não substituem validação no Safari/iPhone físico.
- Frontend publicado em https://tuudo-tuudox.vercel.app/treinos pelo fluxo GitHub → Vercel, commit de integração a5d28d6. Relatório de importação público conferido (HTTP 200, 871 exercícios) e teste na versão pública passou: visual escuro, catálogo, início de sessão, carga decimal e ausência de erros de execução/rolagem horizontal. Backend de lembretes já aplicado no Supabase. As alterações visuais remotas bc2c708 e 2f9ddea foram preservadas.
- Não considerar toda a fila concluída enquanto as dependências externas acima permanecerem pendentes.
