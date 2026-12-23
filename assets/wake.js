// Wake 64 • The Narrows. Metres along the course, lateral offsets in half-widths.
(() => {
  'use strict';
  const { abs, sin, floor, max, min, round } = Math;
  const ink = '#251838', cream = '#fff6cc', foam = '#ccfff2';
  const length = 2400;
  const course = [0, -.5, -.2, .53, .22, -.63, -.32, .6, .47, -.59, .05,
    .58, -.41, -.54, .64, -.12, -.64, .53, -.5, .42, -.24].map((x, i) =>
    ({ x, z: 64 + i * 112, ramp: i % 3 === 2 || i === 19 }));
  const clamp = (v, lo, hi) => max(lo, min(v, hi));
  const turn = z => (.54 * sin(z / 73) + .24 * sin(z / 44) + .26 * sin(z / 211 + .55)) *
    min(1, .43 + z / 1400, max(0, (length - z) / 190));
  const captains = [
    { start: 17, pace: 50, color: '#c4ec36' },
    { start: 43, pace: 55, color: '#9362f4' },
  ];
  const skies = [
    ['#422865', '#a04584', '#fc7769', '#ffbb68', '#ffe894'],
    ['#2a204e', '#613968', '#bd5885', '#ff8064', '#ffb869'],
    ['#141a46', '#393584', '#6875b5', '#7dc1ce', '#a2e7dc'],
    ['#181837', '#3c386c', '#736993', '#a5bbcf', '#dbe1de'],
  ];
  const seas = [
    ['#f79b72', '#9870a2', '#327cad', '#18649b', '#234b87'],
    ['#ff9577', '#bd6081', '#794584', '#493676', '#202852'],
    ['#a4e1e8', '#72c6d1', '#3275a0', '#174881', '#162450'],
    ['#97b3c9', '#686b9b', '#215683', '#194065', '#17163c'],
  ];

  // A cached panoramic print sits behind the projected water. Pan just a few
  // pixels with the heading so the horizon stays legible through tight turns.
  function panorama(stage) {
    const layer = document.createElement('canvas');
    layer.width = 380; layer.height = 100;
    const g = layer.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 95);
    skies[stage].forEach((c, i) => sky.addColorStop(i / 4, c));
    box(g, sky, 0, 0, 380, 100);
    for (let i = 0; i < 21; i++) box(g, '#ffcca9', i * 97 % 380, i * 53 % 26, 1, 1);
    const dusk = stage < 2, sy = [56,76,48,36][stage];
    const sun = g.createRadialGradient(208, sy, 20, 208, sy, 77);
    sun.addColorStop(0, dusk ? '#ffcc67' : '#9aeafe77'); sun.addColorStop(1, '#ff974000');
    box(g, sun, 121, 0, 175, 98);
    for (let i = -29; i <= 29; i++) {
      const w = round(Math.sqrt(859 - i * i));
      if (!dusk || i < 4 || i % 5) box(g, dusk ? (i < 4 ? '#fffaa8' : '#ffe381') : '#d9e8fdc9', 208 - w, sy + i, 2 * w, 1);
    }
    for (const [x, y, w] of [[28, 24, 82], [94, 41, 69], [212, 23, 84], [162, 58, 39], [280, 45, 76]]) {
      poly(g, dusk ? '#fa907f' : '#7e8db3', x, y, x + w*.5, y-4, x + w*.73, y-3, x+w, y, x+w*.4, y+2);
      box(g, dusk ? '#ffd795' : '#d2e0fa', x + w*.32, y+1, w*.53, 1);
    }
    for (let i = 0; i < 3; i++) {
      const x = 133 + i * 13, y = 23 + i * 8 - i*i*2;
      poly(g, ink, x-6,y-2, x-2,y-2, x,y, x+4,y-3, x+7,y-3, x,y+2);
    }
    poly(g, dusk ? '#b45876' : '#6e6793', 0,47, 103,53, 139,71, 161,65, 185,77, 199,81, 225,82, 259,61, 294,67, 380,43, 380,100, 0,100);
    poly(g, dusk ? '#794473' : '#4e4a81', 0,55, 90,42, 133,72, 170,78, 193,91, 237,88, 273,66, 380,61, 380,100, 0,100);
    if (stage === 0) houses(g);
    if (stage === 1) {
      // The crenellated tower on Signal Hill, framed by the Narrows.
      poly(g, '#623057', 0,29, 103,47, 175,86, 178,100, 0,100);
      poly(g, ink, 0,30, 43,51, 106,48, 140,81, 164,91, 161,100, 0,100);
      box(g, ink, 82,22,21,30); box(g, ink, 66,31,18,22);
      box(g, '#bd5460', 96,22,7,29);
      for (let i=0; i<4; i++) box(g, ink, 82+i*6,19,3,4);
      for (let i=0; i<3; i++) box(g, cream, 85+i*4,29,2,5);
      box(g, ink, 90,6,1,15);
      poly(g, '#f34346', 91,6, 108,9, 91,13);
    }
    if (stage === 2) {
      ice(g,87,96,1.45);
      ice(g,302,95,.91);
    } else {
      poly(g, '#4b2a5a', 230,95, 246,84, 257,82, 266,69, 302,61, 329,44, 380,33, 380,100, 230,100);
      poly(g, dusk ? '#a04b68' : '#677d9c', 246,84, 257,82, 266,69, 302,61, 329,44, 352,42, 310,66, 269,76, 261,87);
      poly(g, ink, 278,86, 327,59, 380,45, 380,100, 257,100);
      if (stage !== 1) beacon(g, stage === 3 ? 1.35 : 1);
    }
    if (!dusk) {
      const mist = g.createLinearGradient(0, 41, 0, 95);
      mist.addColorStop(0, '#bfdadc00'); mist.addColorStop(1, stage === 3 ? '#dceaffdf' : '#ccf5ff60');
      box(g, mist, 0,41,380,55);
    }
    return layer;
  }

  function houses(g) {
    poly(g, '#38234d', 0,30, 39,36, 71,53, 114,62, 159,81, 183,96, 0,99);
    // Jellybean Row, with the last light still on the windows.
    for (let i = 0; i < 8; i++) {
      const x = 9 + i*20, y = 49 + i*4;
      box(g, ink, x+13, y-11, 3, 9);
      box(g, ['#a8455c','#f88457','#3ba99e','#ec514e','#f5b858'][i%5], x, y, 19, 35);
      poly(g, ink, x-2,y+1, x+5,y-7, x+14,y-7, x+21,y+1);
      for (let j=0; j<6; j++) {
        const wx=x+3+6*(j%3), wy=y+5+floor(j/3)*10;
        box(g, ink, wx-1, wy-1, 5, 7); box(g, '#ffe382', wx, wy, 3, 5);
      }
    }
    poly(g, ink, 0,65, 130,86, 185,96, 185,100, 0,100);
  }

  function ice(g, x, y, s) {
    g.save(); g.translate(x,y); g.scale(s,s);
    poly(g, '#ddfcff', -65,0, -35,-22, -24,-51, 4,-54, 39,-22, 45,-11, 62,0);
    poly(g, '#77d8ec', -65,0, -35,-22, -24,-51, -13,-42, 4,-54, 4,-17, 29,-9, 62,0);
    poly(g, '#3b92c9', -65,0, -17,-32, -27,-7, 4,-17, 20,0);
    poly(g, '#93edff', -62,0, -26,-5, -24,-1, 30,-6, 61,0);
    g.restore();
  }

  function beacon(g, s) {
    g.save(); g.translate(291, 65); g.scale(s,s);
    poly(g, cream, -8,0, -4,-27, 4,-27, 8,0);
    poly(g, '#eb4543', -6,-9, -5,-18, 5,-18, 6,-9);
    poly(g, '#49254885', 1,-27, 4,-27, 8,0, 3,0);
    box(g, ink, -7,-28,14,2); box(g, ink, -5,-36,10,8); box(g, '#8187ab', -4,-35,6,6);
    poly(g, ink, -7,-36, 0,-42, 7,-36);
    box(g, ink, -1,-45,2,4); g.restore();
  }

  function ferry(g, x, y, s) {
    g.save(); g.translate(x,y); g.scale(s,s);
    poly(g, ink, -51,-16, 55,-16, 43,1, -47,1);
    poly(g, '#ec3840', -50,-15, 51,-15, 43,-3, -47,-3);
    box(g, ink, -36,-31,72,15); box(g, cream, -35,-30,70,14);
    box(g, '#be3847', -35,-25,70,3);
    for (let i=0;i<8;i++) box(g, ink, -33+i*9,-21,5,4);
    box(g, ink, -24,-42,10,12); box(g, '#ed3949', -23,-39,8,8);
    box(g, ink, 6,-40,25,10); box(g, cream, 7,-39,23,9);
    box(g, ink, 10,-37,18,4); box(g, ink, 17,-50,2,11);
    poly(g, '#ed3949', 17,-50, 2,-47, 17,-44);
    g.fillStyle=cream; g.font='bold 9px monospace';
    g.fillText('FINCH',-15,-6);
    box(g, foam,-53,1,96,1); box(g,'#ff8b8055',-48,4,65,2);
    g.restore();
  }

  function flare(g, x) {
    poly(g, '#fff89a52', x,21, 0,126, 0,53);
    poly(g, '#fffaa672', x,21, 0,104, 0,77);
    poly(g, '#fffdab', x,0, x+4,17, x+49,21, x+4,25, x,42, x-4,25, x-49,21, x-4,17);
    box(g, '#fff',x-5,16,10,10);
  }

  function poly(g, c, x, y, ...points) {
    g.fillStyle = c; g.beginPath(); g.moveTo(x, y);
    for (let i=0; i<points.length; i+=2) g.lineTo(points[i], points[i+1]);
    g.closePath(); g.fill();
  }
  function box(g, c, x, y, w, h) {
    g.fillStyle = c; g.fillRect(round(x), round(y), round(w), round(h));
  }

  function racer(g, x, y, size, color, roll, boosted, time, lift, kit=false) {
    const wash = boosted ? '#ffdf59' : foam;
    g.save(); g.translate(x, y); g.scale(size, size);
    poly(g, '#1112337d', -33,-7, 28,-11, 35,0, 0,5, -30,3);
    for (const side of [-1, 1]) {
      g.save(); g.scale(side, 1);
      poly(g, '#39bdd8', 10,-4, 33,-14, 49,-2, 83,14, 134,39, 79,39, 29,16);
      poly(g, wash, 8,-2, 25,-6, 68,9, 49,7, 99,35, 68,26, 87,39, 43,39);
      poly(g, '#72ebeb', 20,1, 47,12, 40,11, 75,38, 49,38);
      poly(g, wash, 4,-2, 14,4, 34,35, 8,35);
      for (let j = 0; j < 15; j++) {
        const phase = (time * (1.5 + j%3*.3) + j*.327) % 1;
        const dx = 23 + phase * (32 + j%6*9);
        const dy = phase * (phase * 45 - (18 + j%5*9));
        box(g, j%3 ? cream : foam, dx, dy-4, 1+j%4, 2);
      }
      g.restore();
    }
    g.translate(0, -lift); g.rotate(roll);
    poly(g, ink, -34,-6, -26,-21, -9,-35, 9,-35, 26,-21, 34,-6, 27,2, -27,2);
    poly(g, color, -32,-7, -24,-21, -8,-34, 8,-34, 24,-21, 32,-7);
    poly(g, '#fff8d0', -30,-7, -16,-26, -20,-7, 20,-7, 16,-26, 30,-7);
    poly(g, ink, -16,-12, -9,-29, -5,-31, 5,-31, 9,-29, 16,-12);
    poly(g, '#47689e', -12,-17, -7,-27, 5,-28, 10,-17);
    poly(g, '#9af6ec', -10,-21, -6,-27, 4,-27, -4,-23);
    if (kit) {
      // Kit's ears poke over the cockpit rim. The striped battery rides aft.
      poly(g, ink, -9,-18, -11,-40, -2,-33, 2,-33, 11,-40, 9,-18);
      poly(g, '#f3642b', -8,-20, -9,-36, -3,-31, 3,-31, 9,-36, 8,-20);
      poly(g, cream, -9,-29, -5,-24, 5,-24, 9,-29, 6,-19, -6,-19);
      box(g, ink, -6,-14,12,9); box(g, '#fcdc5b',-5,-13,10,7);
      poly(g, ink, -1,-13, -3,-9, 0,-9, -1,-6, 3,-11, 1,-11, 2,-13);
    }
    box(g, ink, -24,-17, 48,5);
    box(g, color, -25,-19, 50,4); box(g, cream, -25,-19, 50,1);
    box(g, '#ffae50', -25,-5, 50,2);
    for (const edge of [-1,1]) {
      const dx = edge*11;
      box(g, ink, dx-5,-9, 10,12); box(g, '#6f4a7c', dx-4,-8, 8,3);
      box(g, boosted ? '#ffe955' : '#59e6f6', dx-3,-3, 6,4);
      if (boosted) poly(g, '#ff972f', dx-5,1, dx+5,1, dx+edge*6,25);
      box(g, cream, dx-2,-2, 4, boosted ? 15 : 4);
    }
    g.restore();
  }

  function shadow(g, x, y, s, lift) {
    // Leave a spectral wake rather than a second opaque set of spray sprites.
    g.save(); g.translate(x,y); g.scale(s,s);
    poly(g, '#73fcff75', -22,-4, 20,-4, 58,36, 5,9, -59,36);
    g.translate(0,-lift);
    poly(g, '#63fff3cf', -34,-6, -8,-35, 8,-35, 34,-6, 26,2, -26,2);
    poly(g, '#234289b8', -30,-6, -7,-33, 7,-33, 30,-6, 25,0, -25,0);
    poly(g, '#c4ffff', -10,-18, -5,-29, 5,-29, 10,-18);
    box(g, '#83fffd', -23,-15,46,4);
    box(g, '#83fffd', -15,-6,30,2);
    poly(g, '#83fffd', -7,-49, 0,-45, 7,-49, 0,-40);
    g.restore();
  }

  function marker(g, x, y, scale, ramp, finish) {
    g.save(); g.translate(x,y); g.scale(scale, scale);
    if (ramp) {
      poly(g, ink, -68,1, -52,-35, 52,-35, 68,1);
      poly(g, '#ff8f20', -64,-1, -51,-32, 51,-32, 64,-1);
      poly(g, '#ffdf37', -54,-1, -42,-32, 42,-32, 54,-1);
      for (const dy of [-13, 0]) {
        poly(g, '#bb4821', -32,dy, 0,dy-16, 32,dy, 14,dy, 0,dy-6, -14,dy);
      }
    } else {
      const edge = finish ? 158 : 67;
      if (finish) {
        box(g, cream, -edge,-75,316,30);
        for (let j=0; j<21; j++) box(g, ink, -edge+j*15, -75+(j%2)*15,15,15);
      } else {
        box(g, '#68ff9966', -edge, -5, 2*edge, 6);
        poly(g, '#ffe75c', 0,-25, 9,-16, 0,-7, -9,-16);
        poly(g, cream, 0,-22, 5,-16, 0,-10, -5,-16);
      }
      for (const side of [-1,1]) {
        g.save(); g.translate(side*edge,0); g.scale(side,1);
        box(g, ink, -13,-4,26,6); box(g, ink, -2,-75,4,72);
        poly(g, ink, -2,-75, 32,-75, 21,-59, 31,-45, -2,-45);
        poly(g, '#71ff73', 0,-72, 26,-72, 17,-59, 25,-48, 0,-48);
        poly(g, ink, -11,-4, -8,-25, 8,-25, 11,-4);
        box(g, '#71ff73', -7,-14,14,10); box(g, cream, -6,-23,12,6);
        g.restore();
      }
    }
    g.restore();
  }

  // Spectator yachts are outside the buoy line, far enough out that they
  // disappear off the edge of the frame before the player catches up.
  function yacht(g, x, y, s) {
    g.save(); g.translate(x,y); g.scale(s,abs(s));
    poly(g, '#ffc68972', -30,3, 27,3, 8,9, -9,10);
    poly(g, ink, -36,-12, 42,-12, 24,0, -24,0);
    box(g, '#f36851', -30,-11,62,4);
    box(g, ink, -6,-93,3,83);
    poly(g, cream, -2,-91, 30,-18, -2,-18);
    poly(g, '#ffaa6c', -8,-77, -32,-18, -8,-18);
    poly(g, '#ff6646', -7,-92, -25,-89, -7,-83);
    g.restore();
  }

  // The fastest run in this tab becomes a ghost on the next start. At 10 Hz,
  // each sample needs three signed shorts. Even scraping the bank at 19 m/s
  // finishes in under 130 seconds. Only the current and best tapes survive.
  let bestTape;
  globalThis.HarbourWake = ({ sound, reduced }) => {
    let x=0, z=0, steer=0, speed=20, time=0, fuel=1, boost=0, jump=0, scrape=0;
    let next=0, hits=0, chain=0, points=0, end=null, message='', sky, water;
    const tape = new Int16Array(3*1301), ghost = bestTape;
    let frame=0, gap=0, lane=0, elevation=0;
    let airBoost=false, notice='', expires=0, stage=-1, previousSky;
    const beat = () => min(3, floor(z*4/length));
    const lift = () => sin(jump/.85*Math.PI);
    function bonus(label, value) {
      points += value;
      notice = label+' +'+value;
      expires = time+.82;
    }
    const fleet = captains.map(({ start, pace, color }, i) =>
      ({ z:start, pace, color, x:i ? .53 : -.54 }));
    const rank = () => 1 + fleet.filter(boat => boat.z > z).length;
    function step(dt, held, pressed) {
      if (end) return;
      time += dt;
      boost = max(0, boost-dt);
      jump = max(0, jump-dt);
      scrape = max(0, scrape-dt);
      if (pressed.a && jump && !airBoost) {
        airBoost = true;
        boost = 1.55;
        bonus('AIR BOOST', 300);
        sound('boost');
      } else if (pressed.a && !boost && fuel) {
        fuel--; boost = 1.55; sound('boost');
      }
      const target = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      steer += (target - steer) * 10 * dt;
      speed += ((boost ? 79 : 46) - speed) * dt * (boost ? 6 : 3);
      x += dt * (1.52*steer - turn(z) * .42 * (speed / 46) ** 2);
      if (abs(x) >= .96 && !jump) {
        if (!scrape) {
          sound('hit'); chain=0; speed=19; boost=0; scrape=.7;
        }
        speed = min(speed, 22);
      }
      x = clamp(x,-1,1);
      z += speed * dt;
      frame++;
      if (frame % 6 === 0 || z >= length) {
        const index = 3*Math.ceil(frame/6);
        tape[index] = round(z*10);
        tape[index+1] = round(x*1000);
        tape[index+2] = round(lift()*100);
      }
      if (ghost && frame < ghost.frames) {
        const start = floor(frame/6)*6;
        const i = 3*(start/6), mix = (frame-start)/min(6,ghost.frames-start);
        const data = ghost.tape;
        gap = (data[i]*(1-mix)+data[i+3]*mix)/10-z;
        lane = (data[i+1]*(1-mix)+data[i+4]*mix)/1000;
        elevation = (data[i+2]*(1-mix)+data[i+5]*mix)/100;
      }
      for (const [i, boat] of fleet.entries()) {
        boat.z += boat.pace * dt;
        boat.x = (i ? .53 : -.54) + .15 * sin(time*1.6 + i*Math.PI);
      }
      const gate = course[next];
      if (gate && z >= gate.z) {
        next++;
        if (abs(x-gate.x) <= .43) {
          hits++; chain++; fuel=min(3,fuel+1);
          const centre = abs(x-gate.x) <= .12, multiplier = min(4,chain);
          const label = centre ? 'PERFECT' : gate.ramp ? 'RAMP' : 'GATE';
          bonus(label+' ×'+multiplier, ((gate.ramp ? 200 : 100)+(centre ? 75 : 0))*multiplier);
          if (gate.ramp) { jump = .85; airBoost = false; }
          sound(gate.ramp ? 'jump' : 'pick');
        } else chain=0;
      }
      if (z >= length) {
        if (!bestTape || frame < bestTape.frames) bestTape = {tape,frames:frame};
        const won = rank() === 1;
        end = won ? 'win' : 'loss';
        points += won ? 1500 + max(0, round((48-time)*100)) : 0;
        message = time.toFixed(1) + ' s · ' + hits + '/' +
          course.length + ' gates & ramps. ' + (won ? 'Kit relit the beacon!' : 'Try a free midair boost.');
        sound(won ? 'clear' : 'hit');
      }
    }

    function draw(g) {
      if (stage !== beat()) {
        stage = beat();
        previousSky = reduced ? null : sky;
        sky = panorama(stage);
        // Keep the water colour fixed to the screen. Tying it to moving
        // strips would make each boundary flicker at race speed.
        water = g.createLinearGradient(0, 95, 0, 220);
        [0,.16,.33,.58,1].forEach((pos,i) => water.addColorStop(pos,seas[stage][i]));
      }
      const bend = turn(z + 40);
      const sun = 178 + round(15*bend-6*x);
      const horizon = 82;
      const project = d => {
        const s = 24/(24+d);
        return { s, y:horizon+s*123, cx:160-.76*x*s*156 + bend*82*(1-s)**2 };
      };
      g.drawImage(sky, sun-208, 0);
      const section = z-stage*length/4;
      if (previousSky) {
        g.save(); g.globalAlpha = max(0,1-section/86);
        g.drawImage(previousSky,sun-208,0);
        g.restore();
        if (section>=86) previousSky=null;
      }
      // World-locked strips narrow toward the horizon. Small specular facets
      // run with the course so their motion tracks the boat's ground speed.
      const first = floor(z/6);
      let far = project((first+36)*6-z);
      for (let i=first+35; i>=first-1; i--) {
        const d = max(-6,i*6-z), p = project(d);
        const y=floor(p.y), top=floor(far.y), h=y-top;
        if (h>0) {
          const l = p.cx-170*p.s, r=p.cx+170*p.s;
          const fl = far.cx-170*far.s, fr = far.cx+170*far.s;
          box(g, stage<2 ? (i%2 ? '#443462' : '#48396f') : (i%2 ? '#263b60' : '#284169'), 0,top,320,h);
          // Broken reflections of the houses and the light on the outer bay.
          for (let j = 0; j < 6; j++) {
            const dx = (i*93+j*81)%310;
            const hue = stage<2 && dx < 110 && j%2 ? '#f9736877' : '#aa8cc477';
            box(g, hue, dx, top + h*(j/6), 6+floor(h*.6), 1);
          }
          poly(g, water, fl,top-1, fr,top-1, r,y+1, l,y+1);
          for (const side of [-1,1]) {
            const edge=side===1 ? r : l, fEdge=side===1 ? fr : fl;
            const w=side*p.s*19, wFar=side*far.s*19;
            poly(g, i%2 ? '#fe735b' : cream,
              fEdge,top-1, fEdge+wFar,top-1, edge+w,y, edge,y);
            poly(g, '#4bd6df', fEdge,top, fEdge-wFar,top, edge-w,y, edge,y+1);
          }
          for (let j=0; j<8; j++) {
            const dx = far.cx + far.s * ((i*139+j*97)%288-144);
            const dy = top + h*((i*53+j*17)%41)/41;
            const len = far.s * (8+j*3);
            const glint = abs(dx-sun) < 9+p.s*39;
            poly(g, glint ? (j%2 ? cream : stage<2 ? '#ffbd6c' : '#a3e3ff') : j%3 ? '#6eeada85' : '#110d4b57',
              dx-len,dy, dx+len*.85,dy-1, dx+len,dy, dx,dy+max(1,h*.15));
          }
        }
        far=p;
      }
      for (let i=floor(z/64)+2; stage<3 && i>=floor(z/64); i--) {
        const d = i*64+30-z;
        if (d<0 || d>158) continue;
        const p=project(d), side=i%2 ? 1 : -1;
        const dx = p.cx+side*296*p.s;
        if (stage===0 && i>0) yacht(g,dx,p.y,side*p.s);
        if (stage===1) {
          g.save(); g.translate(dx,p.y); g.scale(side*p.s,p.s);
          poly(g, ink, -64,0, -42,-45, 14,-88, 36,-139, 167,-160, 196,0);
          poly(g, '#9e476e', -64,0, -42,-45, 14,-88, -29,-35);
          poly(g, '#663064', -39,0, 44,-119, 16,-25, 100,-32, 34,0);
          g.restore();
        }
        if (stage===2) ice(g,dx,p.y,p.s*(1+i%3*.3));
      }
      if (!stage && z<245) ferry(g, 64-z*.5, 110+z*.13, .75+z*.002);
      if (stage===3) {
        // The fog closes in on Finch. The final frame stays lit on victory.
        const scale = .42+section*.00085;
        ferry(g,53,95+section*.022,scale);
        if (end!=='win') {
          poly(g, '#b6d8eb61', 0,69, 73,81, 155,84, 36,86, 167,98, 0,99);
          poly(g, '#b6d8eb61', 320,75, 212,79, 274,83, 180,89, 320,91);
        }
        if (end==='win') flare(g,sun+83);
      }
      // Draw objects back-to-front, including boats as they cross a gate.
      const objects = fleet.filter(boat => boat.z-z > -5 && boat.z-z < 218);
      for (let i=next; i<course.length && course[i].z-z<218; i++) objects.push(course[i]);
      if (length-z < 218) objects.push({ z:length, x:0, finish:true });
      objects.sort((a,b) => b.z-a.z);
      for (const obj of objects) {
        const p = project(obj.z-z);
        const dx = p.cx + obj.x * 156*p.s;
        if (obj.color) racer(g, dx, p.y, p.s*.88, obj.color, 0, false, time, 0);
        else marker(g, dx, p.y, p.s, obj.ramp, obj.finish);
      }
      if (ghost && frame < ghost.frames && gap > -3 && gap < 218 && frame>60) {
        const p = project(gap);
        shadow(g,p.cx+lane*156*p.s,p.y,p.s*.88,elevation*(reduced ? 9 : 40));
      }
      const bob = reduced ? 0 : sin(time*16)*1.3;
      racer(g, 160+x*.24*156, 205+bob, 1+lift()*.1, '#ff3838',
        reduced ? 0 : .16*steer-.04*bend, boost, time, lift()*(reduced ? 9 : 40), true);
      if (scrape) box(g, '#ff8d59', x>0 ? 314 : 0, 99, 6, 141);
      if (!end && expires>time) {
        box(g, ink,101,7,118,18);
        box(g, '#f8bf58',101,7,3,18);
        g.fillStyle=cream;
        g.font='bold 11px monospace';
        g.fillText(notice,109,20);
      }
    }
    function stats() {
      const place = ['','1st','2nd','3rd'][rank()];
      return {
        score: floor(min(z,length))+points, end, message, beat: beat(),
        ghost: ghost && (!frame ? (ghost.frames/60).toFixed(1)+' s to beat' :
          frame>=ghost.frames ? 'finished' : abs(gap)<1 ? 'level' : round(abs(gap))+' m '+(gap>0?'ahead':'behind')),
        status: place + ' · ' + max(0,Math.ceil(length-z)) + 'm · Boost ×' + fuel,
      };
    }
    return { step, draw, stats };
  };
})();
