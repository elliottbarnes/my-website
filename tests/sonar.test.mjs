import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/sonar.js';

function dive() {
  const sounds = [];
  const game = globalThis.HarbourSonar({sound: cue => sounds.push(cue)});
  function move(frames, held = {}, ping = false) {
    for (let i = 0; i < frames; i++) game.step(1/60, held, {a: ping && !i});
    return game.stats();
  }
  return {move, sounds};
}

test('Deep Signal requires an echo before a log can be retrieved, including at point blank range', () => {
  const {move, sounds} = dive();
  assert.equal(move(90, {right:true}).score, 0);
  assert.equal(move(30, {}, true).score, 250);
  assert.equal(move(60, {}, true).score, 250);
  assert.equal(sounds.filter(s => s === 'pick').length, 1);
});

test('Deep Signal can reach the wreck and recover the whole whale song using only steering and sonar', () => {
  const {move, sounds} = dive();
  const east = {right:true}, descend = {...east, down:true}, climb = {...east, up:true};
  assert.equal(move(0).beat, 0);
  assert.equal(move(90, east, true).score, 250);
  assert.equal(move(0).beat, 1);
  move(135, descend, true);
  assert.equal(move(140, descend, true).score, 500);
  assert.equal(move(0).beat, 2);
  assert.ok(sounds.includes('boost'), 'the route passes a bubble vent');
  move(110, climb, true);
  move(95, climb, true);
  assert.equal(move(48, east, true).score, 750);
  assert.equal(move(0).beat, 3);
  move(115, descend, true);
  move(110, descend, true);
  const finish = move(55, east, true);
  assert.equal(finish.end, 'win');
  assert.equal(finish.beat, 3);
  assert.deepEqual(sounds.filter(cue => cue.startsWith('call')), ['call1','call2','call3','call4']);
  assert.ok(finish.score > 1000);
  assert.deepEqual(move(3600, {}, true), finish);
});

test('the calf echoes the same ping and keeps a jellyfish stunned longer after the first log', () => {
  const solo = dive(), accompanied = dive();
  for (const trip of [solo, accompanied]) {
    trip.move(150, {right:true}, trip === accompanied);
    trip.move(25, {right:true}, true);
    trip.move(85);
  }
  assert.ok(solo.sounds.includes('hit'));
  assert.ok(!accompanied.sounds.includes('hit'));
  accompanied.move(20);
  assert.ok(accompanied.sounds.includes('hit'), 'extra protection wears off');
});

test('a rapid second ping waits for the active pulse and does not repeat indefinitely', () => {
  const {move, sounds} = dive();
  move(10, {}, true);
  move(10, {}, true);
  assert.deepEqual(sounds, ['ping']);
  move(160);
  assert.deepEqual(sounds, ['ping','ping']);
});

test('Deep Signal rewards surfacing and locks the result when air runs out', () => {
  const {move} = dive();
  assert.equal(move(1800).end, null);
  assert.match(move(480, {up:true}).status, /Air 100%/);
  const loss = move(2160, {down:true});
  assert.equal(loss.end, 'loss');
  assert.match(loss.status, /Air 0%/);
  assert.deepEqual(move(480, {up:true}), loss);
});

test('Deep Signal lets a well-timed pulse protect the sub from a jellyfish', () => {
  const quiet = dive(), active = dive();
  for (const trip of [quiet, active]) {
    trip.move(175, {right:true});
    trip.move(35);
    trip.move(85, {}, trip === active);
  }
  assert.ok(quiet.sounds.includes('hit'));
  assert.ok(!active.sounds.includes('hit'));
});
