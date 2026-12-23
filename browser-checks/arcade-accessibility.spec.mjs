import { openStudio } from './helpers/studio.mjs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const games = ['duel','rush','burst'];

test('shelf art and cartridge logic load on demand, with readable controls and focus restoration', async ({ page }) => {
  const loaded = [];
  page.on('request', request => {
    const match = request.url().match(/\/(duel|rush|burst)\.[a-f0-9]+\.(webp|js)$/);
    if (match) loaded.push(match[1]+'.'+match[2]);
  });
  await openStudio(page);
  expect(loaded).toEqual([]);
  await page.locator('#arcade').click();
  const dialog = page.locator('#arcade-dialog');
  await expect(dialog.locator('.game-choice')).toHaveCount(3);
  await expect.poll(()=>loaded.slice().sort()).toEqual(games.map(k=>k+'.webp').sort());
  const check = async () => {
    const report = await new AxeBuilder({page}).include('#arcade-dialog').analyze();
    expect(report.violations).toEqual([]);
  };
  await check();
  for (const [i,id] of games.entries()) {
    const button = page.locator('#game-pick-'+id);
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#deck-start')).toBeFocused();
    expect(loaded.filter(name=>name.endsWith('.js'))).toEqual(games.slice(0,i+1).map(k=>k+'.js'));
    await check();
    await page.keyboard.press('Enter');
    await expect(page.locator('#deck-pause')).toBeVisible();
    await check();
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await page.keyboard.press('ArrowRight');
  }
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('#arcade')).toBeFocused();
});

for (const [width,height] of [[320,568],[390,730],[375,667],[653,320],[1024,768],[1280,720],[1280,800]]) {
  test('arcade fits '+width+' × '+height+' with accessible touch targets', async ({browser,baseURL},testInfo)=>{
    const context = await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
    try {
      const page = await context.newPage();
      await page.goto(baseURL);
      await page.locator('.ticket-arcade').tap();
      await page.locator('#arcade-picker').waitFor();
      const fits = async () => {
        const size = await page.locator('#arcade-dialog').evaluate(d=>({
          overflowX:d.scrollWidth-d.clientWidth, overflowY:d.scrollHeight-d.clientHeight,
          controls:[...d.querySelectorAll('button')].filter(b=>b.offsetWidth && (b.offsetWidth<44 || b.offsetHeight<44)).map(b=>b.textContent)
        }));
        expect(size).toEqual({overflowX:0,overflowY:0,controls:[]});
      };
      await fits();
      await testInfo.attach('shelf',{body:await page.screenshot(),contentType:'image/png'});
      for (const id of games) {
        await page.locator('#game-pick-'+id).tap();
        await page.locator('#deck-start').waitFor();
        await fits();
        const strike = page.locator('[data-key=a]');
        const before = await strike.boundingBox();
        await strike.tap();
        await page.locator('#deck-pause').waitFor();
        const after = await strike.boundingBox();
        expect(Math.abs(before.y - after.y)).toBeLessThan(1);
        await fits();
        await page.locator('[data-key=a]').tap();
        await page.locator('#deck-pause').tap();
        await expect(page.locator('#deck-retry')).toHaveText('Resume');
        await fits();
        await page.locator('#arcade-back').tap();
      }
    } finally { await context.close(); }
  });
}
