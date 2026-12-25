import { expect, test } from '@playwright/test';

test('demo store renders a canvas and opens SKU details from a shelf', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    const stats = { current: 0, maxPerFrame: 0 };
    (window as Window & { __stockverseDrawStats?: typeof stats }).__stockverseDrawStats = stats;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => raf((time) => {
      stats.maxPerFrame = Math.max(stats.maxPerFrame, stats.current);
      stats.current = 0;
      callback(time);
    });
    const patched = new Set<object>();
    for (const name of ['WebGLRenderingContext', 'WebGL2RenderingContext'] as const) {
      const ctor = window[name];
      if (!ctor || patched.has(ctor.prototype)) continue;
      patched.add(ctor.prototype);
      for (const method of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        if (!Object.prototype.hasOwnProperty.call(ctor.prototype, method)) continue;
        const original = (ctor.prototype as unknown as Record<string, (...args: unknown[]) => unknown>)[method];
        if (!original) continue;
        (ctor.prototype as unknown as Record<string, (...args: unknown[]) => unknown>)[method] = function (...args: unknown[]) {
          stats.current += 1;
          return original.apply(this, args);
        };
      }
    }
  });
  const externalRequests: string[] = [];
  const browserErrors: string[] = [];
  const consoleErrors: string[] = [];
  const httpErrors: string[] = [];
  page.on('response', (response) => { if (response.status() >= 400) httpErrors.push(`${response.status()} ${response.url()}`); });
  page.on('request', (request) => {
    if (/^https?:\/\//.test(request.url()) && !request.url().startsWith('http://127.0.0.1:4173')) externalRequests.push(request.url());
  });
  page.on('pageerror', (error) => browserErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  await page.goto('./');
  await expect(page.locator('[data-demo-mode="true"]')).toBeVisible({ timeout: 60_000 });
  const skipGuide = page.getByRole('button', { name: 'Skip guide' });
  if (await skipGuide.isVisible().catch(() => false)) await skipGuide.click();
  await expect(page.locator('[data-demo-mode="true"]')).toBeVisible();
  await expect(page.getByText('DEMO MODE')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sound effects' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Start story tour' })).toHaveAttribute('aria-pressed', 'false');
  const canvas = page.locator('[data-testid="store-scene"] canvas').first();
  await expect(canvas).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => canvas.evaluate((element) => element.width > 0 && element.height > 0), { timeout: 60_000 }).toBe(true);
  await page.waitForTimeout(1200);
  const drawStats = await page.evaluate(() => (window as Window & { __stockverseDrawStats?: { current: number; maxPerFrame: number } }).__stockverseDrawStats);
  const maxDrawCalls = drawStats?.maxPerFrame ?? drawStats?.current ?? 0;
  console.log(`Store WebGL peak draw calls: ${maxDrawCalls}`);
  expect(maxDrawCalls).toBeGreaterThan(0);
  expect(maxDrawCalls).toBeLessThan(150);
  const hasWebGl = await canvas.evaluate((element) => {
    const canvasElement = element as HTMLCanvasElement;
    return Boolean(canvasElement.getContext('webgl2') || canvasElement.getContext('webgl'));
  });
  expect(hasWebGl).toBe(true);

  await page.getByTestId('shelf-hit').first().click();
  await expect(page.getByTestId('sku-detail-panel')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create replenishment' })).toBeDisabled();
  await page.getByRole('combobox', { name: 'Role', exact: true }).selectOption('admin');
  const target = page.getByRole('spinbutton', { name: 'Target on hand' });
  const originalStock = Number(await target.inputValue());
  await page.getByRole('button', { name: '-1', exact: true }).click();
  await page.getByRole('button', { name: 'Update Stock', exact: true }).click();
  await expect(target).toHaveValue(String(Math.max(0, originalStock - 1)));
  await expect(page.getByText('Admin stock adjustment', { exact: true }).last()).toBeVisible();
  await expect.poll(() => page.locator('.topbar').evaluate((bar) => Array.from(bar.querySelectorAll('select,button')).filter((node) => (node as HTMLElement).offsetWidth > 0).every((node) => node.getBoundingClientRect().right <= innerWidth))).toBe(true);
  await page.getByRole('button', { name: 'Create replenishment' }).click();
  const orderTimeline = page.getByTestId('order-timeline');
  await expect(orderTimeline).toContainText('pending');
  await expect(orderTimeline.getByTestId('order-row').first()).toHaveAttribute('data-status', 'pending');

  await page.getByRole('button', { name: 'Network', exact: true }).click();
  await expect(page.getByTestId('network-map')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('network-store-marker')).toHaveCount(3, { timeout: 60_000 });
  await expect(page.getByTestId('network-hub-marker')).toBeVisible();
  await expect.poll(async () => Number(await page.getByTestId('network-map').getAttribute('data-route-count'))).toBeGreaterThan(0);
  await expect(page.getByText('© OpenStreetMap contributors')).toBeVisible();
  await page.getByRole('button', { name: 'Play simulation' }).click();
  await expect(page.getByRole('button', { name: 'Pause simulation' })).toBeVisible();
  await page.getByRole('button', { name: 'Pause simulation' }).click();
  await expect(page.getByTestId('network-store-marker')).toHaveCount(3);
  await page.getByRole('button', { name: 'Fly to North Market' }).dispatchEvent('click');
  await expect(page.getByRole('button', { name: 'Store', exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 10_000 });
  const returnedCanvas = page.locator('[data-testid="store-scene"] canvas').first();
  await expect(returnedCanvas).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => returnedCanvas.evaluate((element) => element.width > 0 && element.height > 0), { timeout: 60_000 }).toBe(true);
  const returnedWebGl = await returnedCanvas.evaluate((element) => {
    const canvasElement = element as HTMLCanvasElement;
    return Boolean(canvasElement.getContext('webgl2') || canvasElement.getContext('webgl'));
  });
  expect(returnedWebGl).toBe(true);
  await expect(page.getByRole('combobox', { name: 'Store' })).toHaveValue('store-north');

  expect(externalRequests).toEqual([]);
  expect(browserErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(httpErrors).toEqual([]);
});
