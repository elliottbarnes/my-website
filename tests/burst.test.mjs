import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/burst.js';

// Controller replays at 60 Hz. A positive hold goes right, a negative one left.
const normal = [
  [50], [207,166,16], [307,270,-29],
  [459,421,24], [553,518,-38], [644,607,24]
];
const perfect = [
  [61], [210,149,16], [299,247,-29],
  [441,390,24], [526,482,-38], [607,560,24]
];
function rally(sequence, frames, reduced = false) {
  const sounds = [], beats = [0];
  const game = globalThis.CapsuleBurst({reduced, sound:cue=>sounds.push(cue)});
  for (let i=0; i<frames; i++) {
    const [, , move] = sequence.find(([,start,length])=>i>=start && i<start+Math.abs(length)) || [];
    game.step(1/60, {left:move<0, right:move>0}, {a:sequence.some(([tap])=>tap===i)});
    const {beat} = game.stats();
    if (beats.at(-1)!==beat) beats.push(beat);
  }
  return {...game.stats(),sounds,beats};
}

test('Burst Rally lines up the first save automatically and rejects an early swing',()=>{
  const idle = rally([],80), early = rally([[16]],80);
  assert.deepEqual(idle.sounds,['ping']);
  assert.equal(early.score,idle.score);
  assert.equal(early.sounds.at(-1),'ping');
  assert.equal(rally([[61,0,24]],80).status,'Sora 0 · 1 Onyx');
});

test('smashed tiles score before the point, and the gold window beats a blue smash',()=>{
  const a=rally(normal,90), b=rally(perfect,90);
  assert.equal(a.status,'Sora 0 · 0 Onyx');
  assert.equal(b.status,a.status);
  assert.equal(a.sounds[0],'punch');
  assert.equal(b.sounds[0],'beam');
  assert.ok(a.score>rally(normal,75).score);
  assert.ok(b.score>a.score);
});

test('each point adds a warp save and a player can beat all three with ordinary smashes',()=>{
  const win = rally(normal,700);
  assert.equal(win.end,'win');
  assert.equal(win.status,'Sora 3 · 0 Onyx');
  assert.deepEqual(win.beats,[0,1,2,3]);
  assert.equal(win.sounds.filter(cue=>cue==='vanish').length,3);
  assert.equal(win.sounds.filter(cue=>cue==='punch').length,6);
  assert.deepEqual(rally(normal,1100,true),win);
  const gold = rally(perfect,650);
  assert.equal(gold.end,'win');
  assert.ok(gold.score>win.score);
});

test('Onyx beats a stationary player and the score freezes',()=>{
  const lost=rally([],450);
  assert.equal(lost.status,'Sora 0 · 3 Onyx');
  assert.equal(lost.end,'loss');
  assert.deepEqual(rally([[480,465,-8]],710,true),lost);
});
