import { openStudio } from './helpers/studio.mjs';
import { test, expect } from '@playwright/test';

test('the three home demos and Studio utility work as ordinary links with JavaScript disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled:false, viewport:{width:360,height:800} });
  try {
    const page = await context.newPage();
    await page.goto(baseURL);
    const repo = 'https://github.com/elliottbarnes/';
    for (const id of ['emotion-detection-cnn','daymark']) {
      const demo = page.locator('.play-lab[data-demo="' + id + '"]');
      await expect(demo).toHaveAttribute('href', 'https://elliottbarnes.ca/' + id + '/');
      await expect(page.locator('[data-source="' + id + '"]')).toHaveAttribute('href', repo + id);
    }
    await expect(page.locator('.receiver .lab-source')).toHaveText('CNN · 48 × 48');
    const press = page.locator('h2 .press-jump[data-demo="pixel-press"]');
    await expect(press).toHaveText('Pixel Press');
    await expect(press).toHaveAttribute('href', '#pixel-press');
    await expect(page.locator('.bench-link[data-source="pixel-press"]'))
      .toHaveAttribute('href', repo + 'my-website/blob/main/assets/pixel-press.js');
    await expect(page.locator('a[href*="/context-press"]')).toHaveCount(0);
    await page.locator('[data-studio]').click();
    await expect(page.locator('[data-sketch]')).toBeHidden();
    const utility = page.locator('a.context-link');
    await expect(utility).toBeVisible();
    await expect(utility).toHaveAttribute('href', 'https://elliottbarnes.ca/context-press/');
    await expect(page.locator('[data-demo]')).toHaveCount(7);
  } finally { await context.close(); }
});

test('Studio sketch picker opens the named project, announces it and returns to its source', async ({ page }) => {
  const sketches = [
    ['attention', 'Causal attention', 'ellmiott', 'ellmiott_gpt/model.py'],
    ['batch', 'Bounded queue', 'batchline', 'src/inference_service/batching.py'],
    ['pointer', 'JSON pointer', 'evaldeck', 'src/evaldeck/checks.py'],
  ];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openStudio(page);
  const picker = page.getByRole('combobox', { name: 'Replay a Studio sketch' });
  const surface = page.getByRole('group', { name: 'interactive source code' });
  const scene = page.locator('#scene'), feedback = scene.locator('#scene-feedback');
  await expect(picker).toBeVisible();
  await expect(surface).toHaveAccessibleDescription(/Escape to return to code/i);
  await expect(feedback).toHaveRole('status');
  await expect(feedback).toHaveAttribute('aria-live', 'polite');
  for (const [width, height] of [[320, 568], [844, 375], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await picker.scrollIntoViewIfNeeded();
    await picker.focus();
    await expect(picker).toBeFocused();
    expect(await picker.evaluate(node => {
      const rect = node.getBoundingClientRect();
      return rect.width >= 24 && rect.height >= 24 &&
        document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === node;
    }), `reachable picker at ${width}px`).toBe(true);
    for (const [kind, label, repo, path] of sketches) {
      await picker.selectOption({ label });
      await expect(scene).toHaveAttribute('data-effect', kind);
      await expect(picker).toHaveValue('');
      await expect(surface).toBeFocused();
      await expect(feedback).toContainText(label, { ignoreCase: true });
      const name = repo + '/' + path;
      await expect(scene.locator('[data-scene-file]')).toHaveText(name);
      const source = scene.locator('[data-scene-source]');
      await expect(source).toHaveAccessibleName('source ↗ — ' + name + ' on GitHub');
      const link = new URL(await source.getAttribute('href'));
      expect(link.origin).toBe('https://github.com');
      const pinned = link.pathname.match(/^\/elliottbarnes\/([^/]+)\/blob\/[a-f0-9]{40}\/(.+)$/);
      expect(pinned?.slice(1)).toEqual([repo, path]);
      expect(link.hash).toMatch(/^#L\d+-L\d+$/);
      await expect(scene.locator('[data-scene-demo]')).toHaveAttribute('href', await page.locator('#' + repo + ' [data-demo]').getAttribute('href'));
      expect(await scene.evaluate(node => document.documentElement.scrollWidth <= innerWidth + 1 &&
        node.scrollWidth <= node.clientWidth + 1), `${label} fits at ${width}px`).toBe(true);
      if (kind === 'attention') {
        // A reset picker must let a visitor replay the very same option.
        await page.keyboard.press('Escape');
        await expect(scene).toHaveAttribute('data-effect', '');
        await expect(feedback).toContainText(/returned to source code/i);
        await expect(surface).toBeFocused();
        await expect(scene.locator('[data-scene-file]')).toHaveText(name);
        await picker.selectOption({ label });
        await expect(scene).toHaveAttribute('data-effect', kind);
      }
    }
    await page.keyboard.press('Escape');
    await expect(scene).toHaveAttribute('data-effect', '');
  }
});

test('the university checkpoint reacts to light, scans patches and processes images without a network round trip', async ({ page, context, baseURL }) => {
  const requests = [];
  context.on('request', r => requests.push([r.method(),new URL(r.url()).origin]));
  await page.goto('/emotion-detection-cnn/');
  await expect(page.locator('#hval')).toHaveText('73.1%');
  await expect(page.locator('#bars button')).toHaveCount(41);
  await page.locator('#bars button').nth(27).click();
  await expect(page.locator('#hval')).toHaveText('64.2%');
  await page.locator('[data-light="100"]').click();
  await page.locator('#bars button').nth(27).click();
  await expect(page.locator('#hval')).toHaveText('33.5%');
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
  await expect(page.locator('#hval')).toHaveText('73.1%');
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

test('one key flips the homepage example and the lab can replay the same smile', async ({ page }) => {
  await page.setViewportSize({width:320,height:650});
  const requests = [];
  page.on('request', r => requests.push(new URL(r.url()).pathname));
  await page.goto('/');
  const dial = page.locator('#dial');
  await expect(page.locator('#readout')).toHaveText('Happy 64%');
  await dial.press('ArrowLeft');
  await expect(page.locator('#readout')).toHaveText('Neutral 60%');
  await expect(page.locator('.play-lab[data-demo="emotion-detection-cnn"]')).toHaveAttribute('href', /#smile=30$/);
  await expect(page.locator('.play-lab[data-demo="daymark"]')).toHaveAttribute('href', 'https://elliottbarnes.ca/daymark/');
  await dial.press('End');
  await expect(page.locator('#challenge')).toContainText('stars');
  expect(requests.some(url => /weights\.bin|curve\.json/.test(url))).toBe(false);
  await page.goto('/emotion-detection-cnn/#smile=30');
  await expect(page.locator('#nval')).toHaveText('60.1%');
  await page.locator('#flip').click();
  await expect(page.locator('#hval')).toHaveText('33.5%');
  await page.locator('#flip').click();
  await expect(page.locator('#hval')).toHaveText('64.2%');
  for (const id of ['face','hval','smile','light','scan']) {
    await expect(page.locator('#'+id)).toBeInViewport();
  }
});

test('the Cape Spear dial updates the local sunset and bearing across seasons', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-21T12:00:00Z'));
  await page.goto('/');
  const range = page.locator('#dm-date');
  await expect(range).toBeVisible();
  await expect(page.locator('#dm-day')).toHaveAttribute('datetime', '2026-06-21');
  await expect(page.locator('#dm-time')).toHaveText('9:02 PM');
  await expect(page.locator('#dm-az')).toHaveText('307° NW');
  const sun = page.locator('#dm-sun');
  const summer = await sun.getAttribute('transform');
  await range.fill('353');
  await range.press('ArrowRight');
  await expect(page.locator('#dm-day')).toHaveAttribute('datetime', '2026-12-21');
  await expect(page.locator('#dm-time')).toHaveText('4:12 PM');
  await expect(page.locator('#dm-az')).toHaveText('235° SW');
  await expect(range).toHaveAttribute('aria-valuetext', /4:12 PM Newfoundland time/);
  await expect(sun).not.toHaveAttribute('transform', summer);
});

test('Studio ticket carries the edited bitmap in the fragment and decodes the same bytes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/');
  await page.locator('.press-controls button').filter({hasText:'Rocket'}).click();
  await page.locator('.pixel-grid button').first().press('Space');
  const ticket = page.locator('[data-boarding]');
  const studio = new URL(await page.locator('[data-studio]').getAttribute('href'),page.url());
  studio.hash = 'print-83070f1b3f7e1428';
  await expect(ticket).toHaveJSProperty('href', studio.href);
  await expect(page.locator('[data-studio]')).toHaveJSProperty('href', studio.href);
  const stamp = () => page.locator('#ticket-print').evaluate(el => el.toDataURL());
  const drawing = await stamp();
  const sent = [];
  page.on('request', request => sent.push(request.url().split('#')[0]));
  await ticket.click();
  await expect(page.locator('.admit canvas')).toBeVisible();
  expect(await stamp()).toBe(drawing);
  expect(sent.every(url => !url.includes('83070f1b3f7e1428'))).toBe(true);
  const key = page.locator('.admit button');
  await key.click();
  await expect(page.locator('#decode')).toHaveText('Row 1 · 10000011 = 0x83');
  await key.press('Enter');
  await expect(page.locator('#decode')).toHaveText('Row 2 · 00000111 = 0x07');
  await page.locator('[data-enter]').click();
  await expect(page.locator('#architecture-lab')).toBeVisible();
  await page.locator('.wordmark').click();
  await expect(page.locator('#dial')).toBeVisible();
  expect(errors).toEqual([]);
  await openStudio(page, '#print-xyz');
  await key.click();
  await expect(page.locator('#decode')).toHaveText('Row 1 · 10000001 = 0x81');
});
