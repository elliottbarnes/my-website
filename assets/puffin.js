// Puffin Peak · St. John's, from the sea stacks to the light.
(() => {
  const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
  const { sin, cos, PI } = Math;
  const ink = '#1c2445', cream = '#fffcdf', red = '#ef3a43';

  // Gap before the stack, playable width, grass level and landmark.
  // Each headland introduces a longer glide before the next checkpoint.
  const course = [
    [0, 157, 168, 'start'], [46, 124, 150], [65, 108, 136], [97, 98, 163],
    [72, 96, 137], [108, 152, 181, 'flag'],
    [148, 126, 125, 'lift'], [87, 86, 141], [108, 90, 166], [82, 96, 143],
    [112, 144, 183, 'flag'], [155, 110, 121, 'lift'], [96, 67, 128],
    [89, 77, 133], [122, 77, 168], [147, 100, 109, 'lift'],
    [109, 138, 156, 'flag'], [113, 82, 180], [159, 99, 119, 'lift'],
    [82, 74, 102], [116, 178, 125, 'light'],
  ];

  function layout() {
    let right = -16;
    const fish = [], currents = [], stacks = [];
    for (const [gap, width, y, kind] of course) {
      if (gap) {
        const takeoff = right - 18, top = stacks.at(-1).y;
        for (const [dx, dy] of [[22, 54], [52, 71], [82, 62]]) {
          fish.push({ x: takeoff + dx, y: top - dy });
        }
        if (kind === 'lift') {
          currents.push({ x: right + 46, y: top - 108 });
          fish.push({ x: takeoff + 108, y: top - 95 }, { x: takeoff + 137, y: top - 102 });
        }
      }
      const x = right + gap;
      right = x + width;
      stacks.push({ x, right, y, width, kind });
    }
    return { stacks, currents, fish };
  }

  globalThis.HarbourPuffin = ({ sound, reduced, stamp }) => {
    const { stacks, currents, fish } = layout();
    const finish = stacks.at(-1).x + 93;
    let checkpoint = 0, grounded = stacks[0], time = 0, camera = 0;
    let x = 57, y = grounded.y, vx = 0, vy = 0, facing = 1;
    let buffered = 0, grace = 0, land = 0, respawn = 0;
    let gliding = false, lifting = false, caught = 0, lives = 3, end = null;
    const sparks = [];

    function burst(cx, cy, color) {
      if (reduced) return;
      for (let i = 0; i < 7; i++) {
        sparks.push({ x: cx, y: cy, vx: cos(i * 2.7) * 49, vy: -58 + 36 * sin(i * 2.7), age: 0, color });
      }
    }

    function step(dt, held, pressed) {
      if (end) return;
      time += dt;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 216 * dt;
        s.age += dt;
        if (s.age > 0.38) sparks.splice(i, 1);
      }
      if (respawn > 0) {
        respawn -= dt;
        if (respawn <= 0) {
          grounded = stacks[checkpoint];
          x = grounded.x + 73;
          y = grounded.y;
          camera = Math.max(0, x - 91);
          vx = vy = buffered = grace = 0;
          facing = 1;
        }
        return;
      }
      // Briefly remember a press before touchdown and forgive a late takeoff.
      buffered = pressed.a ? 0.13 : Math.max(0, buffered - dt);
      grace = grounded ? 0.1 : Math.max(0, grace - dt);
      land = Math.max(0, land - dt);
      const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      if (dir) facing = dir;
      const accel = (grounded ? 1020 : 700) * dt;
      vx += clamp(dir * 120 - vx, -accel, accel);
      if (buffered && grace) {
        vy = -260;
        grace = buffered = land = 0;
        grounded = null;
        burst(x, y, cream);
        sound('jump');
      }
      x = clamp(x + vx * dt, 12, finish + 54);
      if (grounded && (x < grounded.x - 4 || x > grounded.right + 4)) grounded = null;

      const wind = !grounded && held.a && currents.find(c => x > c.x && x < c.x + 46 && y > c.y);
      if (wind && !lifting) sound('boost');
      lifting = Boolean(wind);
      gliding = !grounded && Boolean(held.a) && (vy >= 0 || lifting);
      if (!grounded) {
        const last = y;
        vy = wind ? -98 : Math.min(vy + 610 * dt, gliding ? 66 : 355);
        y += vy * dt;
        if (vy >= 0) {
          grounded = stacks.find(s => x >= s.x - 4 && x <= s.right + 4 && last <= s.y && y >= s.y);
          if (grounded) {
            y = grounded.y;
            vy = 0;
            land = 0.13;
            gliding = false;
            burst(x, y, '#deff84');
            if (grounded.kind === 'flag' && stacks.indexOf(grounded) > checkpoint) {
              checkpoint = stacks.indexOf(grounded);
              burst(grounded.x + 31, y - 41, '#ffe554');
              sound('clear');
            }
          }
        }
      }

      for (const f of fish) {
        if (f.taken || Math.abs(x - f.x) > 17 || Math.abs(y - 17 - f.y) > 18) continue;
        f.taken = true;
        caught++;
        burst(f.x, f.y, '#fff182');
        sound('pick');
      }
      if (y >= 226) {
        lives--;
        sound('hit');
        burst(x, 226, '#b0ffff');
        if (!lives) end = 'loss';
        else respawn = 0.58;
      }
      if (grounded === stacks.at(-1) && x >= finish) {
        end = 'win';
        sound('clear');
      }
      camera = clamp(x - 91, 0, stacks.at(-1).right - 320);
    }

    function stats() {
      return {
        score: caught * 10 + (end === 'win' ? lives * 100 : 0),
        status: `${caught}/${fish.length} fish · ${lives} ${lives === 1 ? 'life' : 'lives'}`,
        end,
        message: end === 'win' ? `Light reached! ${caught} fish, plus 100 per life left.`
          : end === 'loss' ? (checkpoint ? 'Hold Jump through the rising wind to soar.'
            : 'Jump near the edge and hold to glide.') : '',
      };
    }

    function draw(ctx) {
      const t = reduced ? 0 : time;
      const scroll = Math.round(camera);
      ctx.save();
      coast(ctx, scroll, t);
      ctx.translate(-scroll, 0);
      for (const wind of currents) {
        if (wind.x - scroll > 320 || wind.x - scroll < -50) continue;
        updraft(ctx, wind, t);
      }
      for (const [i, s] of stacks.entries()) {
        if (s.x - scroll > 332 || s.right - scroll < -12) continue;
        island(ctx, s, i, i <= checkpoint, t, end === 'win', stamp);
        if (x >= s.x && x <= s.right && y <= s.y) {
          oval(ctx, x, s.y + 1, 13 - Math.min(8, (s.y - y) / 10), 3, '#30645299');
        }
      }
      for (const f of fish) {
        if (f.taken || f.x - scroll > 332 || f.x - scroll < -14) continue;
        capelin(ctx, f.x, f.y, t);
      }
      if (!respawn && lives) {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.scale(facing, 1);
        bird(ctx, t, !!grounded, gliding, vy, Math.abs(vx) > 10, reduced ? 0 : land);
        ctx.restore();
      }
      for (const s of sparks) {
        const size = 3 - 6 * s.age;
        oval(ctx, s.x, s.y, size, size, s.color);
      }
      ctx.restore();
    }
    return { step, draw, stats };
  };

  function poly(c, fill, ...points) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.fill();
  }
  function oval(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 2 * PI);
    c.fill();
  }
  function rect(c, x, y, w, h, fill) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  }
  function wash(c, top, bottom, a, b) {
    const gradient = c.createLinearGradient(0, top, 0, bottom);
    gradient.addColorStop(0, a);
    gradient.addColorStop(1, b);
    rect(c, 0, top, 320, bottom - top, gradient);
  }

  function coast(c, scroll, t) {
    wash(c, 0, 143, '#2176e0', '#99ffed');
    oval(c, 65, 42, 29, 29, '#ffffbf32');
    oval(c, 65, 42, 22, 22, '#fff7ac');
    for (let i = 0; i < 5; i++) {
      const x = (i * 107 + 570 - scroll * 0.11 + t * 2) % 505 - 75;
      const y = [59, 83, 48, 78, 39][i];
      const w = 24 + (i % 3) * 8;
      oval(c, x, y, w + 18, 5, '#c2ecff');
      oval(c, x - 13, y - 5, 12, 10, cream);
      oval(c, x + 6, y - 8, w * 0.46, w * 0.41, cream);
      oval(c, x + 22, y - 4, 14, 7, cream);
      oval(c, x, y, w + 9, 3, cream);
    }
    for (let i = 0; i < 4; i++) {
      const x = 149 + i * 16 + 9 * sin(t * 0.4 + i);
      const y = 30 + 9 * sin(1.2 * i + t * 0.6);
      const wing = -2 - 2 * cos(t * 4 + i);
      poly(c, '#315790', x - 6, y + wing, x, y, x + 6, y + wing, x, y + 2);
    }
    wash(c, 143, 240, '#38dfea', '#1246aa');
    for (let i = 0; i < 4; i++) {
      const x = (i * 172 + 1028 - scroll * 0.21) % 688 - 165;
      if (x < -164 || x > 342) continue;
      const y = 110 + 16 * sin(i * 2.2);
      poly(c, '#5887bd', x - 17, 145, x + 21, y + 9, x + 54, y + 5, x + 66, y - 7,
        x + 100, y - 11, x + 112, y + 22, x + 151, 145);
      poly(c, '#76b9d8', x + 16, 144, x + 56, y + 5, x + 69, y - 7, x + 99, y - 11, x + 81, 144);
      poly(c, '#2a91a1', x - 21, 149, x + 38, y + 14, x + 104, y + 2, x + 113, y + 19, x + 163, 149);
      poly(c, '#91db8e', x + 15, y + 23, x + 51, y + 8, x + 104, y + 2, x + 61, y + 17);
      poly(c, '#4db4b6', x + 6, 144, x + 57, y + 19, x + 111, y + 12, x + 92, 144);
      for (let j = 0; j < 5; j++) {
        const tx = x + 100 + j * 6, ty = y + 6 + 6 * j;
        poly(c, '#25748b', tx - 6, ty, tx, ty - 13, tx + 7, ty);
      }
      if (i % 2 === 0) {
        c.save();
        c.translate(x + 88, y + 6);
        c.scale(0.51, 0.51);
        beacon(c);
        c.restore();
      }
      for (let j = 0; j < 6; j++) {
        const bx = x + 18 + j * 12, by = y + 14 - 2 * j;
        rect(c, bx, by, 11, 10, ['#ffb665', '#ff826a', '#e0f9da'][j % 3]);
        poly(c, '#355088', bx - 2, by, bx + 5, by - 5, bx + 13, by);
        rect(c, bx + 4, by + 4, 3, 6, '#3e7196');
      }
      oval(c, x + 63, 149, 87, 1.6, '#bafffa');
    }
    for (let i = 0; i < 39; i++) {
      const x = (1330 + i * 79 - scroll * 0.34 + 5 * sin(t * 2 + i)) % 347 - 18;
      const y = 154 + (i * 31) % 83;
      rect(c, x, y, 2 + i % 17, 1 + i % 2, i % 3 ? '#88eeffae' : '#f4ffee');
    }
    oval(c, 160, 242 + 2 * sin(t), 229, 17, '#8fffee');
    oval(c, 160, 244 + 2 * sin(t), 218, 15, '#2096da');
  }

  function beacon(c) {
    poly(c, cream, -18, 0, -10, -64, 10, -64, 18, 0);
    poly(c, '#afd7e6', 4, -64, 10, -64, 18, 0, 6, 0);
    poly(c, red, -15, -24, -13, -42, 13, -42, 15, -24);
    rect(c, -4, -14, 8, 14, ink);
    rect(c, -2, -55, 4, 7, ink);
    rect(c, -14, -66, 28, 5, ink);
    rect(c, -9, -78, 18, 12, '#fff247');
    rect(c, -1, -78, 2, 12, ink);
    poly(c, red, -15, -78, 0, -89, 15, -78);
    oval(c, 0, -89, 2, 2, ink);
  }

  function island(c, s, i, saved, t, home, stamp) {
    c.save();
    c.translate(s.x, s.y);
    const w = s.width, depth = 241 - s.y;
    oval(c, w / 2, 229 - s.y, w / 2 + 11, 5 + sin(3 * t), '#cdfff9');
    poly(c, '#25264c', 1, 3, w - 1, 3, w - 9, depth, 9, depth);
    const num = Math.ceil(w / 24);
    for (let j = 0; j < num; j++) {
      const a = j * w / num + 2, b = (j + 1) * w / num - 1;
      const offset = (j + i) % 3, h = depth - offset * 10;
      poly(c, ['#48447a', '#545389', '#3b396b'][offset],
        a, 8, b, 8, b - 5, h * 0.74, a + 8, h, a + 3, h * 0.69);
      poly(c, '#7372a1', a, 14, a + 7, 20, a + 3, h * 0.69);
      poly(c, '#302e5a', b, 23, b - 5, h * 0.74, a + 9, h - 12);
      poly(c, '#1b6558', a - 5, 6, b + 3, 6, b - 4, 16, a + 3, 23 - offset * 4);
      poly(c, '#64bf38', a - 4, 7, b + 4, 7, b - 5, 12, a + 4, 17 - offset * 3);
    }
    oval(c, w / 2, 3, w / 2 + 4, 10, '#48ad40');
    oval(c, w / 2, 0, w / 2 + 3, 10, '#bcf240');
    poly(c, '#8ddc35', 4, 2, w * 0.4, 0, w * 0.32, 4, w * 0.77, 2, w - 10, 6, w * 0.4, 10);
    if (s.kind === 'light') {
      c.save();
      c.translate(w - 42, -4);
      if (home) {
        poly(c, '#fff69080', 0, -73, -270, -113, -270, -32);
        oval(c, 0, -73, 19, 19, '#fff49c99');
      }
      beacon(c);
      // A small welcoming party waits at the light.
      c.translate(-6, home ? -9 : 6);
      c.scale(-0.55, 0.55);
      bird(c, t, !home, home, 0, false, 0);
      c.restore();
    }
    if (s.kind === 'start') {
      rect(c, 118, -26, 5, 23, '#915539');
      poly(c, '#a75335', 103, -34, 129, -34, 141, -25, 129, -16, 103, -16);
      poly(c, '#ed9532', 103, -35, 129, -35, 141, -27, 129, -19, 103, -19);
      poly(c, cream, 109, -29, 124, -29, 124, -33, 134, -27, 124, -21, 124, -25, 109, -25);
    }
    if (s.kind === 'flag' || s.kind === 'start') {
      // Carry the eight bytes from Pixel Press onto the course pennants.
      rect(c, 29, -59, 3, 57, ink);
      oval(c, 30.5, -60, 3, 3, '#ffdd5b');
      const cloth = saved ? '#db244c' : cream;
      poly(c, cloth, 32, -58, 66, -58, 61 + 2*sin(t*5), -47, 66, -36, 32, -36);
      if (stamp) {
        for (let row=0; row<8; row++) for (let bit=0; bit<8; bit++) {
          if (stamp[row] & (128 >> bit)) rect(c, 37+bit*2, -55+row*2, 2, 2, saved ? cream : ink);
        }
      } else oval(c, 45, -47, 5, 5, saved ? cream : red);
    }
    for (let k = 0; k < 6; k++) {
      const x = 10 + ((k * 31 + i * 13) % (w - 20));
      const y = k % 2 ? -5 : 7;
      poly(c, '#38944b', x - 5, y - 5, x, y - 2, x + 4, y - 8, x + 2, y + 1, x, y + 1);
      if (k % 3) continue;
      const fill = k ? '#ff81be' : cream;
      for (let j = 0; j < 5; j++) oval(c, x + cos(j * 1.26) * 2.6, y - 7 + sin(j * 1.26) * 2.6, 2, 2, fill);
      oval(c, x, y - 7, 2, 2, '#ff9b24');
    }
    c.restore();
  }

  function updraft(c, wind, t) {
    const { x, y } = wind;
    const glow = c.createLinearGradient(0, y, 0, 226);
    glow.addColorStop(0, '#fffbd900');
    glow.addColorStop(1, '#bfffc9d9');
    rect(c, x, y, 46, 226 - y, glow);
    for (let i = 0; i < 4; i++) {
      const bottom = 223 - ((t * 69 + i * 32) % 128);
      const p = x + 24 + 8 * sin(i + 2 * t);
      poly(c, '#fffedd', p - 14, bottom, p, bottom - 12, p + 14, bottom, p, bottom - 6);
    }
    for (let i = 0; i < 8; i++) {
      const h = 227 - ((t * 89 + i * 18) % 144);
      const p = x + 21 + 20 * cos(i * 4 + t * 4);
      oval(c, p, h, 3, 1.6, '#caff47');
    }
  }

  function capelin(c, x, y, t) {
    c.save();
    c.translate(x, y + 2 * sin(x + t * 4));
    c.rotate(-0.22 + 0.1 * cos(x + t * 5));
    poly(c, '#984123', -4, 0, -11, -6, -11, 6);
    poly(c, '#ffbd1c', -4, 0, -10, -4, -10, 4);
    oval(c, 1, 0, 8, 6.5, '#984123');
    oval(c, 1, -0.5, 6.6, 5, '#ffba17');
    oval(c, 1, -2, 5.8, 2.8, '#ffef57');
    oval(c, 4, -1, 1.5, 1.8, ink);
    oval(c, -1, -3, 2.4, 1, cream);
    if (sin(t * 6 + x) > 0.52) {
      poly(c, cream, 6, -16, 7, -11, 11, -10, 7, -9, 6, -4, 5, -9, 1, -10, 5, -11);
    }
    c.restore();
  }

  function bird(c, t, grounded, glide, vy, running, land) {
    const stride = grounded && running ? sin(t * 20) : 0;
    for (const side of [-1, 1]) {
      oval(c, side * (5 + stride * 3), (grounded ? -1 : -3) + side * stride * 2, 6, 2.8, '#b44124');
      oval(c, side * (5 + stride * 3), (grounded ? -2 : -4) + side * stride * 2, 5, 2, '#ff9331');
    }
    const stretch = 1 - land * 1.35 + (grounded ? 0.045 * Math.abs(stride) + 0.025 * sin(t * 4) : 0);
    c.scale(1 / stretch, stretch);
    c.rotate(grounded ? 0.07 * Math.abs(stride) : clamp(vy * 0.0009, -0.17, 0.22));
    // Scarf, tail and breast.
    const lift = running ? 5 : 1;
    poly(c, '#bc2541', -4, -19, -18, -19 - lift, -29, -16 - lift + 3 * sin(10 * t),
      -24, -12 - lift, -26, -9 - lift, -15, -13 - lift, -5, -13);
    poly(c, ink, -8, -11, -22, -14, -17, -6, -6, -4);
    oval(c, -2, -13, 13, 13, ink);
    oval(c, 2, -12, 10, 10, '#bad6ec');
    oval(c, 4, -13, 8.5, 8.6, cream);
    oval(c, -1, -19, 13, 4.7, red);
    oval(c, -9, -18, 4, 4, '#ff7141');
    // Near wing unfolds as the player catches air.
    c.save();
    c.translate(-7, -14);
    c.rotate(glide ? 0.22 + sin(t * 8) * 0.1 : grounded ? -0.68 + stride * 0.25 : 0.7 * sin(t * 24));
    c.scale(grounded ? 0.67 : 1, 1);
    poly(c, ink, 4, -3, -7, -6, -26, -10, -20, -3, -23, -3, -13, 3, -14, 4, -3, 6, 4, 3);
    poly(c, '#465282', 1, -2, -6, -4, -19, -7, -9, -1);
    c.restore();
    oval(c, 0, -28, 14.5, 13.4, ink);
    poly(c, ink, 0, -36, -13, -42, -8, -35, -18, -36, -10, -29);
    oval(c, 3, -27, 11.2, 9.7, cream);
    poly(c, ink, 8, -32, 15, -33, 21, -30, 26, -23, 14, -21, 9, -22);
    poly(c, '#ffd530', 9, -31, 15, -32, 21, -29, 24, -24, 13, -22, 10, -23);
    poly(c, '#ff5c19', 15, -32, 21, -29, 24, -24, 15, -23, 17, -27);
    poly(c, '#a22c30', 11, -25, 23, -25, 15, -24);
    oval(c, 1.5, -29, 4, 4.6, '#fa7837');
    oval(c, 2, -29, 3.2, 3.8, ink);
    oval(c, 3, -30.5, 1.2, 1.2, '#fff');
    oval(c, -2, -23, 3, 1.3, '#ffb8a2');
  }
})();
