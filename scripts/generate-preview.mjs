import { readFile, writeFile } from 'node:fs/promises';

const source = new URL('../emotion-detection-cnn/', import.meta.url);
const [scores] = JSON.parse(await readFile(new URL('curve.json', source), 'utf8'));
if (scores.length !== 41 || !scores.every(score => Number.isFinite(score) && score >= 0 && score <= 1)) {
  throw new Error('Expected 41 even-light probabilities');
}
const portrait = (await readFile(new URL('portrait.js', source), 'utf8')).trim()
  .replace('export function portrait(', 'function portrait(');
if (!portrait.includes('function portrait(') || /\b(?:import|export|fetch|eval)\b/.test(portrait)) {
  throw new Error('Unexpected portrait module');
}
const script = `// Even-light test card and precomputed CNN scores, generated from emotion-detection-cnn.
(() => {
'use strict';
const scores = ${JSON.stringify(scores)};

${portrait}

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
`;
if (Buffer.byteLength(script) >= 7000) throw new Error('Preview exceeds 7 KB');
await writeFile(new URL('../assets/first-look.js', import.meta.url), script);
