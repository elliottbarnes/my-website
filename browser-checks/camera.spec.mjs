import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

// This runs before the app module. Never call through to a browser's real media
// devices, grant permissions or record a stream. The only input is a cartoon.
function mockCamera(mode) {
  const camera = window.testCamera = { calls: [], tracks: [], avatar: null };
  function stream() {
    const canvas = document.createElement('canvas');
    if (!canvas.captureStream) {
      // Only the delayed grant test needs this on engines without canvas capture.
      const track = { readyState: 'live', stop() { this.readyState = 'ended'; } };
      camera.tracks.push(track);
      return { getTracks: () => [track] };
    }
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    // A painted source avoids suspension of off-screen canvases by WebKit.
    canvas.setAttribute('aria-hidden','true');
    Object.assign(canvas.style,{position:'fixed',bottom:'0',left:'0',width:'4px',height:'4px',pointerEvents:'none'});
    document.body.append(canvas);
    const source = canvas.captureStream(12);
    camera.tracks.push(...source.getTracks());
    let tick = 0;
    const paint = () => {
      if (camera.avatar) ctx.putImageData(camera.avatar, 0, 0);
      else {
        ctx.fillStyle='black';
        ctx.fillRect(0,0,320,320);
      }
      ctx.fillStyle = 'teal';
      ctx.fillRect((tick++*5) % 300, 0, 18, 8);
      source.getVideoTracks()[0]?.requestFrame?.();
    };
    paint();
    const timer = setInterval(() => {
      if (!source.active) { canvas.remove(); return clearInterval(timer); }
      paint();
    }, 80);
    return source;
  }
  Object.defineProperty(navigator, 'mediaDevices', {
    value: {
      async getUserMedia(constraints) {
        camera.calls.push(constraints);
        if (mode === 'denied') throw new DOMException('Mock rejection', 'NotAllowedError');
        if (mode === 'pending') {
          return new Promise(resolve => { camera.grant = () => resolve(stream()); });
        }
        return stream();
      }
    }
  });
}

async function loadLab({ page, context, baseURL }, mode) {
  const unexpected = [];
  const errors = [];
  const origin = new URL(baseURL).origin;
  let loaded = false;
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (!loaded && url.origin === origin && request.method() === 'GET') return route.continue();
    unexpected.push(request.resourceType());
    return route.abort();
  });
  await context.routeWebSocket('**/*', socket => {
    unexpected.push('websocket');
    return socket.close();
  });
  await page.addInitScript(mockCamera, mode);
  await page.goto('/emotion-detection-cnn/');
  const start = page.locator('#camera-start');
  const stop = page.locator('#camera-stop');
  const video = page.locator('video#selfie');
  const status = page.locator('#camera-status');
  await expect(page.locator('#hval')).toHaveText('73.1%');
  await expect(page.locator('#bars button')).toHaveCount(41);
  await expect(status).toHaveAttribute('role', 'status');
  await expect(start).toBeEnabled({ timeout: 15000 });
  await expect(video).toHaveJSProperty('srcObject', null);
  expect(await page.evaluate(() => window.testCamera.calls)).toEqual([]);
  loaded = true;
  return { start, stop, video, status, unexpected, errors };
}

async function openLab({ page, context, baseURL }, mode) {
  const { start, stop, video, status, unexpected, errors } = await loadLab({ page, context, baseURL }, mode);
  await start.click();
  await expect.poll(() => page.evaluate(() => window.testCamera.calls.length)).toBe(1);
  const [call] = await page.evaluate(() => window.testCamera.calls);
  expect(call.audio).toBe(false);
  const facing = call.video.facingMode;
  expect(facing.ideal ?? facing.exact ?? facing).toBe('user');

  async function assertOff(expectedTracks) {
    await expect.poll(() => page.evaluate(() => window.testCamera.tracks.map(t => t.readyState)))
      .toEqual(Array(expectedTracks).fill('ended'));
    await expect(video).toHaveJSProperty('srcObject', null);
    await expect(video).toBeHidden();
    await expect(start).toBeEnabled();
    await expect(page.locator('#state')).not.toContainText('Live');
    await expect(page.locator('#hval')).toHaveText('73.1%');
    await expect(page.locator('#nval')).toHaveText('26.9%');
    expect(await page.evaluate(() => window.testCamera.calls.length)).toBe(1);
    expect(unexpected, 'No requests during camera use').toEqual([]);
    expect(errors).toEqual([]);
  }
  return { stop, video, status, assertOff };
}

test.describe('device speed check', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

  for (const cancel of [false, true]) {
    test(cancel ? 'pagehide cancels an in-flight prediction' : 'runs the full worker offline without camera access',
      async ({ page, context, baseURL }) => {
        // Observe the real worker. Count complete replies without keeping pixels or scores.
        await page.addInitScript(stopEarly => {
          const counts = window.speedCounts = { sent: 0, hits: 0 };
          const send = Worker.prototype.postMessage;
          Worker.prototype.postMessage = function (data, ...args) {
            if (!data?.live) return send.call(this, data, ...args);
            if (++counts.sent === 1) this.addEventListener('message', ({ data: reply }) => {
              const result = reply.live;
              if (result?.status === 'ok' && result.scores?.length === 7 && result.tuned?.length === 7) counts.hits++;
            });
            send.call(this, data, ...args);
            // Cancel after transfer, before the reply, even on a very fast runner.
            if (stopEarly && counts.sent === 1) window.dispatchEvent(new Event('pagehide'));
          };
        }, cancel);
        const { video, errors, unexpected } = await loadLab({ page, context, baseURL }, 'denied');
        await context.setOffline(true);
        await page.locator('.notes summary').tap();
        const button = page.getByRole('button', { name: 'Test this device' });
        const status = page.locator('#device-result');
        await expect(button).toBeEnabled();
        expect(await page.evaluate(() => window.speedCounts.sent)).toBe(0);
        await button.tap();
        if (cancel) {
          await expect.poll(() => page.evaluate(() => window.speedCounts.hits)).toBe(1);
          await expect(status).toContainText(/stopped/i);
        } else {
          await expect(status).toContainText('20/20 full predictions', { timeout: 15000 });
          const result = await status.innerText();
          const [, median, p95] = result.match(/Median ([\d.]+) ms · p95 ([\d.]+) ms/) || [];
          expect(Number(median)).toBeGreaterThanOrEqual(0);
          expect(Number(p95)).toBeGreaterThanOrEqual(Number(median));
          expect(result).toContain('125 ms');
        }
        await expect(button).toBeEnabled();
        const total = cancel ? 1 : 23; // Three warm-ups, then twenty timed predictions.
        expect(await page.evaluate(() => window.speedCounts)).toEqual({ sent: total, hits: total });
        expect(await page.evaluate(() => window.testCamera.calls)).toEqual([]);
        await expect(video).toHaveJSProperty('srcObject', null);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        expect(unexpected).toEqual([]);
        expect(errors).toEqual([]);
      });
  }
});

async function requireCapture(page, browserName) {
  const capture = await page.evaluate(() => typeof HTMLCanvasElement.prototype.captureStream === 'function');
  test.skip(browserName === 'webkit' && !capture, 'This WebKit lacks canvas video capture.');
  expect(capture).toBe(true);
}

// Pass the licensed synthetic image directly to the camera simulator. The
// preview flips it once. Pre-flipping retains the image's original orientation.
async function showAvatar(page, preFlip) {
  const png = readFileSync(new URL('./fixtures/virtual-joy.png', import.meta.url));
  await page.evaluate(async ({ base64, preFlip }) => {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (preFlip) ctx.setTransform(-1, 0, 0, 1, 320, 0);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    window.testCamera.avatar = ctx.getImageData(0, 0, 320, 320);
  }, { base64: png.toString('base64'), preFlip });
}

test('live preview is mirrored, scores local frames and releases the camera on Stop', async ({ page, context, baseURL, browserName }) => {
  test.setTimeout(60000);
  await requireCapture(page, browserName);
  const { stop, video, assertOff } = await openLab({ page, context, baseURL }, 'live');
  await expect(page.locator('#state')).toContainText('Live', { timeout: 10000 });
  await expect(video).toBeVisible();
  expect(await video.evaluate(v => {
    const matrix = new DOMMatrix(getComputedStyle(v).transform);
    return v.muted && v.playsInline && !v.paused && v.srcObject.active &&
      v.srcObject.getAudioTracks().length === 0 && matrix.a < 0 && matrix.d > 0;
  })).toBe(true);

  const message = page.locator('#studio-message');
  const meters = page.locator('#channels meter');
  const values = () => meters.evaluateAll(items => items.map(meter => meter.value));
  const blank = async () => {
    await expect(message).toContainText(/no face/i, { timeout: 10000 });
    await expect.poll(values).toEqual(Array(7).fill(0));
  };
  await blank();

  await showAvatar(page, true);
  await expect(message).toContainText(/\b(Happy|Neutral|Angry|Disgust|Fearful|Sad|Surprised)\b/i, { timeout: 10000 });
  await expect(meters).toHaveCount(7);
  await expect.poll(async () => (await values()).reduce((sum, v) => sum + v, 0)).toBeCloseTo(1, 2);

  await expect(page.locator('#tally')).toContainText('1 / 7', {timeout:10000})
  const happy = await page.getByLabel('Happy score').evaluate(meter => meter.value);
  expect(happy).toBeGreaterThanOrEqual(.45);
  const compare = page.locator('#compare-head')
  await compare.click()
  await expect(compare).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#channels strong').first()).toContainText('→')
  await expect.poll(async () => (await values()).reduce((sum, v) => sum + v, 0)).toBeCloseTo(1, 2)
  await page.evaluate(() => {
    window.testCamera.avatar = null;
  });
  await blank();
  await stop.click();
  await assertOff(1);
});

test('a sustained low-confidence Happy prediction does not earn a point', async ({ page, context, baseURL, browserName }) => {
  await requireCapture(page, browserName);
  const { stop, assertOff } = await openLab({ page, context, baseURL }, 'live');
  await expect(page.locator('#studio-message')).toContainText(/no face/i, { timeout: 10000 });
  await showAvatar(page, false);
  await expect(page.locator('#studio-message')).toHaveText('Happy', { timeout: 10000 });
  // Observe actual meter updates beyond the 550 ms hold. A frozen preview cannot pass.
  const peak = await page.getByLabel('Happy score').evaluate(meter => new Promise(resolve => {
    const begin = performance.now();
    let max = meter.value;
    const observer = new MutationObserver(() => {
      max = Math.max(max, meter.value);
      if (performance.now() - begin > 700) {
        observer.disconnect();
        resolve(max);
      }
    });
    observer.observe(meter, { attributes: true, attributeFilter: ['value'] });
  }), undefined, { timeout: 5000 });
  expect(peak).toBeGreaterThan(0);
  expect(peak).toBeLessThan(.45);
  await expect(page.locator('#studio-message')).toHaveText('Happy');
  await expect(page.locator('#tally')).toContainText('0 / 7');
  await stop.click();
  await assertOff(1);
});

test('Stop while permission is pending discards and closes a late grant', async ({ page, context, baseURL }) => {
  const { stop, assertOff } = await openLab({ page, context, baseURL }, 'pending');
  await expect(page.locator('#device-test')).toBeDisabled();
  await stop.click();
  await assertOff(0);
  await expect(page.locator('#device-test')).toBeEnabled();
  await page.evaluate(() => { window.testCamera.grant(); });
  await assertOff(1);
});

test('denial explains how to continue and leaves the lab usable', async ({ page, context, baseURL }) => {
  const { status, assertOff } = await openLab({ page, context, baseURL }, 'denied');
  await expect(status).toBeVisible();
  await expect(status).toHaveText(/blocked|denied|permission/i);
  await assertOff(0);
  await page.locator('#flip').click();
  await expect(page.locator('#hval')).toHaveText('33.5%');
});

test('leaving the page stops active video without another permission request', async ({ page, context, baseURL, browserName }) => {
  await requireCapture(page, browserName);
  const { status, assertOff } = await openLab({ page, context, baseURL }, 'live');
  await expect(page.locator('#state')).toContainText('Live', { timeout: 10000 });
  await page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });
  await expect(status).toContainText(/stopped|off/i);
  await assertOff(1);
});
