import assert from 'node:assert/strict';
import test from 'node:test';
import '../assets/rush.js';

function flight({frames=1800, move=()=>0, tap=()=>false, dash=()=>false, reduced=false}={}) {
  const sounds=[], stages=new Set();
  const game=globalThis.CapsuleRush({reduced,sound:n=>sounds.push(n)});
  for(let i=0;i<frames;i++) {
    const lane=move(i);
    game.step(1/60,{left:lane<0,right:lane>0},{a:dash(i),right:tap(i)});
    stages.add(game.stats().beat);
  }
  return {...game.stats(),stages:[...stages],sounds};
}

test('Ki Rush 64 accepts a short turn and returns to centre for the next ring',()=>{
  const steer=flight({frames:280,tap:i=>i===155});
  assert.equal(steer.status,'3/7 orbs · Chain ×3');
  assert.equal(flight({frames:280}).score,200);
  assert.equal(steer.score,600);
});

test('a well-timed dash smashes a rock, earns precision points and reloads immediately',()=>{
  const run=(...taps)=>flight({frames:475,dash:i=>taps.includes(i)});
  const early=run(370), regular=run(396), perfect=run(420,426);
  assert.equal(early.sounds.at(-1),'hit');
  assert.match(early.status,/^2\/7 orbs/);
  assert.equal(regular.sounds.at(-1),'punch');
  assert.equal(perfect.score,regular.score+100);
  assert.deepEqual(perfect.sounds.slice(-3),['boost','punch','boost']);
  assert.match(perfect.status,/^3\/7 orbs/);
});

test('each lane eventually hits four meteors without input and the score freezes',()=>{
  for (const lane of [-1,0,1]) {
    const move=()=>lane;
    const result=flight({move});
    assert.equal(result.end,'loss');
    assert.equal(result.sounds.filter(n=>n==='hit').length,4);
    assert.deepEqual(flight({move,frames:2500,dash:i=>i>1800}),result);
  }
});

test('linking every ring beats a simple dash run and unlocks the Starfall finish',()=>{
  const basic=flight({dash:i=>i%60===0});
  assert.equal(basic.end,'win');
  assert.doesNotMatch(basic.message,/Starfall/);
  // Abbreviated input recording. Each pair ends one left/right hold or
  // centre glide. Save the final dash for the comet.
  const route=[
    [73,0],[164,1],[255,0],[417,-1],[487,1],[572,-1],[705,0],
    [764,1],[827,-1],[900,0],[1019,1],[1072,-1],[1132,0],[1183,1],
    [1234,-1],[1285,1],[1344,0],[1395,-1]
  ];
  const move=i=>route.find(([until])=>i<until)?.[1]??0;
  const dash=i=>i===1420;
  const result=flight({move,dash});
  assert.equal(result.end,'win');
  assert.equal(result.status,'7/7 orbs · Chain ×21');
  assert.deepEqual(result.stages,[0,1,2,3]);
  assert.match(result.message,/Starfall/);
  assert.equal(result.sounds.at(-1),'clear');
  assert.ok(!result.sounds.includes('hit'));
  assert.ok(result.score>basic.score*2);
  assert.equal(result.score,flight({move}).score+1000);
  assert.deepEqual(flight({move,dash,reduced:true}),result);
});
