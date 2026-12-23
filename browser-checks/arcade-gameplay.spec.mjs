import { test, expect } from '@playwright/test';
import { openStudio } from './helpers/studio.mjs';
import { controlledClock, runCallbacks } from './helpers/clock.mjs';

async function select(page, id) {
  await page.locator('#game-pick-'+id).click();
  await page.locator('#deck-start').waitFor();
  await page.keyboard.press('Enter');
  await expect(page.locator('#deck-pad')).toBeVisible();
}

test('boost, blur, restart, return and sonar all use the same controller', async ({page}) => {
  await openStudio(page,'#arcade');
  await page.locator('#arcade-picker').waitFor();
  await controlledClock(page);
  await select(page,'wake');
  await page.keyboard.press('Space');
  await runCallbacks(page,250);
  const hud = page.locator('#deck-status');
  await expect(hud).toContainText('Boost ×0');
  await page.keyboard.down('ArrowLeft');
  await expect(page.locator('[data-key=left]')).toHaveClass(/held/);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await expect(page.locator('#deck-result')).toHaveText('Paused');
  const points = await page.locator('#deck-points').textContent();
  await runCallbacks(page,500);
  await expect(page.locator('#deck-points')).toHaveText(points);
  await page.keyboard.up('ArrowLeft');
  await page.locator('#deck-restart').click();
  await expect(hud).toContainText('2400m');
  await expect(page.locator('[data-key=left]')).not.toHaveClass(/held/);
  await page.keyboard.press('Escape');
  await select(page,'sonar');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.press('Space');
  await runCallbacks(page,1550);
  await page.keyboard.up('ArrowRight');
  await expect(hud).toContainText('Logs 1/4');
  await page.keyboard.press('p');
  await expect(page.locator('#deck-start')).toHaveText('Resume');
  await page.keyboard.press('p');
  await expect(page.locator('#deck-pad')).toBeVisible();
});

test('Aurora X ends, retries and keeps a personal best with no storage access', async ({page}) => {
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{ get(){throw new Error('unavailable');} }));
  await openStudio(page,'#arcade');
  await page.locator('#arcade-picker').waitFor();
  await controlledClock(page);
  await select(page,'orbit');
  await runCallbacks(page,8200);
  await expect(page.locator('#deck-result')).toHaveText('Game over');
  const score = Number(await page.locator('#deck-points').textContent());
  expect(score).toBeGreaterThan(0);
  await page.locator('#deck-start').click();
  await expect(page.locator('#deck-status')).toContainText('Hull 4/4');
  await expect(page.locator('#deck-record')).toContainText(String(score));
  await expect(page.locator('#deck-points')).toHaveText('00000');
});

test('standard gamepad navigates, steers, boosts, pauses, and disconnects safely', async ({page}) => {
  await page.addInitScript(()=>{
    window.pad = {mapping:'standard',buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});
  });
  await openStudio(page,'#arcade');
  await page.locator('#arcade-picker').waitFor();
  const tap = async index => {
    await page.evaluate(async i=>{
      const advance = () => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      window.pad.buttons[i].pressed=true; await advance();
      window.pad.buttons[i].pressed=false; await advance();
    },index);
  };
  await tap(15);
  await expect(page.locator('#game-pick-puffin')).toBeFocused();
  await tap(14); await tap(0);
  await expect(page.locator('#deck-start')).toBeVisible();
  await tap(9);
  await expect(page.locator('#deck-pad')).toBeVisible();
  await page.evaluate(()=>window.pad.axes[0]=-.7);
  await expect(page.locator('[data-key=left]')).toHaveClass(/held/);
  await tap(0);
  await expect(page.locator('#deck-status')).toContainText('Boost ×0');
  await tap(9);
  await expect(page.locator('#deck-start')).toHaveText('Resume');
  await tap(9);
  await expect(page.locator('#deck-pad')).toBeVisible();
  await expect(page.locator('[data-key=left]')).toHaveClass(/held/);
  await page.evaluate(()=>window.pad=null);
  await expect(page.locator('#deck-start')).toBeVisible();
});

test('two simulated touch contacts jump for the first fish and a cancel clears both', async ({browser,browserName,baseURL})=>{
  test.skip(browserName!=='chromium','Multi-contact touch protocol is Chromium only.');
  const context = await browser.newContext({hasTouch:true,viewport:{width:390,height:730},reducedMotion:'reduce'});
  try {
    const page = await context.newPage();
    await openStudio(page,'#arcade',baseURL);
    await page.locator('#arcade-picker').waitFor();
    await controlledClock(page);
    await select(page,'puffin');
    const client = await context.newCDPSession(page);
    const point = async (key,id)=>{
      const box = await page.locator('[data-key='+key+']').boundingBox();
      return {id,x:box.x+box.width/2,y:box.y+box.height/2};
    };
    const right = await point('right',1), jump = await point('a',2);
    const touch = (type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',[right]);
    await runCallbacks(page,617);
    await touch('touchStart',[right,jump]);
    await runCallbacks(page,585);
    await expect(page.locator('#deck-pad .held')).toHaveCount(2);
    await expect(page.locator('#deck-points')).not.toHaveText('00000');
    await touch('touchCancel',[]);
    await expect(page.locator('#deck-pad .held')).toHaveCount(0);
  } finally { await context.close(); }
});

test('a Pixel Press drawing becomes the starting flag and survives returning to Studio', async ({page})=>{
  await page.goto('/');
  await page.locator('.press-controls button').filter({hasText:'Rocket'}).click();
  const source = await page.locator('#ticket-print').evaluate(el=>el.toDataURL());
  await page.locator('.ticket-arcade').click();
  await page.locator('#game-pick-puffin').click();
  const flag = page.locator('#arcade-console canvas');
  await flag.waitFor();
  // Decode the flag drawn on the first island by sampling its printed pixels.
  const bytes = await flag.evaluate(c=>{
    const g = c.getContext('2d');
    const rows = [];
    for (let y=0;y<8;y++) {
      let b = 0;
      for (let x=0;x<8;x++) {
        const [r,green] = g.getImageData(22+x*2,114+y*2,1,1).data;
        if (green>190 && r>220) b |= 128>>x;
      }
      rows.push(b);
    }
    return rows;
  });
  expect(bytes).toEqual([3,7,15,27,63,126,20,40]);
  await page.locator('#arcade-close').click();
  expect(await page.locator('#ticket-print').evaluate(el=>el.toDataURL())).toBe(source);
});
