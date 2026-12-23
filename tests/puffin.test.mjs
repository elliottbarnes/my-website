import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/puffin.js';

// A controller replay at 60 Hz. Each pair is a Jump press and its duration
// in frames. Keep running to the right, releasing early for shorter landings.
const route = [
  [37, 35], [122, 35], [208, 51], [306, 35], [390, 56],
  [520, 78], [657, 45], [743, 53], [842, 42], [931, 54],
  [1059, 76], [1192, 51], [1273, 45], [1356, 62], [1456, 78],
  [1579, 60], [1703, 65], [1800, 78], [1929, 44], [2007, 61],
];

function replay(jumps, frames, reduced = false) {
  const sounds = [];
  const game = globalThis.HarbourPuffin({ sound: cue => sounds.push(cue), reduced });
  let jumpingUntil = 0;
  const inputs = new Map(jumps);
  for (let frame = 0; frame < frames; frame++) {
    if (inputs.has(frame)) jumpingUntil = frame + inputs.get(frame);
    game.step(1 / 60, { right: true, a: frame < jumpingUntil }, { a: inputs.has(frame) });
  }
  return { ...game.stats(), sounds };
}

test('Puffin Peak can collect every fish and reach the lighthouse on one life', () => {
  const result = replay(route, 2150);
  assert.equal(result.end, 'win');
  assert.equal(result.status, '68/68 fish · 3 lives');
  assert.equal(result.score, 980);
  assert.equal(result.sounds.filter(cue => cue === 'boost').length, 4);
  assert.deepEqual(replay(route, 2400, true), result);
});

test('Puffin Peak resumes at the first flag and keeps the catch after a splash', () => {
  const delayed = route.map(([at, hold], i) => [i < 5 ? at : at + 102, hold]);
  const result = replay(delayed, 2300);
  assert.equal(result.end, 'win');
  assert.equal(result.status, '68/68 fish · 2 lives');
  assert.equal(result.score, 880);
});

test('Puffin Peak requires a glide at the wind crossing and stops after three falls', () => {
  const taps = [...route.slice(0, 5), [520, 1]];
  const result = replay(taps, 1100);
  assert.equal(result.end, 'loss');
  assert.equal(result.sounds.filter(cue => cue === 'hit').length, 3);
  assert.ok(!result.sounds.includes('boost'));
  assert.deepEqual(replay(taps, 1400), result);
});
