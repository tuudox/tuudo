import test from 'node:test';
import assert from 'node:assert/strict';
import { formatOpenTasks } from '../supabase/functions/morning-agenda-summary/format-open-tasks.mjs';

test('morning summary formats open tasks first with safe HTML and a useful overflow count', () => {
  const tasks = [{ title: 'Pagar luz & água' }, { title: '<Levar exames>' }, { title: 'Comprar lâmpada' }];
  assert.deepEqual(formatOpenTasks(tasks), [
    '<b>Tarefas em aberto (3)</b>',
    '• Pagar luz &amp; água',
    '• &lt;Levar exames&gt;',
    '• Comprar lâmpada',
  ]);
  assert.deepEqual(formatOpenTasks(tasks, 58), [
    '<b>Tarefas em aberto (3)</b>',
    '• Pagar luz &amp; água',
    '<i>Mais 2 tarefa(s) em aberto no TUUDO.</i>',
  ]);
});
