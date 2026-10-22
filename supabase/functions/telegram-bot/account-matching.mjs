const normalize = value => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('pt-BR')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const BANK_ALIASES = {
  itau: ['itau', 'itau unibanco', 'Itaú', 'Itaú Unibanco'],
  nubank: ['nubank', 'nu pagamentos', 'nu bank'],
  bradesco: ['bradesco'],
  santander: ['santander'],
  c6: ['c6', 'c6 bank'],
  inter: ['banco inter', 'inter'],
  caixa: ['caixa', 'caixa economica'],
  'banco do brasil': ['banco do brasil', 'bb'],
  sicredi: ['sicredi'],
  sicoob: ['sicoob'],
  'mercado pago': ['mercado pago'],
};

export function resolveExpenseAccount(accounts, text) {
  const source = normalize(text);
  const active = (Array.isArray(accounts) ? accounts : []).filter(account => account.currency === 'BRL' && !account.archived);
  const hints = Object.values(BANK_ALIASES).flat().filter(alias => source.includes(normalize(alias)));
  const matches = active.map(account => {
    const name = normalize(account.name);
    const aliases = Object.entries(BANK_ALIASES)
      .filter(([, values]) => values.some(alias => name.includes(normalize(alias))))
      .flatMap(([key, values]) => [key, ...values]);
    const labels = [...new Set([name, ...aliases.map(normalize)])].filter(label => label.length >= 3);
    const label = labels.sort((a, b) => b.length - a.length).find(candidate => source.includes(candidate) || hints.some(hint => candidate === normalize(hint) && source.includes(normalize(hint))));
    return label ? { account, label } : null;
  }).filter(Boolean);

  if (matches.length === 1) return { status: 'matched', ...matches[0] };
  if (matches.length > 1) return { status: 'ambiguous' };
  if (hints.length) return { status: 'unavailable', hint: hints.sort((a, b) => b.length - a.length)[0] };
  return { status: 'unspecified', account: active[0] || null };
}

export function removeAccountMention(title, label) {
  if (!label) return title;
  const variants = Object.values(BANK_ALIASES).flat().concat(label).sort((a, b) => b.length - a.length);
  let result = title;
  for (const variant of variants) {
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    result = result.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:no|na|em|do|da)\\s+${escaped}(?![\\p{L}\\p{N}])`, 'giu'), ' ');
    result = result.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu'), ' ');
  }
  return result.replace(/\s+/g, ' ').trim();
}
