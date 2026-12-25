import { expect, test } from '@playwright/test';

test('@live Compose services support network to store replenishment delivery', async ({ page }) => {
  test.setTimeout(90_000);
  const externalRequests: string[] = [];
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('request', (request) => {
    if (/^https?:\/\//.test(request.url()) && !request.url().startsWith('http://127.0.0.1:4173')) externalRequests.push(request.url());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  await page.goto('/');
  const skipGuide = page.getByRole('button', { name: 'Skip guide' });
  if (await skipGuide.isVisible().catch(() => false)) await skipGuide.click();
  await page.getByRole('combobox', { name: 'Role', exact: true }).selectOption('operator');
  await expect(page.locator('[data-demo-mode="false"]')).toBeVisible();
  await expect(page.getByTestId('network-map')).toBeVisible();
  await expect(page.getByTestId('network-store-marker')).toHaveCount(3, { timeout: 60_000 });
  await page.getByRole('button', { name: 'Fly to Central Market' }).dispatchEvent('click');
  await expect(page.locator('[data-testid="store-scene"] canvas').first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('live-sku-detail-panel')).toBeVisible();
  await expect(page.getByTestId('live-forecast-chart').locator('svg')).toBeVisible({ timeout: 60_000 });
  const initialStock = Number(await page.getByTestId('live-on-hand').textContent());
  expect(initialStock).toBeGreaterThan(0);

  await page.getByTestId('create-live-replenishment').click();
  await expect(page.getByTestId('live-truck-marker')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Delivery received/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Store', exact: true }).click();
  await expect(page.getByTestId('live-order-status')).toContainText('received');
  await expect.poll(async () => Number(await page.getByTestId('live-on-hand').textContent()), { timeout: 15_000 }).toBeGreaterThan(initialStock);

  expect(externalRequests).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
