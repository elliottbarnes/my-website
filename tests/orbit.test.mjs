import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/orbit.js';

function sortie(reduced = false) {
  const cues = [];
  const game = globalThis.HarbourOrbit({ sound: cue => cues.push(cue), reduced });
  function tick(held = {}, pulse = false) {
    game.step(1 / 60, { ...held, a: pulse }, { a: pulse });
    return game.stats();
  }
  function checkFrozen() {
    const result = game.stats(), before = cues.length;
    for (let i = 0; i < 180; i++) tick({ left: true }, i % 10 === 0);
    assert.deepEqual(game.stats(), result);
    assert.equal(cues.length, before);
  }
  return { tick, cues, checkFrozen };
}

test('Aurora X can reverse a hit and destroy a drone with the returned shot', () => {
  const bare = sortie(), shielded = sortie();
  let hit, reflected;
  // Stay still so the first aimed shot takes the same path in both runs.
  for (let i = 0; i < 225; i++) {
    hit = bare.tick();
    reflected = shielded.tick({}, i === 185 || i === 210);
  }
  assert.match(hit.status, /Hull 3\/4/);
  assert.match(reflected.status, /Hull 4\/4/);
  assert.match(reflected.message, /^1 reflected/);
  assert.ok(reflected.score > hit.score);
  // The second press is still on cooldown. Only the reflected round gets a second kill.
  assert.equal(shielded.cues.filter(cue => cue === 'boost').length, 1);
  assert.equal(bare.cues.filter(cue => cue === 'shot').length, 1);
  assert.equal(shielded.cues.filter(cue => cue === 'shot').length, 2);
});

test('Aurora X loses all four hull points without steering or shields', () => {
  const run = sortie();
  let result;
  for (let i = 0; i < 600 && !result?.end; i++) result = run.tick();
  assert.equal(result.end, 'loss');
  assert.match(result.status, /Hull 0\/4/);
  assert.equal(run.cues.filter(cue => cue === 'hit').length, 4);
  run.checkFrozen();
});

test('Aurora X can sweep through all formations and defeat the boss', () => {
  function replay(reduced) {
    const run = sortie(reduced);
    const stages = new Set(), beats = new Set();
    let result;
    for (let i = 0; i < 3600 && !result?.end; i++) {
      // Start at centre. Reverse every 95 frames after the first half pass.
      const right = (i + 47) % 190 < 95;
      result = run.tick({ right, left: !right }, i % 180 === 0);
      beats.add(result.beat);
      stages.add(result.status.split(' · ')[0]);
    }
    assert.deepEqual([...beats],[0,1,2,3]);
    assert.deepEqual([...stages], ['Wave 1/4', 'Wave 2/4', 'Wave 3/4', 'Boss']);
    assert.equal(result.end, 'win');
    assert.match(result.message, /^9 reflected/);
    assert.equal(run.cues.at(-1), 'clear');
    run.checkFrozen();
    return result;
  }
  assert.deepEqual(replay(true), replay(false));
});

test('a last-moment parry earns 125 extra points for the same return', () => {
  const early = sortie(), perfect = sortie();
  let a, b;
  for(let frame = 0; frame < 225; frame++) {
    a = early.tick({},frame === 170);
    b = perfect.tick({},frame === 185);
  }
  assert.equal(a.message,b.message);
  assert.equal(a.status,b.status);
  assert.equal(a.perfect,0);
  assert.equal(b.perfect,1);
  assert.equal(b.score-a.score,125);
});
