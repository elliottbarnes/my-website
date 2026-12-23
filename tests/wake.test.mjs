import assert from 'node:assert/strict';
import test from 'node:test';
import '../assets/wake.js';

function pilot() {
  const sounds = [];
  const game = globalThis.HarbourWake({ sound: cue => sounds.push(cue), reduced: true });
  const tick = (held = {}, a = false) => game.step(1 / 60, held, { a });
  return { tick, sounds, stats: game.stats };
}

test('a boost spends one charge and a clean gate restores it without stacking thrust', () => {
  const boat = pilot();
  boat.tick({}, true);
  assert.match(boat.stats().status, /Boost ×0/);
  for (let frame = 1; frame <= 60; frame++) boat.tick();
  boat.tick({}, true);
  assert.deepEqual(boat.sounds, ['boost', 'pick']);
  assert.match(boat.stats().status, /Boost ×1/);
  for (let frame = 0; frame < 40; frame++) boat.tick();
  boat.tick({}, true);
  assert.equal(boat.sounds.at(-1), 'boost');
});

test('a recorded run beats both rivals and jumps ramps while boosting alone loses', () => {
  const race = pilot(), straight = pilot();
  for (let frame = 0; frame < 60 * 90; frame++) {
    // Reproduce five short holds, with a boost tap every 110 frames.
    const right = (frame >= 180 && frame < 210) || (frame >= 330 && frame < 345)
      || (frame >= 990 && frame < 1005);
    const left = (frame >= 750 && frame < 795) || (frame >= 2070 && frame < 2085);
    const boost = frame % 110 === 0;
    race.tick({ left, right }, boost);
    straight.tick({}, boost);
  }
  assert.equal(race.stats().end, 'win');
  assert.match(race.stats().status, /^1st · 0m/);
  assert.ok(race.sounds.includes('jump'));
  assert.equal(race.sounds.at(-1), 'clear');
  assert.equal(straight.stats().end, 'loss');
  assert.ok(straight.sounds.includes('hit'));
  assert.ok(race.stats().score > straight.stats().score);
  const finish = race.stats();
  race.tick({ left: true }, true);
  assert.deepEqual(race.stats(), finish);
});

test('a slower second race keeps the fastest ghost and reports the gap without changing rank', () => {
  const race = pilot();
  for (let frame = 0; frame < 7800 && !race.stats().end; frame++) race.tick();
  const next = pilot();
  const record = next.stats().ghost;
  assert.match(record, /s to beat/);
  for (let i = 0; i < 80; i++) next.tick({left:true});
  assert.match(next.stats().ghost, /m ahead/);
  assert.match(next.stats().status, /^3rd/);
  for (let i = 0; i < 7800 && !next.stats().end; i++) next.tick({left:true});
  assert.equal(pilot().stats().ghost, record);
});
