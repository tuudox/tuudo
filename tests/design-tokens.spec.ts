import { expect, test } from '@playwright/test';

test('the index stylesheet owns the runtime light and dark palettes', async ({ page }) => {
  await page.goto('/');
  await page.locator('html').evaluate(element => element.setAttribute('data-theme', 'light'));
  const readPalette = () => page.locator('html').evaluate(element => {
    const style = getComputedStyle(element);
    return Object.fromEntries(['--ink', '--deep', '--mineral', '--muted', '--line', '--canvas', '--surface', '--surface-soft', '--tuudo-mint', '--tuudo-coral', '--tuudo-aqua', '--tuudo-violet', '--tuudo-amber']
      .map(token => [token, style.getPropertyValue(token).trim()]));
  });

  expect(await readPalette()).toMatchObject({
    '--ink': '#142f3d', '--deep': '#0d171f', '--mineral': '#91c8df', '--muted': '#526776',
    '--line': '#d9e3e8', '--canvas': '#f2f6f7', '--surface': '#fff', '--surface-soft': '#e8f0f2',
    '--tuudo-mint': '#55d6a8', '--tuudo-coral': '#ff827b', '--tuudo-aqua': '#5bcce1',
    '--tuudo-violet': '#b6a0ff', '--tuudo-amber': '#ffb45f',
  });

  await page.locator('html').evaluate(element => element.setAttribute('data-theme', 'dark'));
  expect(await readPalette()).toMatchObject({
    '--ink': '#edf3f5', '--deep': '#0d171f', '--mineral': '#91c8df', '--muted': '#a1b5bd',
    '--line': '#29414d', '--canvas': '#0d171f', '--surface': '#142630', '--surface-soft': '#192f3b',
    '--tuudo-mint': '#65ddb2', '--tuudo-coral': '#ff9289', '--tuudo-aqua': '#69d5e9',
    '--tuudo-violet': '#c0afff', '--tuudo-amber': '#ffc174',
  });
});
