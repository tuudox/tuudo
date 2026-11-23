import { expect, test } from '@playwright/test';

test('a stalled session refresh leaves the sign-in form available', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('tuudo.auth.v1', JSON.stringify({
      access_token: 'test.test.test',
      refresh_token: 'test-refresh',
      token_type: 'bearer',
      expires_at: Math.floor(Date.now() / 1000) - 60,
      expires_in: 3600,
      user: { id: '11111111-1111-4111-8111-111111111111', email: 'test@example.invalid' },
    }));
  });
  let releaseRefresh: () => void = () => {};
  const refreshGate = new Promise<void>(resolve => { releaseRefresh = resolve; });
  await page.route('**/auth/v1/token?grant_type=refresh_token', async route => {
    await refreshGate;
    await route.fulfill({ status: 400, json: { code: 'refresh_token_not_found', message: 'Refresh token not found' } });
  });
  await page.route('**/auth/v1/token?grant_type=password', route =>
    route.fulfill({ status: 400, json: { code: 'invalid_credentials', error_code: 'invalid_credentials', message: 'Invalid login credentials' } }));
  try {
    const refreshStarted = page.waitForRequest('**/auth/v1/token?grant_type=refresh_token');
    await page.goto('/');
    await refreshStarted;
    await expect(page.getByText('A sessão demorou para responder.', { exact: false })).toBeVisible({ timeout: 9_000 });
    await page.getByLabel('E-mail', { exact: true }).fill('test@example.invalid');
    await page.getByLabel('Senha', { exact: true }).fill('example-password');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText('E-mail ou senha incorretos.', { exact: false })).toBeVisible();
  } finally {
    releaseRefresh();
  }
});
