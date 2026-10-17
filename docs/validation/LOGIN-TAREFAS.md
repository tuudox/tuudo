# Login e tarefas — validação de 17/10/2026

Supabase exclusivo: iqsuankjqwpklwvlnfgy / sa-east-1 / organização tuudo.

## Banco

- CRUD da própria conta aprovado.
- SELECT, UPDATE e DELETE não atingem registros de outra conta.
- INSERT para outro proprietário é negado.
- Alterar user_id é negado, inclusive pelo proprietário da tarefa.
- Acesso anônimo é negado.
- Trigger incrementa a versão; gravação da interface compara a versão anterior.
- Advisor de segurança sem ocorrências nesta verificação.

Teste transacional revertido ao final. Teste real adicional com contas temporárias A/B: login A, captura, conclusão confirmada, recarga mantendo estado, saída, login B sem tarefa de A, falha offline preservando formulário, saída. Contas, sessões e tarefas temporárias removidas; contagens finais de auth.users e public.tasks zeradas.

## Limites

Confirmação/recuperação por e-mail dependem de URLs de retorno e entrega do provedor. Fluxos de tela existem; entrega real de e-mail ainda precisa ser ensaiada com o usuário. Instalação em iPhone/Android físicos e métricas de desempenho ainda não verificadas.

## Ensaio hospedado

Login, captura, conclusão, persistência após recarga e saída foram conferidos pelo navegador embutido na prévia Vercel staging, com confirmação adicional no banco. URLs de retorno salvas no painel Supabase. A proteção Vercel foi mantida; o Chromium externo encontrou o login da plataforma. Veja docs/OPERACAO.md.
