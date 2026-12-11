import { expect, test } from '@playwright/test';

test('demo store renders a canvas and opens SKU details from a shelf', async ({ page }) => {
  test.setTimeout(120_000);
  const externalRequests: string[] = [];
  const browserErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('request', (request) => {
    if (/^https?:\/\//.test(request.url()) && !request.url().startsWith('http://127.0.0.1:4173')) externalRequests.push(request.url());
  });
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  await page.goto('/');
  await expect(page.locator('[data-demo-mode="true"]')).toBeVisible();
  await expect(page.getByText('DEMO MODE')).toBeVisible();
  const canvas = page.locator('[data-testid="store-scene"] canvas').first();
  await expect(canvas).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => canvas.evaluate((element) => element.width > 0 && element.height > 0), { timeout: 60_000 }).toBe(true);
  const hasWebGl = await canvas.evaluate((element) => {
    const canvasElement = element as HTMLCanvasElement;
    return Boolean(canvasElement.getContext('webgl2') || canvasElement.getContext('webgl'));
  });
  expect(hasWebGl).toBe(true);

  await page.getByTestId('shelf-hit').first().click();
  await expect(page.getByTestId('sku-detail-panel')).toBeVisible();
  await page.getByRole('button', { name: 'Create replenishment' }).click();
  const orderTimeline = page.getByTestId('order-timeline');
  await expect(orderTimeline).toContainText('pending');
  await expect(orderTimeline.getByTestId('order-row').first()).toHaveAttribute('data-status', 'pending');

  await page.getByRole('button', { name: 'Network', exact: true }).click();
  await expect(page.getByTestId('network-map')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('network-store-marker')).toHaveCount(3, { timeout: 60_000 });
  await expect(page.getByText('© OpenStreetMap contributors')).toBeVisible();
  await page.getByRole('button', { name: 'Fly to North Market' }).click();
  await expect(page.getByRole('button', { name: 'Store', exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 10_000 });
  await expect(page.locator('[data-testid="store-scene"] canvas')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('combobox', { name: 'Store' })).toHaveValue('store-north');

  expect(externalRequests).toEqual([]);
  expect(browserErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
