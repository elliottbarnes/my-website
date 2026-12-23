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
`;
if (Buffer.byteLength(script) >= 7000) throw new Error('Preview exceeds 7 KB');
await writeFile(new URL('../assets/first-look.js', import.meta.url), script);
