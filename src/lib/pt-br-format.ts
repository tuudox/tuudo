/** Capitalize only the first character of a pt-BR sentence, preserving lowercase prepositions. */
export function capitalizePtBr(value: string) {
  const first = Array.from(value)[0];
  return first ? first.toLocaleUpperCase('pt-BR') + value.slice(first.length) : value;
}
