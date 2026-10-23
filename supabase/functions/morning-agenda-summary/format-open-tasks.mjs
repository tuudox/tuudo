export function formatOpenTasks(tasks, maxChars = 2200) {
  if (!tasks.length) return [];
  const heading = `<b>Tarefas em aberto (${tasks.length})</b>`;
  const lines = [heading];
  let used = heading.length;
  let included = 0;
  for (const task of tasks.slice(0, 100)) {
    const title = String(task.title || 'Tarefa sem título').slice(0, 120).replace(/\s+/g, ' ').replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
    const line = `• ${title}`;
    if (used + line.length + 1 > maxChars) break;
    lines.push(line);
    used += line.length + 1;
    included++;
  }
  if (included < tasks.length) lines.push(`<i>Mais ${tasks.length - included} tarefa(s) em aberto no TUUDO.</i>`);
  return lines;
}
