// Even-light test card and precomputed CNN scores, generated from emotion-detection-cnn.
(() => {
'use strict';
const scores = [0.090419,0.113413,0.112633,0.117578,0.124423,0.133233,0.158617,0.162217,0.138693,0.129889,0.128276,0.120976,0.120903,0.139789,0.19561,0.229243,0.288345,0.34448,0.355129,0.334491,0.347633,0.330502,0.345763,0.354921,0.351565,0.369317,0.398653,0.642425,0.730584,0.772458,0.778305,0.789103,0.803382,0.82815,0.844392,0.861417,0.880188,0.894202,0.911349,0.925654,0.868646];

// A harbour seal drawn on the model's 48 × 48 grid. No photo or random seed.
function portrait(smile = 0, light = 0) {
  const pixels = new Float32Array(48 * 48)
  const s = smile / 100
  for (let i = 0; i < pixels.length; i++) {
    const x = i % 48 - 23.5, y = Math.floor(i / 48) - 24
    const a = Math.abs(x), eye = a - 8.5
    const head = (a / 19.8) ** 2 + ((y - 1.4) / 19) ** 2
    let c = 28
    if (head < 1 || (y >= 4 && a < 20 && y < 19)) {
      c = 187
      if (head > .82 && (y < 2 || a > 18)) c = 146
      if (y < -5 && head > .69 && head < .88 && a > 6 && a < 15) c = 216
      if (y < -10 && y >= -13 && a > 6 && a <= 10) c = 216
      // Cheeks and catchlights.
      if (((a - 11.5) / 4) ** 2 + ((y - 3) / 2) ** 2 <= 1) c = 128
      if ((eye / 2.35) ** 2 + ((y + 2.5) / 3.2) ** 2 <= 1) {
        const glint = x < 0 ? eye : -eye
        c = glint >= 0 && glint < 2 && y >= -5 && y <= -4 ? 255 : 18
      }
      // Muzzle, nose, smile and whiskers. Blend the lip between adjacent rows.
      if ((a / 8.7) ** 2 + ((y - 6) / 6.5) ** 2 <= 1) c = 232
      if (y >= 1 && y <= 3 && a < 3.5 - (y - 1) * .85) c = 37
      const u = a / (6 + s * 1.5)
      const curve = 7 + s * (1.8 - 6 * u * u)
      if (u <= 1) c -= Math.round((c - 30) * Math.min(1, Math.max(0, 1.65 - Math.abs(y - curve))))
      if (a >= 12 && a < 21 && (y === 7 || y === 10 + Math.floor((a - 12) / 4))) c = 75
    }
    if (y > 15 + Math.round(1.3 * Math.cos(x * .53))) c = y < 19 ? 100 : 65
    // A soft shadow sweeping across one side. The smile geometry stays fixed.
    const shade = 1 - Math.abs(light) * .0085 / (1 + Math.exp((Math.sign(light) * x - 4) / 2.8))
    pixels[i] = Math.round(c * shade)
  }
  return pixels
}

function mount() {
  const dial = document.getElementById('dial');
  const sample = document.getElementById('sample');
  const readout = document.getElementById('readout');
  const challenge = document.getElementById('challenge');
  if (!dial || !sample || !readout || !challenge) return;
  sample.width = sample.height = 48;
  const ctx = sample.getContext('2d', { alpha: false });
  const frame = ctx && ctx.createImageData(48, 48);
  // The lab shows the actual grayscale grid. Give the same pixels a small
  // harbour palette here, keeping the soft edge of the mouth intact.
  const inks = {
    18: [19, 29, 54], 28: [16, 39, 49], 37: [28, 36, 58],
    65: [33, 130, 150], 75: [48, 74, 99], 100: [77, 225, 210],
    128: [255, 143, 146], 146: [83, 196, 188], 187: [162, 242, 210],
    216: [230, 255, 209], 232: [255, 244, 211], 255: [255, 252, 232]
  };
  let flipped = false, smile, timer, visible = false;

  function paint(smile) {
    const pixels = portrait(smile, 0);
    for (let i = 0; i < pixels.length; i++) {
      const value = pixels[i];
      const ink = Math.max(0, Math.min(1, (value - 30) / 202));
      const color = inks[value] || [19 + 236*ink, 29 + 215*ink, 54 + 157*ink];
      frame.data.set(color, i * 4);
      frame.data[i * 4 + 3] = 255;
    }
    still();
  }

  function still() {
    ctx.putImageData(frame, 0, 0);
    // A few coloured ripples and glints only decorate the preview.
    ctx.fillStyle = '#89ffe7';
    ctx.fillRect(4, 44, 6, 1);
    ctx.fillRect(13, 46, 3, 1);
    ctx.fillRect(31, 44, 4, 1);
    ctx.fillRect(38, 45, 7, 1);
    ctx.fillStyle = '#659da5';
    ctx.fillRect(9, 9, 2, 2);
    ctx.fillRect(5, 15, 1, 1);
    ctx.fillRect(40, 12, 2, 2);
    if (smile === 100) {
      ctx.fillStyle = '#fff1ae';
      for (const [x, y, r] of [[5, 8, 2], [42, 6, 1], [44, 33, 2], [7, 38, 1]]) {
        ctx.fillRect(x - r, y, 2 * r + 1, 1);
        ctx.fillRect(x, y - r, 1, 2 * r + 1);
      }
    }
  }

  // Five splash cels. Each horizontal run is reflected at the other cheek.
  const spray = [
    [[1,41,7],[4,40,2],[6,42,4]],
    [[2,37,2],[3,38,2],[4,39,2],[5,40,4],[8,41,3],[1,43,4]],
    [[1,34,2],[2,35,1],[6,37,2],[4,39,1],[7,40,2],[9,42,5],[2,44,4]],
    [[1,36,1],[5,34,1],[7,38,2],[2,41,3],[11,43,6],[7,45,3]],
    [[3,39,1],[6,42,3],[14,44,6],[10,46,2]]
  ];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function halt() {
    clearTimeout(timer);
    if (timer) still();
    timer = 0;
  }
  function splash(i) {
    halt();
    if (!visible || motion.matches || document.hidden || i === spray.length) return;
    const r = [0,1,2,1,0][i];
    for (const side of [0,1]) {
      for (const [x,y,n] of spray[i]) {
        ctx.fillStyle = y < 42 ? '#edfff5' : '#70f4d9';
        ctx.fillRect(side ? 48-x-n : x,y,n,1);
      }
      ctx.fillStyle = '#ffcd59';
      const x = side ? 37 : 5, y = side ? 6 : 12;
      ctx.fillRect(x-r,y,2*r+1,1);
      ctx.fillRect(x,y-r,1,2*r+1);
    }
    timer = setTimeout(() => splash(i+1), 92);
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    if (!visible) halt();
  }).observe(sample);
  document.addEventListener('visibilitychange', halt);
  motion.addEventListener?.('change', halt);

  function update(event) {
    const index = Math.round((Number(dial.value) + 100) / 5);
    if (index < 0 || index >= scores.length || !Number.isInteger(index)) return;
    halt();
    smile = index * 5 - 100;
    const score = scores[index], happy = score >= 0.5;
    const label = (happy ? 'Happy ' : 'Neutral ') + Math.round(100 * (happy ? score : 1 - score)) + '%';
    const hint = smile === 100 ? 'You found the stars!' :
      !happy ? 'You flipped it! Try 35.' :
      flipped ? 'Back to happy. Try 100.' : 'Go lower. Can you flip it?';
    if (!happy) flipped = true;
    if (ctx) paint(smile);
    if (event && ctx) splash(0);
    const link = document.querySelector('[data-demo="emotion-detection-cnn"]');
    if (link) link.hash = 'smile=' + smile;
    readout.textContent = label;
    dial.setAttribute('aria-valuetext', smile + ', ' + label);
    if (challenge.textContent !== hint) challenge.textContent = hint;
  }

  dial.addEventListener('input', update);
  update();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
else mount();
})();
