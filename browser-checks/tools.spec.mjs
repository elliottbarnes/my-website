import { test, expect } from '@playwright/test';

test('the three Firebase tools are ordinary links with JavaScript disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled:false, viewport:{width:360,height:800} });
  try {
    const page = await context.newPage();
    await page.goto(baseURL);
    for (const id of ['emotion-detection-cnn','daymark','context-press']) {
      const card = page.locator('#' + id);
      await expect(card.locator('h3')).toBeVisible();
      await expect(card.locator('.tool-demo')).toHaveAttribute('href', 'https://elliottbarnes.ca/' + id + '/');
      await expect(card.locator('.source-link')).toHaveAttribute('href', 'https://github.com/elliottbarnes/' + id);
    }
  } finally { await context.close(); }
});

test('the university checkpoint reacts to light, scans patches and processes images without a network round trip', async ({ page, context, baseURL }) => {
  const requests = [];
  context.on('request', r => requests.push([r.method(),new URL(r.url()).origin]));
  await page.goto('/emotion-detection-cnn/');
  await expect(page.locator('#hval')).toHaveText('85.1%');
  await expect(page.locator('#bars button')).toHaveCount(41);
  await page.locator('#bars button').nth(27).click();
  await expect(page.locator('#hval')).toHaveText('64.3%');
  await page.locator('[data-light="100"]').click();
  await page.locator('#bars button').nth(27).click();
  await expect(page.locator('#hval')).toHaveText('40.1%');
  await page.locator('[data-layer="3"]').click();
  await expect(page.locator('#shape')).toHaveText('1 × 1 × 128');
  await page.locator('#scan').click();
  await expect(page.locator('#report')).toContainText('Strongest change', {timeout:15000});
  await expect(page.locator('#patchlist li')).toHaveCount(36);
  const png = await page.locator('#face').evaluate(c => c.toDataURL().split(',')[1]);
  const before = requests.length;
  await page.setInputFiles('#file', {name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await expect(page.locator('#state')).toContainText('Local photo');
  await page.locator('#reset').click();
  await expect(page.locator('#hval')).toHaveText('85.1%');
  await expect(page.locator('#patchlist li')).toHaveCount(0);
  expect(requests).toHaveLength(before);
  for (const request of requests) expect(request).toEqual(['GET',new URL(baseURL).origin]);
});

test('Daymark and Context Press can use the same-origin published responses', async ({ page }) => {
  await page.goto('/daymark/');
  await page.locator('#day').fill('2027-04-15');
  await page.locator('#day').dispatchEvent('change');
  await page.locator('#compare').click();
  await expect(page.locator('#report-status')).toContainText('monthly almanac');
  await expect(page.locator('#spots tr')).toHaveCount(7);
  await page.goto('/context-press/');
  await page.locator('#compare').click();
  await expect(page.locator('#lab-status')).toContainText('Published sample results');
  await expect(page.locator('#results > *')).toHaveCount(2);
});
