// Deep Signal. Nori and the whale calf share a 160 × 120, four-colour viewport.
(() => {
  'use strict';
  const width = 496;
  const floor = new Uint8Array(width);
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  const { round, abs, sin, cos } = Math;
  const cliffs = [[0,80],[26,98],[76,97],[108,109],[125,133],[145,132],
    [175,195],[198,201],[233,193],[255,216],[285,215],[305,243],[367,236],
    [402,221],[440,217],[464,184],[487,178],[495,156]];
  for (let i = 1; i < cliffs.length; i++) {
    const [a, y] = cliffs[i - 1], [b, z] = cliffs[i];
    for (let x = a; x <= b; x++) {
      floor[x] = round(y + (x - a) / (b - a) * (z - y) + 2*sin(x*.23) + sin(x*.57));
    }
  }
  const vents = [118, 230, 334, 468];

  // A four-colour framebuffer keeps shading, dither and sprites pixel aligned.
  // One upload per frame, even during a full-screen sonar sweep.
  function screen() {
    const pixels = new Uint8Array(160 * 120);
    const palette = new Uint32Array(Uint8Array.from([
      6,36,32,255, 37,88,59,255, 150,193,70,255, 242,252,145,255
    ]).buffer);
    let frame, output;
    function show(ctx) {
      if (!frame) {
        frame = ctx.createImageData(320, 240);
        output = new Uint32Array(frame.data.buffer);
      }
      for (let y = 0, k = 0; y < 120; y++) {
        let offset = y*640;
        for (let x = 0; x < 160; x++, offset += 2) {
          output[offset] = output[offset+1] = output[offset+320] = output[offset+321] = palette[pixels[k++]];
        }
      }
      ctx.putImageData(frame, 0, 0);
    }
    function dot(x, y, c) {
      x = round(x); y = round(y);
      if (x >= 0 && x < 160 && y >= 0 && y < 120) pixels[y*160 + x] = c;
    }
    function bar(x, y, w, h, c) {
      x = round(x);
      const start = Math.max(0, x), stop = Math.min(160, x + w);
      if (start >= stop) return;
      for (let j = Math.max(0, round(y)); j < Math.min(120, round(y)+h); j++) {
        pixels.fill(c, j*160 + start, j*160 + stop);
      }
    }
    function line(x,y,u,v,c) {
      const n = Math.ceil(Math.max(abs(u-x),abs(v-y))) || 1;
      for (let i = 0; i <= n; i++) dot(x+(u-x)*i/n, y+(v-y)*i/n, c);
    }
    function sprite(rows,x,y,flip=false) {
      for (let j = 0; j < rows.length; j++) {
        const row = rows[j];
        for (let i = 0; i < row.length; i++) {
          if (row[i] !== '.') dot(x + (flip ? row.length-1-i : i), y+j, Number(row[i]));
        }
      }
    }
    return {pixels, show, dot, bar, line, sprite};
  }

  const sub = [
    '........00000..............',
    '........03320..............',
    '........020...000000.......',
    '......0000000033333300.....',
    '.....033223330000000330....',
    '..0003333330011333110030...',
    '..0233322201033333330100...',
    '...023130201303333303010...',
    '02.03313020133330333301000.',
    '000233333201232333232010330',
    '020223332201122000221010330',
    '02.01222222001122211002000.',
    '...02111012220000000210....',
    '..02200011112222221100.....',
    '..000..0000000000000.......',
    '.........01.....10.........',
    '.......0000000000000.......'
  ];
  const calf = [
    '................000................',
    '00..............010.000000000......',
    '0100.........0000100111111111000...',
    '.01100000000011111111112221111100..',
    '..01111111111111111111111111111100.',
    '..00111111111111111111111101111110.',
    '.011000002211111111111111301110000.',
    '.010....0000022111111111111000220..',
    '00..........00022111111222223330...',
    '..............00221100233333300....',
    '...............02110000000000......',
    '..............02100................',
    '.............0000..................'
  ];
  const note = ['...000..','...0330.','...03030','...03000','...030..','.00030..','033330..','03330...','.000....'];
  const jelly = [
    '....00000....','..003333300..','.03222222230.','0323222222230',
    '0322022022020','0222022022020','0102022020200','00.00.00.00.0'
  ];
  const log = [
    '..0000000..','.033333330.','03200000230','03033333030','03020202030',
    '03033333030','03200000230','03213331230','.032222230.','..0000000..'
  ];
  const airSign = ['.333.........3..','3...3.......333.','3...3.333....3..','3...3...3.......','.333..333.......','......3.........','......333.......'];
  const fish = ['..111..1','.131111.','..111..1'];
  const bubble = ['.3.','303','.2.'];

  globalThis.HarbourSonar = ({ sound = () => {}, reduced = false } = {}) => {
    const {pixels, show, dot, bar, line, sprite} = screen();
    const logs = [[96,75],[206,170],[315,93],[431,186]].map(([x,y]) => ({x,y}));
    const jellies = [[142,72],[176,150],[250,110],[276,189],[352,151],[400,89],[408,207],[454,130]]
      .map(([x,home]) => ({x, y:home+12*sin(1.7*x), home, stun:0}));
    let x=45, y=65, vx=0, vy=0, facing=1, time=0, air=100, score=0, total=0;
    const pup = {x:107, y:27};
    let pulse, echo, queued=false, target=logs[0], end=null, message='', immunity=0, refill=false, flash=0;
    const distance = obj => Math.hypot(x-obj.x,y-obj.y);

    // The calf answers from a second location and holds the jellyfish still
    // while the sub swims through. Echoes get stronger with each part of the song.
    function scan(wave) {
      if (!wave || time-wave.start > wave.range/130) return;
      const r = (time-wave.start)*130;
      const reached = obj => (wave.x-obj.x)**2 + (wave.y-obj.y)**2 <= r*r;
      for (const box of logs) {
        if (!box.seen && reached(box)) {
          box.seen = true;
          box.lit = time;
        }
      }
      for (const j of jellies) if (reached(j)) j.stun = 1;
    }

    function step(dt, held, pressed) {
      if (end) return;
      time += dt;
      immunity -= dt;
      flash -= dt;
      const dx = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const speed = dx && dy ? 24 : 34;
      if (dx) facing = dx;
      vx += (dx*speed-vx)*dt*8;
      vy += (dy*speed-vy)*dt*8;
      x = clamp(x + vx*dt, 12, width-13);
      y = clamp(y + vy*dt, 13, floor[round(x)]-10);

      if (total) {
        const px=clamp(x-32*facing,18,width-19);
        pup.x += (px-pup.x)*dt*3;
        pup.y += (clamp(y-22,18,floor[round(pup.x)]-9)-pup.y)*dt*4;
      }
      if (pressed.a) queued=true;
      if (queued && (!pulse || time-pulse.start >= .8)) {
        queued=false;
        pulse = {x, y, start:time, range:96, answer:total};
        sound('ping');
      }
      if (pulse?.answer && time-pulse.start >= .45) {
        echo = {x:pup.x, y:pup.y, start:time, range:55+12*pulse.answer};
        pulse.answer = 0;
      }
      for (const j of jellies) {
        j.stun -= dt;
        j.y = j.home + 12*sin(1.7*j.x + time*1.5);
      }
      scan(pulse);
      scan(echo);
      for (const j of jellies) {
        if (immunity <= 0 && j.stun <= 0 && distance(j) < 13) {
          air -= 12;
          immunity = 1.6;
          sound('hit');
        }
      }
      const breathing = y <= 16 || vents.some(v => abs(x-v) < 10 && y >= floor[v]-57);
      if (breathing && !refill && air < 99) sound('boost');
      refill = breathing;
      air = clamp(air + (refill ? 29 : -2.9)*dt, 0, 100);
      if (!air) {
        end = 'loss';
        message = 'Out of air. Surface or follow the bubbles to refill.';
        return;
      }
      target = null;
      for (const box of logs) {
        if (box.taken) continue;
        if (box.seen && distance(box) <= 12) {
          box.taken = true;
          total++;
          score += 250;
          flash = 1.25;
          sound('pick');
          sound('call'+total);
          if (total === logs.length) {
            end = 'win';
            score += Math.max(0, 900 - round(time*10)) + round(air);
            message = 'The calf found her mum. The reef is clear. ' + time.toFixed(1) + 's · ' + Math.ceil(air) + '% air.';
          }
        } else if (!target || distance(box) < distance(target)) target = box;
      }
    }

    function stats() {
      return {score, beat:Math.min(total,3), status:'Logs '+total+'/4 · Air '+Math.ceil(air)+'%', end, message};
    }

    // The last frame doubles as an ending print. Finch crosses above the
    // reunion while the four recovered notes rise to the surface.
    function reunion() {
      water(0,-39,0);
      bar(0,0,160,38,1);
      for (let i=0;i<36;i++) dot((i*67)%160,(i*41)%27,i%4 ? 2 : 3);
      for (let y=-9;y<=9;y++) {
        const radius=round(Math.sqrt(81-y*y));
        bar(129-radius,15+y,radius*2+1,1,3);
      }
      bar(110,19,24,1,2);
      bar(116,21,13,1,2);
      for (let i=0;i<160;i++) {
        const hill=round(26+sin(i*.09)*4+sin(i*.26)*2);
        bar(i,hill,1,39-hill,0);
        if (i%3===0) dot(i,hill+3,2);
        if (i<45) {
          const bank=round(26+abs(i-18)*.45+sin(i*.7));
          bar(i,bank,1,39-bank,0);
          dot(i,bank,2);
        }
      }
      // Cape Spear light.
      for (let j=0;j<12;j++) {
        line(23,11,65,4+j,2);
        bar(14-(j>>2),15+j,10+2*(j>>2),1,0);
        bar(15-(j>>2),15+j,8+2*(j>>2),1,j>3 && j<8 ? 1 : 3);
      }
      line(23,11,65,10,3);
      bar(13,13,12,2,0);
      bar(15,8,8,5,0);
      bar(17,9,4,4,3);
      for (let i=0;i<5;i++) bar(19-i,4+i,1+2*i,1,0);
      bar(18,23,2,4,0);
      // Finch's mast, stack, wheelhouse, lit windows and tapered hull.
      bar(94,7,1,16,0);
      bar(95,8,6,3,2);
      bar(73,12,7,12,0);
      bar(73,14,7,2,2);
      bar(87,16,18,7,3);
      bar(85,15,22,2,0);
      bar(68,22,40,8,3);
      bar(65,21,46,1,0);
      for (let i=71;i<107;i+=5) {
        bar(i,23,3,4,0);
        bar(i,24,2,2,2);
        if (i>86) bar(i-2,18,3,2,0);
      }
      for (let j=0;j<9;j++) {
        bar(55+j,29+j,66-j*2,1,j===0 ? 3 : j===1 || j===8 ? 0 : 1);
      }
      for (let i=68;i<110;i+=7) dot(i,33,3);
      for (let i=0;i<13;i++) bar(28+i*2,36-i%3,5,1,3);
      for (let y=51;y<=106;y++) {
        for (let x=0;x<160;x++) {
          if (y<91+round(7*sin(x*.08)) || (x+y)%2===0) {
            const i=y*160+x;
            if (pixels[i]===1) pixels[i]=2;
          }
        }
      }
      const X=76,Y=76;
      for (let i=0; i<68; i++) {
        const center = Y + 7*sin(i*.06) - (i>44 ? (i-44)*.2 : 0);
        const thickness = round(14*Math.sqrt(1-((i-34)/34)**2) * (i<21 ? 1 : 1-(i-21)*.019));
        const bottom = round(center)+thickness;
        bar(X+i,round(center)-thickness-1,1,thickness*2+3,0);
        bar(X+i,round(center)-thickness,1,thickness*2+1,1);
        if (i>8 && i<33) dot(X+i,round(center)-thickness+1,2);
        if (i>1 && i<39) {
          bar(X+i,bottom-2,1,3,2);
          if (i%4) dot(X+i,bottom-1,3);
          if (i>3 && i<19 && i%4!==1) dot(X+i,bottom-3,2);
        }
        if (i>46 && i<54) line(X+i,center-2,X+54,center-10,1);
        if (i>57) {
          line(X+i,center,X+77,center-10,1);
          line(X+i,center,X+74,center+7,1);
        }
      }
      for (let k=0;k<11;k++) line(X+19+k,Y+9,X+32,Y+29,1);
      line(X+19,Y+10,X+31,Y+29,0);
      line(X+22,Y+14,X+30,Y+25,2);
      line(X+1,Y+1,X+13,Y+6,2);
      bar(X+14,Y+4,3,3,0);
      dot(X+14,Y+4,3);
      sprite(calf,42,71);
      sprite(sub,11,81);
      for (let i=0;i<4;i++) sprite(note,49+i*13,53+round(4*cos(1.45*i)));
      for (let i=0;i<7;i++) sprite(bubble,7+(i*13)%14,86-i*5);
      for (let i=0;i<160;i++) {
        const ridge=round(112+sin(i*.13)*2+sin(i*.47)*2);
        bar(i,ridge,1,120-ridge,0);
        dot(i,ridge,2);
        if (i%22<4) {
          for (let j=0;j<5+i%9;j++) dot(i+sin(j*.55),ridge-j,0);
        }
      }
    }

    function water(cx,cy,t) {
      for (let j=0; j<120; j++) {
        const h = j+cy, shift = round(h*.44 + 2*sin(t + h*.15)) + (cx>>1);
        for (let i=0; i<160; i++) {
          const beam = (i+shift)%67, dither = (i+j)&1;
          const light = beam<10 || (beam>=14 && beam<17) || (beam>=34 && beam<39);
          const depth = h - (light ? 19 : 0) + 9*dither;
          pixels[160*j+i] = depth<23 ? 3 : depth<52 ? 2 : depth<190 ? 1 : 0;
        }
      }
      for (let i=0; i<80; i++) {
        const a = (i*93+cx)%176-8, b = round(4*sin(i*3+t*1.2)+5)-cy;
        bar(a,b,i%8+2,1,i%4 ? 2 : 1);
        bar(a+5,b+3,4,1,2);
      }
      for (let i=0; i<47; i++) {
        const a = (i*71 + 320 - (cx>>1) + t*2)%160;
        const b = (i*29 + 480 - (cy>>1) - (t*3)%120)%120;
        dot(a,b,b+cy>88 ? 2 : 3);
      }
      for (let i=0; i<6 && cy>=0; i++) {
        const fx = (192 + 31 + 11*i - (cx>>1) - (t*8)%192 + 192)%192-16;
        sprite(fish,fx,38+round(5*sin(i*2+t))-(cy>>1));
      }
    }

    function wreck(cx,cy) {
      if (cx < 123 || cy < 16) return;
      const u=282-cx, v=179-cy;
      // Broken wheelhouse, tilted stack, mast, rigging and portholes.
      line(u+23,v+23,u+74,v-59,0);
      line(u+74,v-59,u+151,v,0);
      for (let i=0; i<3; i++) line(u+76+i,v+27,u+72+i,v-65,0);
      line(u+54,v-45,u+91,v-50,0);
      for (let i=0;i<32;i++) {
        if (i%11>1) bar(u+55+i,v-45-round(i*.14),1,2+i%11,0);
      }
      for (let i=0; i<16; i++) line(u+86+i,v-39,u+96+i,v+21,0);
      line(u+86,v-39,u+102,v-39,2);
      for (let i=0; i<187; i++) {
        const top = v+24-round(i*.15);
        if (i>117 && i<158) {
          const cabin = top-24;
          bar(u+i,cabin,1,27,0);
          dot(u+i,cabin,2);
          if (i%10<6) bar(u+i,cabin+5,1,7,1);
        }
        if (i%12 === 0) bar(u+i,top-7,1,8,0);
        dot(u+i,top-7,0);
        bar(u+i,top,1,Math.min(64,2*(187-i)),0);
        dot(u+i,top,2);
        dot(u+i,top+3,1);
        if (i%18===0 && i<175) {
          bar(u+i,top+10,6,6,1);
          bar(u+i+1,top+11,4,4,0);
          dot(u+i+1,top+10,2);
        }
      }
    }

    function reef(cx,cy,t) {
      for (let i=0; i<160; i++) {
        const a=cx+i, b=floor[a]-cy;
        if (b>120) continue;
        bar(i,b,1,120-b,0);
        bar(i,b,1,2+(a*7)%4,1);
        dot(i,b,a%4 ? 2 : 3);
        if (a%3) dot(i,b+2,2);
        if (a%5) dot(i,b+6+a%13,1);
        if (a%14<8) dot(i,b+10,1);
      }
      for (let i=-3; i<163; i++) {
        const a=cx+i, b=floor[a]-cy;
        if (a<0 || a>=width || b>160 || (a%35>7 && a>14)) continue;
        const height = 8+(a*17)%(a>=34 && a<=46 ? 10 : 21);
        for (let k=0;k<height;k++) {
          const sway = round(2*sin(t+a+k*.24));
          dot(i+sway,b-k,0);
          if (k%5===1) line(i+sway,b-k,i+sway+(k%2?2:-2),b-k-3,0);
          if (k>height-4) dot(i+sway-1,b-k,2);
        }
      }
    }

    function contacts(cx,cy,t) {
      for (const v of vents) {
        const a = v-cx, b=floor[v]-cy;
        if (a<-12 || a>172 || b>182) continue;
        bar(a-5,b-6,11,7,0);
        bar(a-4,b-6,9,1,3);
        for (let i=0;i<11;i++) {
          const h=(i*13+t*16)%48, bx=a+round(5*sin(i+h*.18)), by=b-h-8;
          if (i%3) sprite(bubble,bx,by);
          else dot(bx,by,3);
        }
        bar(a-10,b-62,20,10,0);
        sprite(airSign,a-8,b-60);
      }
      for (const j of jellies) {
        const a=round(j.x)-cx, b=round(j.y)-cy;
        if (a<-8 || a>168 || b<-12 || b>126) continue;
        for (let k=0;k<4;k++) {
          for (let m=0;m<7;m++) {
            dot(a-5+k*3+sin(m*.75+t*5+k),b+2+m,j.stun>0 ? 1 : 3);
          }
        }
        sprite(jelly,a-6,b-6);
        if (j.stun>0) {
          bar(a-5,b-2,11,2,1);
          bar(a-4,b-2,2,1,0);
          bar(a+2,b-2,2,1,0);
          dot(a+4,b-8,3);
          dot(a+6,b-10,2);
        } else if (distance(j) < 33) {
          bar(a-1,b-15,2,5,3);
          bar(a-1,b-9,2,2,3);
        }
      }
      for (const box of logs) {
        if (box.taken) continue;
        const a=box.x-cx, b=box.y-cy;
        if (box.seen) {
          sprite(log,a-5,b-5);
          sprite(note,a-4,b-17+round(sin(5*t)));
          if (time-box.lit<1) {
            const r=7+(reduced ? 1 : round(7*(1-time+box.lit)));
            for (const dx of [-1,1]) for (const dy of [-1,1]) {
              line(a+r*dx,b+r*dy,a+(r-3)*dx,b+r*dy,3);
              line(a+r*dx,b+r*dy,a+r*dx,b+(r-3)*dy,3);
            }
          }
        } else {
          const r=round(4+sin(4*t));
          for (let i=-r;i<=r;i++) {
            const w=abs(i)>1 ? 0 : 1;
            bar(a-w,b+i,w*2+1,1,3);
            bar(a+i,b-w,1,w*2+1,3);
          }
          // Close enough to retrieve but still buried. Show the pulse symbol.
          if (distance(box)<27) {
            sprite(['..3.....3..','.3..3.3..3.','3..3...3..3','3..3.3.3..3','3..3...3..3','.3..3.3..3.','..3.....3..'],a-5,b-22);
          }
        }
      }
    }

    function sonar(cx,cy,t) {
      for (const wave of [pulse,echo]) {
        if (!wave) continue;
        const r=(time-wave.start)*130;
        if (r>=wave.range) continue;
        const n=Math.ceil(r*6.3);
        for (let i=0;i<n;i++) {
          if (wave===echo && i%6>2) continue;
          const angle=i*2*Math.PI/n, dx=cos(angle), dy=sin(angle);
          if (r<wave.range*.75 || i%2) dot(wave.x-cx+dx*r,wave.y-cy+dy*r,3);
          if (r>6 && i%4===0) dot(wave.x-cx+dx*(r-4),wave.y-cy+dy*(r-4),2);
        }
      }
      if (target && distance(target)>26) {
        // A persistent needle helps after a missed turn. A ping adds a trail
        // that leads straight to the next recording, even if it's offscreen.
        const bearing = Math.atan2(target.y-y,target.x-x);
        const dx=cos(bearing), dy=sin(bearing);
        const u=x-cx+dx*25, v=y-cy+dy*25;
        if (pulse && time-pulse.start<4) {
          for (let i=31+(t*15)%7;i<distance(target)-9;i+=7) {
            const a=x-cx+dx*i, b=y-cy+dy*i;
            bar(a,b+2,2,1,0);
            bar(a,b,2,2,3);
          }
        }
        for (let i=-14;i<=14;i++) {
          for (let j=-14;j<=14;j++) {
            const along=i*dx+j*dy, across=abs(j*dx-i*dy);
            if ((along<=9 && across<=.62*along) || (along>7 && along<=13 && across<=2.5)) {
              const ink = (along<=7.5 && across<=.62*(along-2)) || (along>=6 && along<=11.5 && across<=1.5);
              dot(u-i,v-j,ink ? 3 : 0);
            }
          }
        }
      }
    }

    function draw(ctx) {
      if (end==='win') {
        reunion();
        show(ctx);
        return;
      }
      const t=reduced ? 0 : time;
      const cx=clamp(round(x)-80,0,width-160), cy=clamp(round(y)-62,0,130);
      const u=round(x)-cx, v=round(y)-cy;
      water(cx,cy,t);
      wreck(cx,cy);
      reef(cx,cy,t);
      const px=round(pup.x)-cx, py=round(pup.y)-cy+round(2*sin(3*t));
      sprite(calf,px-17,py-6,pup.x>x);
      if (flash>0) {
        const lift=reduced ? 0 : round(7*(1.25-flash));
        for (let i=0;i<total;i++) sprite(note,px-5*total+10*i,py-15-lift-i*2);
      }
      // Cone of light. Only lift darker water one shade.
      for (let i=11;i<54;i++) {
        const a=u+i*facing;
        if (a<0 || a>=160) break;
        const h=round(2+(i-11)/3);
        for (let b=Math.max(0,v-h);b<=Math.min(v+h,119);b++) {
          if ((a+b)%2 && pixels[b*160+a]<3) pixels[b*160+a]++;
        }
      }
      contacts(cx,cy,t);
      for (let i=0;i<5;i++) {
        const age=(t*21+7*i)%30;
        const a=u-facing*(13+round(age*.8)), b=v-round(age*.45+sin(i*2.2)*3);
        if (i%2) sprite(['.3.','323','.2.'],a,b);
        else dot(a,b,3);
      }
      sprite(sub,u-13,v-9,facing<0);
      const spin=round(3*sin(31*t));
      bar(u-facing*13,v-abs(spin),1,2*abs(spin)+1,0);
      if (flash>.75 && !reduced) {
        for (let i=0;i<10;i++) {
          const r=13+(1.25-flash)*40;
          dot(u+r*cos(i*.628),v+r*sin(i*.628),3);
        }
      }
      if (immunity>0 || refill || air<20) {
        const size=round(air*.22);
        bar(u-12,v-15,24,5,0);
        bar(u-11,v-14,size,3,refill ? 3 : 2);
      }
      sonar(cx,cy,t);
      show(ctx);
    }
    return {step, draw, stats};
  };
})();
