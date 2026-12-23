import {test,expect} from '@playwright/test';
import {openStudio} from './helpers/studio.mjs';
import {controlledClock,runCallbacks} from './helpers/clock.mjs';

test('two keyboard players can clash and finish a duel without awarding a solo star', async ({page})=>{
  await openStudio(page,'#arcade');
  await page.locator('#game-pick-duel').click();
  await page.locator('#deck-versus').click();
  await expect(page.locator('#deck-guide')).toContainText('P2');
  await controlledClock(page);
  await page.keyboard.down('f');
  await page.keyboard.down('j');
  await runCallbacks(page,300);
  await expect(page.locator('#deck-hint')).toContainText('clash');
  await page.keyboard.up('f');
  await runCallbacks(page,18000);
  await page.keyboard.up('j');
  await expect(page.locator('#deck-result')).toHaveText('Player 2 wins');
  await page.locator('#deck-next').click();
  await expect(page.locator('#deck-status')).toContainText('Novice');
  await page.keyboard.press('Escape');
  await expect(page.locator('#deck-wins')).toContainText('0 / 3');
});

test('a solo knockout unlocks a higher rank that can be revisited or changed',async({page})=>{
  await openStudio(page,'#arcade');
  await page.locator('#game-pick-duel').click();
  await page.locator('#deck-start').waitFor();
  await controlledClock(page);
  await page.keyboard.down('Space');
  await runCallbacks(page,16200);
  await page.keyboard.up('Space');
  await expect(page.locator('#deck-next')).toHaveText('Rank up');
  await page.locator('#deck-next').click();
  await expect(page.locator('#deck-status')).toContainText('Ace');
  await page.locator('#arcade-back').click();
  await page.locator('#game-pick-duel').click();
  await expect(page.locator('#deck-status')).toContainText('Ace');
  await page.locator('#deck-rank').click();
  await expect(page.locator('#deck-status')).toContainText('Novice');
});
