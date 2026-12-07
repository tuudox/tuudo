import { expect, test } from '@playwright/test';
import { capitalizePtBr } from '../src/lib/pt-br-format';

test('capitalizes only the first character of pt-BR date labels', () => {
  expect(capitalizePtBr('dezembro de 2026')).toBe('Dezembro de 2026');
  expect(capitalizePtBr('domingo, 6 de dezembro')).toBe('Domingo, 6 de dezembro');
  expect(capitalizePtBr('')).toBe('');
});
