// Even-light test card and precomputed CNN scores, generated from emotion-detection-cnn.
(() => {
'use strict';
const scores = [0.002149,0.002173,0.002049,0.002049,0.002053,0.001946,0.002146,0.002579,0.003292,0.004129,0.005921,0.005581,0.006648,0.009623,0.014255,0.017451,0.017143,0.017957,0.019821,0.019052,0.016571,0.022484,0.02882,0.034082,0.05531,0.108229,0.255285,0.643432,0.850763,0.924806,0.960384,0.977422,0.97531,0.966018,0.953914,0.945668,0.948869,0.938207,0.929719,0.927344,0.916879];

// A procedural test card. Coordinates are measured in input pixels.
// No example photos, personal data or random seed are involved.
function portrait(smile = 0, light = 0) {
  const pixels = new Float32Array(48 * 48)
  const s = smile / 100
  for (let i = 0; i < pixels.length; i++) {
    const x = i % 48 - 23.5, y = Math.floor(i / 48) - 23
    const a = Math.abs(x), d = a - 8
    const spot = (dx, dy, rx, ry) => Math.exp(-((dx / rx) ** 2 + (dy / ry) ** 2))
    const r = Math.hypot(x / (19.8 - Math.max(0, y - 4) * .26), (y + 1) / 23.5)
    let c = 38 + 25 * Math.cos((x - y) / 8)
    if (y > 15 && a < 9 + .25 * (y - 15)) c = 55 + (y - 15) * 7
    if (r < 1) {
      c = 187 - 98 * r ** 4 + 25 * spot(x + 3, y + 11, 11, 6)
      // Fringe, brows, orbits and catchlights.
      if (y < -17 - x * .13 + .018 * x * x + Math.sin(x / 3)) c = 43 + 14 * Math.cos(x + y / 3)
      c -= 92 * spot(d, y + 8.5 - .092 * d * d, 5.1, 1.1)
      c -= 83 * spot(d, y + 4, 6, 3.5)
      const eyelid = y + 3.8 - .048 * d * d
      c += 94 * spot(d, eyelid, 4, 1.6 - .4 * s)
      c -= 152 * spot(d, eyelid, 1.75, 1.75) + 50 * spot(d, eyelid + 1.5, 4.5, .6)
      c += 100 * spot(d + .65, eyelid + .55, .65, .55)
      // Nose, cheekbones and mouth.
      c -= 49 * spot(a - 2.3, y - 1, 1.4, 5) + 100 * spot(a - 2, y - 5.5, 1.2, .92)
      c += 49 * spot(x, y - 3.6, 1.7, 2) + (25 + 18 * s) * spot(d - 2, y - 3 + s, 4.2, 3.5)
      const u = a / (8 + s * 2)
      const lip = y - 11.8 + s * 4 * u ** 2
      const width = Math.max(0, 1 - u ** 2)
      if (u < 1.2) {
        c -= 63 * spot(u, lip, 1.15, 1 + 2.65 * width * Math.max(0, s))
        c -= 85 * spot(u, lip - Math.max(0, s) * width, 1, .77 + Math.max(s, 0) * width)
        if (s > 0 && u < 1) c += 125 * spot(u, lip + s * 1.2 * width, 1, 1.65 * width * s + .04)
      }
      c -= 35 * spot(a - 8 - 2 * s, y - 12 + 4 * s, 1.2, 1.2)
      c += light * .9 * x / 18
    }
    pixels[i] = Math.max(0, Math.min(255, Math.round(c)))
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
  const colors = [
    [3, 28, 32], [7, 74, 77], [13, 142, 132],
    [66, 203, 173], [158, 239, 193], [255, 241, 174]
  ];
  const dither = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let flipped = false;

  function paint(smile) {
    const pixels = portrait(smile, 0);
    for (let i = 0; i < pixels.length; i++) {
      const x = i % 48, y = Math.floor(i / 48);
      const v = pixels[i] + dither[(x & 3) + 4 * (y & 3)] - 7.5;
      const color = colors[v < 46 ? 0 : v < 84 ? 1 : v < 127 ? 2 : v < 163 ? 3 : v < 195 ? 4 : 5];
      frame.data.set(color, i * 4);
      frame.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(frame, 0, 0);
    // Decorative glints sit outside the model input.
    if (smile === 100) {
      ctx.fillStyle = '#fff1ae';
      for (const [x, y, r] of [[5, 8, 2], [42, 6, 1], [44, 33, 2], [7, 38, 1]]) {
        ctx.fillRect(x - r, y, 2 * r + 1, 1);
        ctx.fillRect(x, y - r, 1, 2 * r + 1);
      }
    }
  }

  function update() {
    const index = Math.round((Number(dial.value) + 100) / 5);
    if (index < 0 || index >= scores.length || !Number.isInteger(index)) return;
    const smile = index * 5 - 100;
    const score = scores[index], happy = score >= 0.5;
    const label = (happy ? 'Happy ' : 'Neutral ') + Math.round(100 * (happy ? score : 1 - score)) + '%';
    const hint = smile === 100 ? 'You found the stars!' :
      !happy ? 'You flipped it! Try 35.' :
      flipped ? 'Back to happy. Try 100.' : 'Go lower. Can you flip it?';
    if (!happy) flipped = true;
    if (ctx) paint(smile);
    const link = document.querySelector('.play-lab');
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
