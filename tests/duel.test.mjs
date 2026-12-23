import assert from 'node:assert/strict';
import test from 'node:test';
import '../assets/duel.js';

function match(opts) {
  const cues = [];
  const game = globalThis.CapsuleDuel({ ...opts, sound: cue => cues.push(cue) });
  function advance(frames,held = {},tap = {}) {
    for (let i = 0; i < frames; i++) game.step(1/60,held,i ? {} : tap);
    return game.stats();
  }
  return {advance,cues};
}

function fight(rank,counter,reduced) {
  const {advance,cues} = match({rank,reduced});
  let result = advance(0), warning = 0;
  const beats = new Set([result.beat]);
  for (let frame = 0; !result.end && frame < 1800; frame++) {
    warning = result.hint.startsWith('Tap Vanish') ? warning+1 : 0;
    result = advance(1,{a:true},{b:counter && warning === 18});
    beats.add(result.beat);
  }
  // No queued attack or rematch can change the finished result.
  const count = cues.length;
  assert.deepEqual(advance(60,{a:true},{b:true}),result);
  assert.equal(cues.length,count);
  return {result,beats,cues};
}

test('a quick Strike crosses the whole ring and only hits once', () => {
  const {advance,cues} = match({versus:true});
  const hit = advance(45,{},{a:true});
  assert.ok(hit.rivalHp < 100 && hit.ki > 0 && hit.score > 0);
  assert.equal(hit.hp,100);
  assert.deepEqual(cues,['punch']);
});

test('both local players can vanish through a committed dash and counter', () => {
  for (const p1Attacks of [false,true]) {
    const {advance,cues} = match({versus:true});
    advance(4,{},{[p1Attacks?'a':'p2a']:true});
    const hit = advance(22,{},{[p1Attacks?'p2b':'b']:true});
    assert.ok(cues.includes('vanish'));
    assert.ok((p1Attacks?hit.hp:hit.rivalHp) < 100);
    assert.equal(p1Attacks?hit.rivalHp:hit.hp,100);
    assert.equal(hit.counters,p1Attacks?0:1);
  }
});

test('simultaneous opening strikes clash and a local knockout names the winning player', () => {
  const {advance} = match({versus:true});
  const clash = advance(40,{},{a:true,p2a:true});
  assert.equal(clash.hp,100);
  assert.equal(clash.rivalHp,100);
  assert.equal(clash.ki,clash.rivalKi);
  assert.ok(clash.ki>0);
  const win = advance(1500,{p2a:true});
  assert.equal(win.end,'loss');
  assert.equal(win.hp,0);
  assert.match(win.message,/ONYX wins/);
});

test('Onyx can knock out an idle player and punishes holding Strike in a Master rematch', () => {
  const idle = match().advance(1200);
  assert.equal(idle.end,'loss');
  assert.equal(idle.rivalHp,100);
  assert.equal(fight(2,false,false).result.end,'loss');
});

test('reading the warning and countering wins all ranks with a beam and advancing milestones', () => {
  for (const rank of [0,1,2]) {
    const run = fight(rank,true,false);
    assert.equal(run.result.end,'win');
    assert.ok(run.result.counters>0 && run.result.best>=3);
    assert.deepEqual([...run.beats],[0,1,2,3]);
    assert.ok(run.cues.includes('beam'));
    assert.equal(run.cues.at(-1),'clear');
    assert.deepEqual(fight(rank,true,true),run);
  }
});
