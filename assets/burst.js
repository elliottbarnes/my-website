// Burst Rally. The bright landing mark is the actual target of Onyx's shot.
// Ball velocity changes on contact, never while the player is lining up a save.
(() => {
  'use strict';
  const { abs, min, max, round, sin, cos, PI } = Math;
  const clamp = (n, low, high) => max(low, min(high, n));
  const near = 194, far = 47, reach = 33;
  const timing = y => y >= 171 ? 2 : y >= 140 ? 1 : 0;

  globalThis.CapsuleBurst = ({ sound = () => {}, reduced = false, stamp } = {}) => {
    const ball = { x: 145, y: 59, dx: 13, dy: 117, aim: 160, power: 0 };
    const tiles = [], sparks = [];
    let player = 160, rival = 145, speed = 0, left = 0, right = 0;
    let score = 0, chain = 0, best = 0, saves = 0, attacks = 1, chime = 0;
    let time = 0, pose = 0, swing = 0, cool = 0, wait = 0, delay = 0;
    let tag = '', label = 0, won, end = null, stage;
    function rack() {
      // A gap down the middle keeps the opening serve easy to follow.
      for (let row = 0; row < 2; row++) for (let c = 0; c < 11; c++) {
        if (c === 5) continue;
        const gold = (c + row*3 + left*2) % 5 === 2;
        tiles.push({ x: 40+c*24, y: 108+row*15, color: gold ? 3 : (row+c+left)%3, gold });
      }
    }
    rack();

    function effects(x, y, tint, count) {
      if (reduced) return;
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + time, speed = 38 + i*49%119;
        sparks.push({ x, y, dx: cos(a)*speed, dy: sin(a)*speed-35, ttl: .24+i%6*.037, tint });
      }
    }
    function pop(x, y, radius) {
      let smashed = 0, gold = false;
      for (let i = tiles.length - 1; i >= 0; i--) {
        const tile = tiles[i];
        if (abs(tile.x-x) > radius || abs(tile.y-y) > (radius > 17 ? 18 : 11)) continue;
        tiles.splice(i,1);
        effects(tile.x,tile.y,tile.color,6);
        score += (tile.gold ? 90 : 30)*min(5,chain);
        gold ||= tile.gold;
        smashed++;
      }
      // A sun tile detonates both rows within two columns of the impact.
      if (gold && radius < 60) pop(x,y,64);
      if (smashed && radius < 60 && time > chime) {
        sound(gold ? 'clear' : 'pick');
        chime = time+.1;
      }
    }
    function announce(text, duration) {
      tag = text;
      label = duration;
    }
    function point(sora) {
      won = sora;
      if (won) { left++; score += 600; } else right++;
      ball.y = won ? far : near;
      effects(ball.x,ball.y,won ? 0 : 2,24);
      sound(won ? 'clear' : 'hit');
      wait = .82;
      if (left === 3 || right === 3) {
        end = won ? 'win' : 'loss';
        if (won) score += (3-right)*300;
        announce(won ? 'VICTORY' : 'REMATCH?',1);
      } else announce(won ? 'SORA +1' : 'ONYX +1',wait);
    }
    function attack(serve) {
      // Vary the angle and limit the distance a defender has to cover.
      const offset = [0,66,-84,94,-65,39,-97,85,-54,103,-74,0][attacks++ % 12];
      const maxRun = 110 + left*6;
      const target = clamp(160+offset,player-maxRun,player+maxRun);
      ball.y = far;
      ball.x = rival;
      ball.power = 0;
      ball.aim = target;
      ball.dy = (serve ? 121 : 137) + left*9 + min(chain,6)*6;
      ball.dx = (target-rival)*ball.dy/(near-far);
      pose = .22;
      sound('shot');
    }
    function defend() {
      const d = ball.x-player;
      if (abs(d) > reach + 13*swing) { point(false); return; }
      chain++;
      best = max(chain,best);
      score += 50 + swing*100;
      ball.power = swing;
      ball.y = near;
      // A normal return takes its angle from the shield and your movement.
      // A timed hit seeks the open side. A perfect hit pierces the guard.
      const s = rival < 160 ? 1 : -1;
      const target = swing ? 160 + s*(93+11*swing) : clamp(ball.x + d*3 + speed*.33,33,287);
      ball.aim = target;
      ball.dy = -(153 + min(chain,5)*8 + swing*75);
      ball.dx = (target-ball.x)*-ball.dy/(near-far);
      delay = .13 + swing*.06;
      effects(ball.x,near,0,8+swing*5);
      if (swing) announce(swing === 2 ? 'PERFECT!' : 'SMASH!',.4);
      sound(swing === 2 ? 'beam' : swing ? 'punch' : 'ping');
      swing = 0;
      cool = .24;
    }
    function reply() {
      if (abs(rival-ball.aim) > reach-3 || ball.power === 2) {
        if (!saves) { point(true); return; }
        saves--;
        effects(rival,far,2,10);
        rival = clamp(ball.aim,48,272);
        announce('WARP!',.43);
        sound('vanish');
      }
      effects(rival,far,2,10);
      attack(false);
    }

    function step(dt, held, pressed) {
      if (end) return;
      time += dt;
      pose -= dt; cool -= dt; delay -= dt; label -= dt;
      for (let i=sparks.length-1; i>=0; i--) {
        const p = sparks[i];
        p.x += p.dx*dt; p.y += p.dy*dt; p.dy += 220*dt; p.ttl -= dt;
        if (p.ttl <= 0) sparks.splice(i,1);
      }
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0) {
          wait = 0;
          chain = swing = 0;
          saves = left;
          player = 160; speed = 0; rival = left%2 ? 203 : 117;
          if (won || tiles.length < 8) { tiles.length = 0; rack(); }
          attack(true);
        }
        return;
      }
      speed = ((held.right ? 1 : 0)-(held.left ? 1 : 0))*242;
      player = clamp(player + speed*dt,48,272);
      if (pressed.a && cool<=0 && ball.dy>0) {
        swing = timing(ball.y);
        cool = swing ? .5 : .15;
        if (!swing && time > .2) { announce('EARLY',.26); sound('jump'); }
      }
      ball.x += ball.dx*dt;
      ball.y += ball.dy*dt;
      if (ball.dy > 0) {
        if (ball.y >= near) { ball.x = ball.aim; defend(); }
      } else {
        if (delay <= 0) {
          const stride = (97 + 19*left)*dt;
          rival = clamp(rival+clamp(ball.aim-rival,-stride,stride),48,272);
        }
        if (ball.y >= 94 && ball.y <= 136) pop(ball.x,ball.y,[16,28,43][ball.power]);
        if (ball.y <= far) { ball.x = ball.aim; reply(); }
      }
    }
    function stats() {
      return {
        score, end, beat: left,
        status: 'Sora '+left+' · '+right+' Onyx',
        message: end === 'win' ? 'Onyx defeated! Longest rally was '+best+' returns.' : 'Follow the marker. Smash when the ball turns blue or gold.',
        hint: saves ? 'Onyx has '+saves+(saves === 1?' warp left.':' warps left.')+' Keep smashing!' :
          left===2 ? 'Match point! Smash past Onyx to take the crown.' : 'Move under the marker. Smash on blue or gold.'
      };
    }
    function draw(ctx) {
      stage ||= makeCourt(ctx,stamp);
      stage.draw(ctx,{player,rival,speed,ball,tiles,sparks,left,right,chain,saves,time:reduced?0:time,
        pose,cool,swing,wait,tag:label>0?tag:'',won,end});
    }
    return {step,stats,draw};
  };

  // Every shape, fighter and trail is pixel aligned. The entire court is
  // printed once. Each frame starts with a copy and one upload ends the draw.
  const ink = 0x160f34, white = 0xfff9e2, gold = 0xffce43, blue = 0x41f4ff, pink = 0xff70c2;
  const colors = [
    [0x2654c5,0x0aa6ef,blue],[0x186d83,0x0dcbb4,0x78ffb2],
    [0x99246f,0xde4494,pink],[0xae521b,0xff912e,gold]
  ];
  const sora = [
    '       xx      xx    ',
    '  xx   xrx    xrx    ',
    '  xrx  xrrx  xrrx  xx',
    '  xrrxxrorrxxrorxxorx',
    '   xrrrooorororrrorx ',
    ' xxroroorrroororrrx  ',
    '  xrrorrrdrorrdrdx   ',
    '   xdrdrddrrrddrdx   ',
    '   xsxdrddrdddrxssx  ',
    '    xssdddddddssxx   ',
    '     xxsssssssxx     ',
    '    xwwxxxxxxxwwx    ',
    '   xwwwwhwwwwwwwwx   ',
    '   xhwhwwwhwwwhwhx   ',
    '    xhhwwhhwwhhhx    ',
    '     xbbbbbccccx     ',
    '    xcccbnnnnbbcx    ',
    '   xbcbnnnxnnnbcbx   ',
    '   xbnnbnx xnbnnbx   ',
    '    xnnnx   xnnnx    ',
    '   xrrrxx   xxrrrx   ',
    '   xnnnnx   xnnnnx   '
  ];
  const onyx = [
    '   x             x   ',
    '  xgx           xgx  ',
    '  xgx  xxxxxxx  xgx  ',
    '  xyxxxlvvvllxxxyx   ',
    '   xggxlvlvvvlxggx   ',
    '    xxllllvllllxx    ',
    '  xx xvvvvvvvvvx xx  ',
    '  xlxxwxvvvvvxwxxlx  ',
    '   xlxwwxxxxxwwxlx   ',
    '    xxvvvpvpvvvxx    ',
    '  xxxxlpvxxxvplxxxx  ',
    ' xgmmxxlllvlllxxmmgx ',
    'xggpgmxxxxxxxxxmgpggx',
    'xxxxmmlnunmnunlmmxxxx',
    '   xlmnnnuuunmnmlx   ',
    '    xxnmmununmnxx    ',
    '     xggyyyyyggx     ',
    '    xnnmmmxmmmnnx    ',
    '    xumunx xnumux    ',
    '     xnnnx xnnnx     ',
    '    xgggmx xmgggx    ',
    '    xmmmmx xmmmmx    '
  ];
  const paint = {
    x:ink,w:white,h:0xb5c5f9,r:0xf73d36,d:0x992037,o:0xff8629,s:0xf6a161,
    b:0x3165ef,c:0x61bffc,n:0x333569,g:gold,y:0xe47928,l:0x8843c1,
    v:0xc877ff,p:pink,m:0x2a1f44,u:0x6f6588
  };
  function makeCourt(ctx,stamp) {
    const frame = ctx.createImageData(320,240);
    const pixels = new Uint32Array(frame.data.buffer);
    const pack = c => 0xff000000 | ((c&255)<<16) | (c&0xff00) | (c>>16);
    function box(x,y,w,h,c) {
      x = round(x); y = round(y);
      const lo = max(0,x), hi = min(320,x+w), color = pack(c);
      if (lo >= hi) return;
      for (let j = max(0,y); j < min(240,y+h); j++) pixels.fill(color,j*320+lo,j*320+hi);
    }
    function line(x,y,u,v,c) {
      const n = max(1,round(max(abs(u-x),abs(v-y))));
      for (let i = 0; i <= n; i++) {
        const a = round(x+(u-x)*i/n), b = round(y+(v-y)*i/n);
        if (a>=0 && a<320 && b>=0 && b<240) pixels[b*320+a]=pack(c);
      }
    }
    function orb(x,y,r,c) {
      for (let j=-r; j<=r; j++) {
        const w = round(Math.sqrt(r*r-j*j));
        box(x-w,y+j,2*w+1,1,c);
      }
    }
    function star(x,y,r,c) {
      for (let j=-r; j<=r; j++) {
        const w = j===0 ? r : max(0,r-2*abs(j));
        box(x-w,y+j,2*w+1,1,c);
      }
    }
    function sprite(rows,x,y) {
      rows.forEach((row,j)=>{
        for(let i=0; i<row.length; i++) if (row[i] !== ' ') box(x+i*2,y+j*2,2,2,paint[row[i]]);
      });
    }
    function palace(x,y,size) {
      box(x-1,y-15,2,78,ink);
      orb(x,y-11,2,gold);
      for (let i=0; i<3; i++) {
        const w = size+i*6;
        const h = y+i*22;
        box(x-w+7,h,2*w-13,25,ink);
        box(x-w+9,h+9,2*w-17,10,0x793258);
        for(let z = 0; z<w-10; z+=7) for(const sign of [-1,1]) {
          box(x+sign*z-2,h+11,4,6,0xd36040);
          box(x+sign*z-2,h+12,4,3,0xffb947);
        }
        for (let k=-w; k<=w; k++) {
          const p = abs(k)/w;
          const edge = h+round(7*p - max(0,p-.8)*22);
          box(x+k,edge-2,1,12+h-edge,ink);
          box(x+k,edge,1,9+h-edge,0x51365f);
          box(x+k,edge,1,2,0xce6837);
          box(x+k,edge,1,1,0xffcb5b);
          if(k%4===0) box(x+k,edge+2,1,7+h-edge,0x88647e);
        }
        box(x-w,h+9,w*2+1,1,0xfe9f43);
      }
    }

    // Twilight, a harvest moon and two lantern towers.
    const sky = [0x19134a,0x251a61,0x322481,0x3c2994,0x49349d,0x603aae,
      0x723fab,0x9145ac,0xb953a6,0xe5639c,0xff956c];
    sky.forEach((c,i)=>box(0,i*15,320,15,c));
    for (let i=0; i<112; i++) {
      const x = i*83%320, y = i*i*19%110;
      if (!(i%13)) star(x,y,2,white);
      else box(x,y,1,1,i%3?0x887abc:white);
    }
    orb(83,47,35,0x593699); orb(83,47,31,0xa75bba);
    orb(83,47,27,gold); orb(83,46,26,0xffed91);
    for (const [x,y,w] of [[65,35,9],[72,39,16],[86,60,10],[89,64,3]]) box(x,y,w,2,0xffd478);
    for (let i=0; i<21; i++) {
      const x = (i*87)%360-22, y = 43+i*31%51;
      box(x-2,y,49,2,0x9860c4);
      box(x+10,y-2,25,2,0xb580de);
      box(x+20,y-3,11,1,0xe28be4);
    }
    for (let i=0; i<320; i++) {
      const y=round(97-9*sin(i/18)+8*cos(i/6));
      box(i,y,1,72,0x6c368f);
      box(i,y+8,1,72,0x4e2874);
    }
    palace(37,65,19); palace(277,54,23);
    for(let i=0; i<320; i++){
      const y=round(141+5*sin(i/20)+8*cos(i/8)+i%3);
      box(i,y,1,40,ink);
      if (i%6<2) box(i,y+2+i%5,1,2,0xe37e51);
    }
    box(0,159,320,81,0x281950);
    for (let i=-7; i<=7; i++) {
      line(160+i*21,159,160+i*41,239,ink);
      line(161+i*21,159,161+i*41,239,0x503586);
    }
    for (const y of [159,168,180,196,217,237]) {
      box(0,y,320,2,ink); box(0,y+2,320,1,0x693f98);
    }
    box(0,158,320,1,0xf89e67);
    // Pixel Press sends one byte per row, left bit first.
    const crest = stamp || [24,24,255,126,60,126,102,66];
    for(const x of [1,299]) {
      box(x,0,20,240,ink); box(x+3,0,14,240,0x562952);
      box(x+4,0,2,240,0x96415b); box(x+14,0,1,240,0x96415b);
      for (const y of [10,57,96,138,208]) {
        box(x,y,20,6,ink); box(x,y+1,20,4,0xb45237); box(x,y+1,20,2,gold);
      }
      box(x+1,63,18,29,0xb2255e);
      for(let j=0;j<8;j++) for(let i=0;i<8;i++) {
        if (crest[j]&(128>>i)) box(x+2+i*2,68+j*2,2,2,white);
      }
      box(x+1,88,18,2,gold);
      for (const y of [24,161]) {
        box(x+2,y,16,26,ink); box(x+1,y+2,18,22,0xbf254c);
        box(x+4,y+2,12,22,0xfa603e); box(x+7,y+3,6,19,gold);
        for(let j=7;j<=19;j+=6) box(x+1,y+j,18,1,0xa82a4c);
      }
    }
    const city = pixels.slice();

    function gem(tile) {
      const [dark,mid,light] = colors[tile.color], x=tile.x, y=tile.y;
      box(x-12,y-7,24,15,ink);
      box(x-11,y-6,22,12,dark);
      box(x-10,y-5,20,9,mid);
      box(x-10,y-5,20,2,light);
      box(x-9,y-4,2,6,light);
      box(x-8,y-5,5,1,white);
      box(x+6,y+2,3,1,dark);
      if(tile.gold) {
        orb(x,y,5,gold);
        star(x,y,4,white);
      }
    }
    function actor(x,hero,active,time,lean) {
      const y=hero?196:0, d=hero?1:-1;
      const offset = active ? -d*2 : round(sin(time*5));
      const base=y+offset;
      x=round(x);
      const tint=hero?blue:pink;
      if (lean && time) for (let i=0;i<3;i++) {
        const tail=x-Math.sign(lean)*(29+i*6);
        const height=base+15+i*6;
        line(tail,height,tail-lean*3,height,tint);
      }
      if (active) for (let i=-3;i<=3;i++) {
        const h = round(15+5*sin(i*2.7+time*28));
        line(x+i*6,base+22,x+i*9,base+22+h*d,tint);
        line(x+i*6+1,base+22,x+i*9+1,base+22+h*d,white);
      }
      for (const s of [-1,1]) {
        const arm = x+s*19, fist = base+(active ? 12 : 21)+s*lean;
        line(arm,base+27,arm+s*4,fist,ink);
        box(arm-4,min(fist+2,base+24),9,max(8,base+31-fist),ink);
        box(arm-2,fist+4,5,max(5,base+28-fist),hero?paint.s:paint.v);
        box(arm-4,fist-1,9,12,ink);
        box(arm-3,fist+1,7,8,hero?paint.r:paint.m);
        box(arm-2,fist,5,5,hero?0xffbe74:paint.v);
        box(arm-1,fist,3,2,white);
      }
      sprite(hero?sora:onyx,x-21,base);
      if (hero) {
        const flip=lean>0?-1:1;
        for(let i=0;i<13;i++) box(x+flip*(9+i),base+30+round(2*sin(time*11+i/4)),2,4,paint.b);
      }
    }
    function shield(x,y,r,color) {
      box(x-r,y-3,2*r,7,ink);
      box(x-r,y-2,2*r,5,color);
      box(x-r+2,y-1,2*r-4,2,white);
      for(const d of [-1,1]) {
        const edge=x+d*(r-2);
        box(edge-2,y-4,5,9,ink);
        box(edge-1,y-3,3,7,color);
      }
    }
    function draw(ctx,s) {
      pixels.set(city);
      for(const tile of s.tiles) gem(tile);
      const {player,rival,ball,chain,swing,time,wait}=s;
      const up = ball.dy<0, color = up ? blue : pink;
      const ready = !wait && !up && timing(ball.y);
      const reachNow=reach+13*swing;
      if(!wait && !up) {
        const glow = ready===2 || swing===2 ? gold : ready?blue:white;
        for (let y=ball.y+13; y<near-9; y+=10) {
          const x=ball.x+ball.dx*(y-ball.y)/ball.dy;
          box(x-2,y-2,5,5,ink); box(x-1,y-1,3,3,glow);
        }
        const tx=round(ball.aim), dy=round(2*sin(time*11));
        box(tx-1,near-10,3,20,glow);
        for(let i=0;i<6;i++) {
          box(tx-i,near-10-i+dy,2*i+1,1,glow);
          box(tx-i,near+10+i-dy,2*i+1,1,glow);
        }
      }
      actor(rival,false,s.pose>0,time,0);
      actor(player,true,swing>0 || (up && s.cool>0),time,Math.sign(s.speed)*3);
      shield(rival,far,30,pink);
      shield(player,near,reachNow,swing || ready===2 ? gold : blue);
      // One orbiting crystal per remaining warp.
      for(let i=0;i<s.saves;i++) {
        const x=round(rival+(i?1:-1)*32), y=round(28+sin(time*6)*2);
        orb(x,y,6,ink); orb(x,y,5,pink); star(x,y,4,white);
      }
      for (const p of s.sparks) {
        box(p.x,p.y,3,3,colors[p.tint][2]);
        box(p.x,p.y,2,2,white);
      }
      if(wait) {
        // Leave the last blow visible after the engine freezes the match.
        const x=round(ball.x), y=round(ball.y), tint=s.won?blue:pink;
        const burst=s.end ? 1 : min(1,(.82-wait)*7);
        for(let i=0;i<16;i++) {
          const angle = i*PI/8;
          const length = (i%2===0?39:24)*burst;
          line(x,y,x+length*cos(angle),y+length*sin(angle),i%3?white:tint);
        }
        orb(x,y,round(burst*15),tint); star(x,y,round(burst*18),white);
        if (s.end && s.won) {
          for(let i=0; i<38; i++){
            const sx=27+i*91%265, sy=60+i*i*11%100;
            star(sx,sy,1+i%3,i%4 ? white:gold);
          }
        }
      } else {
        const size = 7+ball.power*2;
        const hue = up ? color : ready===2 ? gold : ready ? blue : pink;
        for (let i=6; i>0; i--) {
          const r = max(1,size-i);
          const x=ball.x-ball.dx*i*.017, y=ball.y-ball.dy*i*.017;
          orb(x,y,r+1,ink); orb(x,y,r,hue);
        }
        orb(ball.x,ball.y,size+3,ink); orb(ball.x,ball.y,size+1,hue);
        orb(ball.x,ball.y,size-2,white);
        star(ball.x,ball.y,size-1,gold);
        orb(ball.x,ball.y,size-4,white);
        if (ready===2 || swing===2 || ball.power===2) {
          for(let i=0;i<5;i++){
            const angle=PI*.4*i+time*9;
            star(ball.x+cos(angle)*17,ball.y+sin(angle)*14,2,white);
          }
        }
      }
      // Match pips and callouts stay outside the path of the live shot.
      for(let i=0;i<3;i++) {
        for(const side of [0,1]) {
          const x = side?309:11, y=side?106+12*i:131-12*i;
          orb(x,y,6,ink);
          orb(x,y,4,i<(side?s.right:s.left)?side?pink:blue:0x504170);
          if (i<(side?s.right:s.left)) star(x,y,3,white);
        }
      }
      ctx.putImageData(frame,0,0);
      ctx.textAlign='center';
      if (s.tag) {
        const y = wait ? 118 : 84;
        const crossing = ball.x + ball.dx*(y-ball.y)/ball.dy;
        const x = wait ? 160 : crossing>160 ? 74 : 246;
        const w=wait?130:94, h=wait?32:18;
        ctx.fillStyle='#170e34'; ctx.fillRect(x-w/2,y-h/2,w,h);
        ctx.fillStyle=wait && !s.won?'#ff70c2':'#ffcd32';
        ctx.fillRect(x-w/2+1,y+h/2-2,w-2,2);
        ctx.font=wait?'bold 21px monospace':'bold 14px monospace';
        ctx.fillText(s.tag,x,y+(wait?6:4));
      }
      if(chain>1 && !wait) {
        ctx.fillStyle='#64feff'; ctx.font='bold 12px monospace';
        ctx.fillText(chain+'×',player<232?275:89,232);
      }
    }
    return {draw};
  }
})();
