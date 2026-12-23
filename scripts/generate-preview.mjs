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
  let flipped = false;

  function paint(smile) {
    const pixels = portrait(smile, 0);
    for (let i = 0; i < pixels.length; i++) {
      const value = pixels[i];
      const ink = Math.max(0, Math.min(1, (value - 30) / 202));
      const color = inks[value] || [19 + 236*ink, 29 + 215*ink, 54 + 157*ink];
      frame.data.set(color, i * 4);
      frame.data[i * 4 + 3] = 255;
    }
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
`;
if (Buffer.byteLength(script) >= 7000) throw new Error('Preview exceeds 7 KB');
await writeFile(new URL('../assets/first-look.js', import.meta.url), script);
