# Consumo de água e lembretes

Em **Hoje → Consumo de água** (ou **Mais → Consumo de água**) a pessoa define a meta diária em mililitros, registra volumes rápidos ou personalizados, corrige registros e acompanha os últimos sete dias. Os registros e preferências são privados por conta e incluídos no backup completo.

## Lembretes push

Os lembretes são enviados pelo backend entre os horários definidos, a cada intervalo selecionado, no fuso `America/Sao_Paulo`. Aos sábados e domingos, o início é às 8h ou no horário configurado, se ele for posterior. O serviço para os avisos do dia quando o consumo registrado atinge a meta. O push precisa estar permitido e ativado em cada aparelho; no iPhone, o TUUDO deve estar instalado pela opção “Adicionar à Tela de Início”. O navegador pode atrasar notificações por causa das políticas de energia e conectividade do sistema.

Para ativar a rotina no projeto:

1. Aplicar `supabase/migrations/20261101090000_water_tracking_and_reminders.sql` e `supabase/migrations/20261101100000_include_water_tracking_in_backup.sql` no Supabase.
2. Publicar a Edge Function `water-reminders` junto com a versão web.
3. Confirmar no Supabase Vault que `tuudo_push_cron_secret` existe e corresponde ao segredo usado pela função `verify_push_cron_token`. A função utiliza os segredos de servidor `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `VAPID_PRIVATE_KEY`; esses valores não devem ser colocados no frontend ou no repositório. O VAPID público já está no código cliente/servidor e sua chave privada deve corresponder a ele.
4. Confirmar que o job `tuudo-water-reminders` aparece no `pg_cron`, que o projeto mantém `pg_cron`, `pg_net` e Vault habilitados e que o usuário ativou push em **Consumo de água → Lembretes**.
5. Registrar um consumo, salvar a meta e, para conferir entrega, escolher início próximo e intervalo mínimo de 30 minutos, ativar lembretes e permitir as notificações no aparelho. A execução ocorre em janelas de 15 minutos.

Para interromper os lembretes, desative a opção na tela. Para suspender toda a rotina, remova o job `tuudo-water-reminders` no `pg_cron`; os dados de consumo permanecem guardados. Esta implementação não usa provedor pago adicional. A migration e a Edge Function precisam ser implantadas antes de considerar o envio ativo.
