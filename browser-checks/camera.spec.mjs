import { test, expect } from '@playwright/test';

// This runs before the app module. Never call through to a browser's real media
// devices, grant permissions, read a photo, or record a stream.
function mockCamera(mode) {
  const camera = window.testCamera = { calls: [], tracks: [], bright: false };
  function stream() {
    const canvas = document.createElement('canvas');
    if (!canvas.captureStream) {
      // Only the delayed grant test needs this on engines without canvas capture.
      const track = { readyState: 'live', stop() { this.readyState = 'ended'; } };
      camera.tracks.push(track);
      return { getTracks: () => [track] };
    }
    canvas.width = canvas.height = 192;
    const ctx = canvas.getContext('2d');
    const source = canvas.captureStream(12);
    camera.tracks.push(...source.getTracks());
    let tick = 0;
    const paint = () => {
      // The model's centre crop sees a black or white square. A moving border
      // outside the crop keeps video frames flowing even on a static test card.
      ctx.fillStyle = camera.bright ? 'white' : 'black';
      ctx.fillRect(0, 0, 192, 192);
      ctx.fillStyle = 'teal';
      ctx.fillRect(tick++ % 180, 0, 12, 8);
    };
    paint();
    const timer = setInterval(() => {
      if (!source.active) return clearInterval(timer);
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

async function openLab({ page, context, baseURL }, mode) {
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
  await expect(start).toBeEnabled();
  await expect(video).toHaveJSProperty('srcObject', null);
  expect(await page.evaluate(() => window.testCamera.calls)).toEqual([]);
  loaded = true;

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

async function requireCapture(page, browserName) {
  const capture = await page.evaluate(() => typeof HTMLCanvasElement.prototype.captureStream === 'function');
  test.skip(browserName === 'webkit' && !capture, 'This WebKit lacks canvas video capture.');
  expect(capture).toBe(true);
}

test('live preview is mirrored, scores local frames and releases the camera on Stop', async ({ page, context, baseURL, browserName }) => {
  await requireCapture(page, browserName);
  const { stop, video, assertOff } = await openLab({ page, context, baseURL }, 'live');
  await expect(page.locator('#state')).toContainText('Live', { timeout: 10000 });
  await expect(video).toBeVisible();
  expect(await video.evaluate(v => {
    const matrix = new DOMMatrix(getComputedStyle(v).transform);
    return v.muted && v.playsInline && !v.paused && v.srcObject.active &&
      v.srcObject.getAudioTracks().length === 0 && matrix.a < 0 && matrix.d > 0;
  })).toBe(true);

  // Black and white are independent checkpoint fixtures. Allow for minor
  // differences in video colour conversion between browser engines.
  const scores = () => page.evaluate(() =>
    ['hval', 'nval'].map(id => Math.round(parseFloat(document.getElementById(id).textContent))));
  await expect.poll(scores).toEqual([39, 61]);
  await page.evaluate(() => { window.testCamera.bright = true; });
  await expect.poll(scores, { timeout: 10000 }).toEqual([61, 39]);
  await stop.click();
  await assertOff(1);
});

test('Stop while permission is pending discards and closes a late grant', async ({ page, context, baseURL }) => {
  const { stop, assertOff } = await openLab({ page, context, baseURL }, 'pending');
  await stop.click();
  await assertOff(0);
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
