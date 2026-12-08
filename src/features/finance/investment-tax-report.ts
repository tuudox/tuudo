import type { FinanceData, InvestmentOperation } from './finance-data';
import { investmentPositions } from './investment-actions';

const incomeLabels = {
  dividendo: 'Dividendo',
  jcp: 'JCP',
  rendimento: 'Rendimento',
  outro: 'A classificar',
};

function hasValidDate(operation: InvestmentOperation) {
  const timestamp = Date.parse(operation.date + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(operation.date)
    && Number.isFinite(timestamp)
    && new Date(timestamp).toISOString().slice(0, 10) === operation.date;
}

export function investmentTaxReport(data: FinanceData, year: number, today: string) {
  const cutoff = [today, year + '-12-31'].sort()[0];
  const source = data.investmentOperations ?? [];
  const datedOperations = source.filter(hasValidDate);
  const operations = datedOperations.filter(operation => operation.date <= cutoff);
  const issues = ['Confirme a abrangência dos lançamentos com os informes oficiais.'];
  if (datedOperations.length < source.length) issues.push('Há lançamentos com data inválida. Confira o histórico de operações.');

  const legacy = data.investments ?? [];
  const legacyIds = new Set(legacy.map(position => position.id));
  const baselineDate = legacy.length && data.balanceDate && data.balanceDate <= cutoff ? data.balanceDate : null;
  let positions: ReturnType<typeof investmentPositions> = [];
  try {
    positions = investmentPositions({ ...data, balanceDate: baselineDate, investmentOperations: operations, investmentQuotes: [] })
      .filter(position => baselineDate || !legacyIds.has(position.id));
  } catch {
    issues.push('A reconstrução das posições encontrou uma venda sem saldo suficiente. Confira o histórico de compras e vendas.');
  }
  if (baselineDate) {
    issues.push('Confirme os custos e as quantidades herdados do backup com os informes oficiais.');
  } else if (legacy.length) {
    issues.push('Confirme a data-base, a quantidade e o custo das posições importadas.');
  }

  const income = operations
    .filter(operation => operation.kind === 'dividendo' && operation.date.startsWith(year + '-'))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(operation => ({
      ...operation,
      label: incomeLabels[operation.dividendType ?? 'outro'],
    }));
  if (income.length) issues.push('Confira fonte pagadora, CNPJ, valor bruto e IR retido nos informes dos rendimentos.');
  if (positions.some(position => position.currency !== 'BRL') || income.some(operation => operation.currency !== 'BRL')) {
    issues.push('Confira o câmbio e os valores dos investimentos no exterior com os documentos oficiais.');
  }
  return { cutoff, positions, legacy: baselineDate ? [] : legacy, baselineDate, income, issues };
}
