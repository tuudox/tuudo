const normalize = value => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('pt-BR');

const matches = (value, pattern) => pattern.test(value);

export function inferExpenseCategory(title, message = '') {
  const text = normalize(`${title} ${message}`);

  if (matches(text, /\b(gnv|gasolina|etanol|diesel|combustivel|abastecimento|posto de combustivel|uber|99pop|taxi|onibus|metro|pedagio|estacionamento|passagem)\b/)) return 'Transporte';
  if (matches(text, /\b(restaurante|almoco|jantar|cafe|lanche|lanchonete|padaria|mercado|supermercad(?:o|os)|ifood|delivery|comida|refeicao)\b/)) return 'Alimentação';
  if (matches(text, /\b(farmacia|drogaria|medico|consulta|exame|hospital|clinica|dentista|remedio|medicamento|terapia)\b/)) return 'Saúde';
  if (matches(text, /\b(aluguel|condominio|energia|luz|eletricidade|agua|gas de cozinha|internet|telefone|iptu|manutencao da casa|material de construcao)\b/)) return 'Moradia';
  if (matches(text, /\b(racao|veterinario|pet shop|banho e tosa|vacina do cachorro|vacina do gato)\b/)) return 'Animais';
  if (matches(text, /\b(escola|faculdade|curso|livro|mensalidade escolar|material escolar)\b/)) return 'Educação';
  if (matches(text, /\b(netflix|spotify|disney|prime video|streaming|cinema|teatro|show|parque|jogo)\b/)) return 'Lazer';
  if (matches(text, /\b(viagem|hotel|hospedagem|passagem aerea|airbnb|resort)\b/)) return 'Viajens';
  if (matches(text, /\b(roupa|calcado|sapato|vestido|camisa|calca|tenis)\b/)) return 'Roupa';
  if (matches(text, /\b(cabeleireiro|barbearia|corte de cabelo|salao|manicure|cosmetico|perfume)\b/)) return 'Cuidados Pessoais';
  if (matches(text, /\b(assinatura|mensalidade de aplicativo|plano mensal)\b/)) return 'Assinaturas';

  return 'Outros';
}
