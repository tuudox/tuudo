import { useUiPreferences } from '../../preferences/ui-preferences';
import { money } from './finance-data';

type MoneyValueProps = {
  cents: number;
  currency?: string;
};

export function MoneyValue({ cents, currency = 'BRL' }: MoneyValueProps) {
  const { hideValues } = useUiPreferences();
  return hideValues
    ? <><span aria-hidden="true">••••••</span><span className="money-value-sr-only">Valor oculto</span></>
    : money(cents, currency);
}
