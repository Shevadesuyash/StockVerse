import { expect, test } from '@playwright/test';

test('demo store renders a canvas and opens SKU details from a shelf', async ({ page }) => {
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    if (/^https?:\/\//.test(request.url()) && !request.url().startsWith('http://127.0.0.1:4173')) externalRequests.push(request.url());
  });

  await page.goto('/');
  await expect(page.locator('[data-demo-mode="true"]')).toBeVisible();
  await expect(page.getByText('DEMO MODE')).toBeVisible();
  const canvas = page.locator('canvas').first();
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((element) => element.width > 0 && element.height > 0)).toBe(true);
  const hasWebGl = await canvas.evaluate((element) => {
    const canvasElement = element as HTMLCanvasElement;
    return Boolean(canvasElement.getContext('webgl2') || canvasElement.getContext('webgl'));
  });
  expect(hasWebGl).toBe(true);

  await page.getByTestId('shelf-hit').first().click();
  await expect(page.getByTestId('sku-detail-panel')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create replenishment' })).toBeVisible();
  expect(externalRequests).toEqual([]);
});
