import { test, expect } from '@playwright/test';
import { openStudio } from './helpers/studio.mjs';
import { controlledClock, runCallbacks } from './helpers/clock.mjs';

async function select(page,id) {
  await page.locator('#game-pick-'+id).click();
  await expect(page.locator('#deck-start')).toBeFocused();
}

test('the first strike starts a duel, blur suspends it, and restart clears inputs', async ({page})=>{
  await openStudio(page,'#arcade');
  await select(page,'duel');
  await controlledClock(page);
  await page.keyboard.down('Space');
  await runCallbacks(page,640);
  await expect(page.locator('#deck-pause')).toBeVisible();
  const points = page.locator('#deck-points');
  const score = await points.textContent();
  expect(Number(score)).toBeGreaterThan(0);
  await page.keyboard.down('ArrowLeft');
  await expect(page.locator('#deck-pad .held')).toHaveCount(2);
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await expect(page.locator('#deck-result')).toHaveText('Paused');
  await runCallbacks(page,700);
  await expect(points).toHaveText(score);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('Space');
  await page.keyboard.press('p');
  await expect(page.locator('#deck-pad .held')).toHaveCount(0);
  await expect(points).toHaveText(score);
  await page.keyboard.press('p');
  await expect(page.locator('#deck-next')).toHaveText('Restart');
  await page.locator('#deck-next').click();
  await expect(points).toHaveText('00000');
  await expect(page.locator('#deck-pause')).toBeVisible();
  await page.keyboard.press('Escape');
  await select(page,'rush');
  await page.keyboard.press('Enter');
  await runCallbacks(page,1640);
  await expect(page.locator('#deck-status')).toContainText('1/7 orbs');
});

test('a lost rally can be replayed immediately and keeps the record with storage denied', async ({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('unavailable');}}));
  await openStudio(page,'#arcade');
  await select(page,'burst');
  await controlledClock(page);
  await page.locator('#deck-start').click();
  await runCallbacks(page,7600);
  await expect(page.locator('#deck-status')).toHaveText('Sora 0 · 3 Onyx');
  await expect(page.locator('#deck-retry')).toHaveText('Rematch');
  const score = Number(await page.locator('#deck-points').textContent());
  expect(score).toBeGreaterThan(0);
  await page.locator('#deck-retry').click();
  await expect(page.locator('#deck-pause')).toBeVisible();
  await expect(page.locator('#deck-status')).toHaveText('Sora 0 · 0 Onyx');
  await expect(page.locator('#deck-record')).toHaveText('Best · '+score);
  await expect(page.locator('#deck-points')).toHaveText('00000');
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-pick-burst')).not.toHaveClass(/won/);
});

test('a standard gamepad navigates, activates, steers, pauses and disconnects safely', async ({page})=>{
  await page.addInitScript(()=>{
    window.pad = {mapping:'standard',buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});
  });
  await openStudio(page,'#arcade');
  await expect(page.locator('#game-pick-duel')).toBeFocused();
  const tap = async index=>{
    await page.evaluate(async i=>{
      const advance = () => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      window.pad.buttons[i].pressed=true; await advance();
      window.pad.buttons[i].pressed=false; await advance();
    },index);
  };
  await tap(13);
  await expect(page.locator('#game-pick-rush')).toBeFocused();
  await tap(0);
  await expect(page.locator('#deck-start')).toBeVisible();
  await tap(0);
  await expect(page.locator('#deck-pause')).toBeVisible();
  await page.evaluate(()=>window.pad.axes[0]=-.7);
  await expect(page.locator('[data-key=left]')).toHaveClass(/held/);
  await tap(9);
  await expect(page.locator('#deck-retry')).toHaveText('Resume');
  await tap(9);
  await expect(page.locator('#deck-pause')).toBeVisible();
  await expect(page.locator('[data-key=left]')).toHaveClass(/held/);
  await page.evaluate(()=>window.pad=null);
  await expect(page.locator('#deck-retry')).toBeVisible();
  await expect(page.locator('#deck-pad .held')).toHaveCount(0);
});

test('a touch starts movement and can switch direction while another finger holds Strike', async ({browser,browserName,baseURL})=>{
  test.skip(browserName!=='chromium','Multi-contact touch protocol is Chromium only.');
  const context = await browser.newContext({hasTouch:true,viewport:{width:390,height:730},reducedMotion:'reduce'});
  try {
    const page = await context.newPage();
    await openStudio(page,'#arcade',baseURL);
    await select(page,'duel');
    await controlledClock(page);
    const client = await context.newCDPSession(page);
    const point = async (key,id)=>{
      const box = await page.locator('[data-key='+key+']').boundingBox();
      return {id,x:box.x+box.width/2,y:box.y+box.height/2};
    };
    const right = await point('right',1);
    const touch = (type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',[right]);
    await runCallbacks(page,100);
    await expect(page.locator('#deck-pause')).toBeVisible();
    const strike = await point('a',2);
    await touch('touchStart',[right,strike]);
    await runCallbacks(page,585);
    await expect(page.locator('#deck-pad .held')).toHaveCount(2);
    await expect(page.locator('#deck-points')).not.toHaveText('00000');
    const left = await point('left',1);
    await touch('touchMove',[left,strike]);
    await expect(page.locator('[data-key=left]')).toHaveClass(/held/);
    await expect(page.locator('[data-key=right]')).not.toHaveClass(/held/);
    await expect(page.locator('[data-key=a]')).toHaveClass(/held/);
    await touch('touchCancel',[]);
    await expect(page.locator('#deck-pad .held')).toHaveCount(0);
  } finally { await context.close(); }
});

test('the Pixel Press rocket appears on the left Burst Rally banner and survives leaving', async ({page})=>{
  await page.goto('/');
  await page.locator('.press-controls button').filter({hasText:'Rocket'}).click();
  const source = await page.locator('#ticket-print').evaluate(el=>el.toDataURL());
  await page.locator('.ticket-arcade').click();
  await select(page,'burst');
  const bytes = await page.locator('#arcade-console canvas').evaluate(c=>{
    const g = c.getContext('2d');
    const rows = [];
    for (let y=0;y<8;y++) {
      let b = 0;
      for (let x=0;x<8;x++) {
        const [r,green] = g.getImageData(3+x*2,68+y*2,1,1).data;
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

test('a rally win earns a star, rematch starts fresh, and reloading preserves the best', async ({page})=>{
  const audio = [];
  page.on('request',r=>{ if (r.url().endsWith('.mp3')) audio.push(r.url()); });
  await openStudio(page);
  await page.locator('#arcade').click();
  await select(page,'burst');
  await controlledClock(page);
  await page.keyboard.press('Enter');
  // Six smashes beat Onyx and all three warp saves. Record each change
  // against the same game clock so rounding never accumulates across turns.
  let elapsed=0;
  async function until(frame) {
    const ms = Math.round(frame*1000/60);
    await runCallbacks(page,ms-elapsed);
    elapsed=ms;
  }
  await until(50);
  await page.keyboard.press('Space');
  for (const [start,stop,dir,smash] of [
    [166,182,'Right',207],[270,299,'Left',307],[421,445,'Right',459],
    [518,556,'Left',553],[607,631,'Right',644],
  ]) {
    await until(start);
    await page.keyboard.down('Arrow'+dir);
    if (smash<stop) { await until(smash); await page.keyboard.press('Space'); }
    await until(stop);
    await page.keyboard.up('Arrow'+dir);
    if (smash>=stop) { await until(smash); await page.keyboard.press('Space'); }
  }
  await until(710);
  await expect(page.locator('#deck-result')).toHaveText('You win!');
  await expect(page.locator('#deck-status')).toHaveText('Sora 3 · 0 Onyx');
  const score = Number(await page.locator('#deck-points').textContent());
  expect(score).toBeGreaterThan(0);
  await page.locator('#deck-retry').click();
  await expect(page.locator('#deck-pause')).toBeVisible();
  await expect(page.locator('#deck-points')).toHaveText('00000');
  await expect(page.locator('#deck-status')).toHaveText('Sora 0 · 0 Onyx');
  expect(audio).toEqual([]);
  await page.reload();
  await page.locator('#arcade').click();
  await expect(page.locator('#deck-wins')).toContainText('1 / 3');
  await expect(page.locator('#game-pick-burst')).toHaveClass(/won/);
  await expect(page.locator('#game-pick-burst')).toContainText('Best '+score);
});
