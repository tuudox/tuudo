import type { InvestmentHistoryPoint, InvestmentOperation } from './finance-data';
import { investmentOperationBrl, investmentPerformance, type InvestmentPosition } from './investment-actions';

export type PositionInsight = {
  position: InvestmentPosition;
  gain: number;
  percent: number;
  currency: string;
  includesFx: boolean;
};

export function positionInsights(positions: InvestmentPosition[]) {
  const rows: PositionInsight[] = positions.flatMap(position => {
    const performance = investmentPerformance(position);
    const percent = performance.nativePercent ?? performance.percent;
    if (percent === undefined || !Number.isFinite(percent)) return [];
    const native = performance.nativePercent !== undefined;
    return [{
      position,
      gain: native ? performance.nativeGainLoss! : performance.gainLossBrl,
      percent,
      currency: native ? 'USD' : 'BRL',
      includesFx: position.currency === 'USD' && !native,
    }];
  });
  const ranked = [...rows].sort((a, b) => b.percent - a.percent);
  return {
    profitable: rows.filter(row => row.gain > 0).length,
    losing: rows.filter(row => row.gain < 0).length,
    balanced: rows.filter(row => row.gain === 0).length,
    withoutCost: positions.length - rows.length,
    best: ranked[0],
    worst: ranked.at(-1),
  };
}

export function monthlyDividendHistory(operations: InvestmentOperation[], now = new Date()) {
  const months = Array.from({ length: 12 }, (_, index) => new Date(now.getFullYear(), now.getMonth() - 11 + index, 1));
  return months.map(month => {
    const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
    const cents = operations
      .filter(operation => operation.kind === 'dividendo' && operation.date.slice(0, 7) === key)
      .reduce((sum, operation) => sum + investmentOperationBrl(operation), 0);
    return { key, label: new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(month).replace('.', ''), cents };
  });
}

export function monthlyPortfolioHistory(history: InvestmentHistoryPoint[]) {
  const byMonth=new Map<string,InvestmentHistoryPoint>();
  for(const point of [...history].sort((a,b)=>a.date.localeCompare(b.date)))byMonth.set(point.date.slice(0,7),point);
  return [...byMonth.values()].slice(-12);
}
