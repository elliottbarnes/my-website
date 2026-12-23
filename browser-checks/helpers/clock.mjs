// The installed clock keeps advancing until pauseAt is delivered. Use the
// page's own time origin and pause before the first gameplay input. Passing
// the runner's current wall time can ask a busy WebKit process to go backwards.
export async function controlledClock(page) {
  await page.clock.install();
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(new Date(now + 1000));
}

// Keep every scheduled callback, while avoiding long native nested-timer
// chains inside Playwright's runFor driver. Unlike fastForward, this never
// coalesces interval/animation callbacks or changes simulated elapsed time.
export async function runCallbacks(page, milliseconds) {
  for (let remaining = milliseconds; remaining > 0;) {
    const step = Math.min(96, remaining);
    await page.clock.runFor(step);
    remaining -= step;
  }
}
