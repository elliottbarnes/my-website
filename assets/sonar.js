// Deep Signal. All the art and collision geometry live on the same 160 × 120 grid.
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
    '.........0000..........',
    '.........0330..........',
    '.........020...........',
    '.......0000000.........',
    '......033333320000.....',
    '..00000303030333330....',
    '..033333333330000330...',
    '...023322333000330330..',
    '02.0031303320000330300.',
    '00023313033200000003030',
    '02022333333301000003030',
    '01.0012222222011102200.',
    '...02111222122000210...',
    '..02200011111111100....',
    '..000..0000000000......',
    '........01....10.......',
    '......000000000000.....'
  ];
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
    let pulse, target, end=null, message='', immunity=0, refill=false, flash=0;
    const distance = obj => Math.hypot(x-obj.x,y-obj.y);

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

      if (pressed.a && (!pulse || time-pulse.start > .8)) {
        pulse = {x, y, start:time};
        sound('ping');
      }
      for (const j of jellies) {
        j.stun -= dt;
        j.y = j.home + 12*sin(1.7*j.x + time*1.5);
      }
      if (pulse && time-pulse.start < .74) {
        const radius = (time-pulse.start)*130;
        const reached = obj => Math.hypot(pulse.x-obj.x,pulse.y-obj.y) <= radius;
        for (const box of logs) if (reached(box)) box.seen = true;
        for (const j of jellies) if (reached(j)) j.stun = 1;
      }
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
          flash = .5;
          sound('pick');
          if (total === logs.length) {
            end = 'win';
            score += Math.max(0, 900 - round(time*10)) + round(air);
            message = 'All four logs recovered in ' + time.toFixed(1) + 's with ' + Math.ceil(air) + '% air.';
          }
        } else if (!target || distance(box) < distance(target)) target = box;
      }
    }

    function stats() {
      return {score, status:'Logs '+total+'/4 · Air '+Math.ceil(air)+'%', end, message};
    }

    // A distant humpback with a swept tail, ventral pleats and long flippers.
    function whale(X,Y,t) {
      if (Y < -25 || X < -76) return;
      for (let i=0; i<68; i++) {
        const center = Y + 5*sin(i*.06) - (i>44 ? (i-44)*.22*sin(t*1.8) : 0);
        const thickness = round(10*Math.sqrt(1-((i-34)/34)**2) * (i<21 ? 1 : 1-(i-21)*.019));
        const bottom = round(center)+thickness;
        bar(X+i,round(center)-thickness,1,thickness*2+1,1);
        if (i>1 && i<39) {
          dot(X+i,bottom,1);
          if (i%4) dot(X+i,bottom-1,2);
          if (i>3 && i<19 && i%4!==1) dot(X+i,bottom-2,2);
        }
        if (i>46 && i<54) line(X+i,center-2,X+54,center-7,1);
        if (i>57) {
          line(X+i,center,X+74,center-7,1);
          line(X+i,center,X+72,center+5,1);
        }
      }
      for (let k=0;k<8;k++) line(X+19+k,Y+9,X+30,Y+22+sin(t)*2,1);
      line(X+1,Y+1,X+13,Y+6,2);
      dot(X+15,Y+5,0);
      dot(X+14,Y+5,3);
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
      whale(82 - (cx>>1) - round((t*4)%390),25 - round(cy*.65) + round(2*sin(t)),t);
      for (let i=0; i<47; i++) {
        const a = (i*71 + 320 - (cx>>1) + t*2)%160;
        const b = (i*29 + 480 - (cy>>1) - (t*3)%120)%120;
        dot(a,b,b+cy>88 ? 2 : 3);
      }
      for (let i=0; i<6; i++) {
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
        if (j.stun>0) bar(a-5,b-2,11,2,1);
      }
      for (const box of logs) {
        if (box.taken) continue;
        const a=box.x-cx, b=box.y-cy;
        if (box.seen) {
          sprite(log,a-5,b-5);
          const lift=round(sin(5*t));
          for (let i=0;i<4;i++) bar(a-3+i,b-12+i+lift,7-2*i,1,3);
        } else {
          const r=round(3+sin(4*t));
          bar(a-r,b,2*r+1,1,3);
          bar(a,b-r,1,2*r+1,3);
        }
      }
    }

    function sonar(cx,cy) {
      if (!pulse) return;
      const age = time-pulse.start;
      if (age<.74) {
        const r=age*130, n=Math.ceil(r*6.3);
        for (let i=0;i<n;i++) {
          const angle = i*2*Math.PI/n;
          if (r<70 || i%2) dot(pulse.x-cx + cos(angle)*r, pulse.y-cy + sin(angle)*r,3);
        }
      }
      if (target && age < 6 && distance(target)>24) {
        // The needle follows the nearest remaining log, including offscreen ones.
        const bearing = Math.atan2(target.y-y,target.x-x);
        const dx=cos(bearing), dy=sin(bearing);
        const u=x-cx+dx*22, v=y-cy+dy*22;
        for (let i=-10;i<=10;i++) {
          for (let j=-10;j<=10;j++) {
            const along=i*dx+j*dy, across=abs(j*dx-i*dy);
            if (along <= 8 && across <= .65*along) {
              dot(u-i,v-j,along <= 6.5 && across <= .65*(along-2) ? 3 : 0);
            }
          }
        }
      }
    }

    function draw(ctx) {
      const t=reduced ? 0 : time;
      const cx=clamp(round(x)-80,0,width-160), cy=clamp(round(y)-62,0,130);
      const u=round(x)-cx, v=round(y)-cy;
      water(cx,cy,t);
      wreck(cx,cy);
      reef(cx,cy,t);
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
      sprite(sub,u-11,v-9,facing<0);
      const spin=round(3*sin(31*t));
      bar(u-facing*11,v-abs(spin),1,2*abs(spin)+1,0);
      if (flash>0) {
        for (let i=0;i<10;i++) {
          const r=11+(.5-flash)*40;
          dot(u+r*cos(i*.628),v+r*sin(i*.628),3);
        }
      }
      if (immunity>0 || refill || air<20) {
        const size=round(air*.22);
        bar(u-12,v-15,24,5,0);
        bar(u-11,v-14,size,3,refill ? 3 : 2);
      }
      sonar(cx,cy);
      show(ctx);
    }
    return {step, draw, stats};
  };
})();
