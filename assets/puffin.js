// Puffin Peak · Pip and three lost pufflings bring Finch into harbour.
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
    let right = -16, roost = 0;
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
      stacks.push({ x, right, y, width, kind, roost: kind === 'flag' ? roost++ : null });
    }
    return { stacks, currents, fish };
  }

  globalThis.HarbourPuffin = ({ sound, reduced, stamp }) => {
    const { stacks, currents, fish } = layout();
    const finish = stacks.at(-1).x + 93;
    let checkpoint = 0, grounded = stacks[0], time = 0, camera = 0;
    let x = 57, y = grounded.y, vx = 0, vy = 0, facing = 1;
    let buffered = 0, grace = 0, land = 0, respawn = 0;
    let gliding = false, lifting = false, caught = 0, lives = 3, end = null, home = 0;
    const sparks = [], flock = [];

    function frameCourse() {
      // Ease Pip a little further into the frame to make room for the flock.
      const room = clamp((x - 360) / 32, 0, 18);
      camera = clamp(x - 91 - room, 0, stacks.at(-1).right - 320);
    }

    function burst(cx, cy, color) {
      if (reduced) return;
      for (let i = 0; i < 7; i++) {
        sparks.push({ x: cx, y: cy, vx: cos(i * 2.7) * 49, vy: -58 + 36 * sin(i * 2.7), age: 0, color });
      }
    }

    function step(dt, held, pressed) {
      if (end) return;
      time += dt;
      // Keep the final frame legible when the shared controller freezes play.
      if (home) {
        home = Math.min(1, home + dt * 2.5);
        if (home === 1) end = 'win';
        return;
      }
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
          frameCourse();
          vx = vy = buffered = grace = 0;
          gliding = lifting = false;
          for (const chick of flock) chick.y = y;
          facing = 1;
        }
        return;
      }
      // Briefly remember a press before touchdown and forgive a late takeoff.
      buffered = pressed.a ? 0.16 : Math.max(0, buffered - dt);
      grace = grounded ? 0.13 : Math.max(0, grace - dt);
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
      x = clamp(x + vx * dt, 12, finish);
      if (grounded && (x < grounded.x - 4 || x > grounded.right + 4)) grounded = null;

      const wind = !grounded && held.a && currents.find(c => x > c.x && x < c.x + 46 && y > c.y);
      if (wind && !lifting) sound('boost');
      lifting = Boolean(wind);
      gliding = !grounded && Boolean(held.a) && (vy >= 0 || lifting);
      if (!grounded) {
        const last = y;
        // A first gentle breeze lets a two-thumb launch from rest clear the gap.
        const sink = x < stacks[1].x ? 45 : 66;
        vy = wind ? -98 : Math.min(vy + 610 * dt, gliding ? sink : 355);
        y += vy * dt;
        if (vy >= 0) {
          grounded = stacks.find(s => x >= s.x - 4 && x <= s.right + 4 && last <= s.y && y >= s.y);
          if (grounded) {
            y = grounded.y;
            vy = 0;
            land = 0.13;
            gliding = false;
            burst(x, y, '#deff84');
            if (grounded.roost === flock.length) {
              checkpoint = stacks.indexOf(grounded);
              flock.push({ perch: grounded, joined: time, y });
              burst(grounded.x + 31, y - 41, '#ffe554');
              sound('clear');
            }
          }
        }
      }

      for (const [i, chick] of flock.entries()) {
        chick.y += (Math.min(y, 192) - chick.y) * (reduced ? 1 : dt * (11 - i * 2));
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
      if (grounded === stacks.at(-1) && x >= finish && flock.length === 3) {
        home = reduced ? 1 : 0.01;
        if (reduced) end = 'win';
        vx = land = 0;
        facing = -1;
        sound('clear');
      }
      frameCourse();
    }

    function stats() {
      return {
        score: caught * 10 + (end === 'win' ? lives * 100 : 0),
        status: `${caught}/${fish.length} fish · ${lives} ${lives === 1 ? 'life' : 'lives'}`,
        beat: flock.length, end,
        message: end === 'win' ? 'All three pufflings are safe. Finch can see the light!'
          : end === 'loss' ? (checkpoint ? 'Hold Jump through the rising wind to soar.'
            : 'Jump near the edge and hold to glide.') : '',
      };
    }

    function draw(ctx) {
      const t = reduced ? 0 : time;
      const scroll = Math.round(camera);
      ctx.save();
      coast(ctx, scroll, t);
      if (scroll > finish - 550) {
        ferry(ctx, finish - scroll - 155, 166 + 2 * sin(t * 3), home, t);
      }
      ctx.translate(-scroll, 0);
      for (const wind of currents) {
        if (wind.x - scroll > 320 || wind.x - scroll < -50) continue;
        updraft(ctx, wind, t);
      }
      for (const [i, s] of stacks.entries()) {
        if (s.x - scroll > 332 || s.right - scroll < -12) continue;
        island(ctx, s, i, i <= checkpoint, t, home, stamp, grounded === s && s.right - x < 42);
        if (x >= s.x && x <= s.right && y <= s.y) {
          oval(ctx, x, s.y + 1, 13 - Math.min(8, (s.y - y) / 10), 3, '#30645299');
        }
      }
      for (const f of fish) {
        if (f.taken || f.x - scroll > 332 || f.x - scroll < -14) continue;
        capelin(ctx, f.x, f.y, t);
      }
      // Each new arrival hops from its post, then traces Pip's jumps in a staggered line.
      for (const [i, chick] of flock.entries()) {
        const join = reduced ? 1 : Math.min(1, (time - chick.joined) * 1.8);
        const hop = sin(join * PI);
        const px = (1 - join) * (chick.perch.x + 101) + join * (x - 44 - 25 * i);
        const py = (1 - join) * chick.perch.y + join * (chick.y - 7 - 5 * i)
          - 72 * hop + 3 * sin(t * 7 - i) * (reduced ? 0 : 1);
        const cheer = [0, -11, -3][i];
        puffling(ctx, px, py + home * (y + cheer - py), i, t, join < 0.5, !!home);
      }
      if (!respawn && lives) {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.scale(facing, 1);
        if (gliding && !reduced) {
          rect(ctx, -43, -17, 9 + 4 * sin(17 * t), 1, cream);
          rect(ctx, -34, -9, 7 + 3 * cos(17 * t), 1, '#ffffffbb');
        }
        bird(ctx, t, !!grounded && !home, gliding || !!home, vy, Math.abs(vx) > 10, reduced ? 0 : land);
        ctx.restore();
      }
      if (!home) for (const s of sparks) {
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

  function puffling(c, x, y, i, t, left, happy) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(left ? -1 : 1, 1);
    const flap = happy ? -6 : 4 * sin(t * (13 + 2 * i) + i);
    const down = ['#303451', '#465172', '#394067'][i];
    oval(c, -3, 0, 3, 1.5, '#e96426');
    oval(c, 4, 0, 3, 1.5, '#e96426');
    oval(c, 0, -8, 9, 9, ink);
    oval(c, 0, -9, 8, 8, down);
    oval(c, 2, -7, 6, 6, cream);
    poly(c, ink, -4, -10, -12, -7 + flap, -10, -4 + flap, -4, -3);
    oval(c, 0, -14, 9, 8, ink);
    oval(c, 1, -14, 8, 7, down);
    oval(c, 2, -13, 6, 5, '#fffde9');
    poly(c, '#b82e24', 6, -16, 11, -15, 14, -10, 6, -10);
    poly(c, '#ffac24', 6, -16, 11, -15, 13, -12, 6, -11);
    if (happy) poly(c, ink, -1, -12, 1, -16, 4, -12, 1, -14);
    else {
      oval(c, 1, -14, 1.9, 2.2, ink);
      oval(c, 1.5, -15, 0.7, 0.7, cream);
    }
    oval(c, -2, -11, 1.7, 1, '#ff957b');
    if (i === 0) {
      oval(c, -1, -20, 7, 5, '#ffb828');
      oval(c, -3, -22, 3, 1, '#fff68a');
      oval(c, 0, -19, 11, 2.3, '#ec7627');
      oval(c, 0, -20, 11, 1.6, '#ffda41');
    } else if (i === 1) {
      poly(c, '#097f77', -10, -25, -5, -22, 1, -25, 1, -16, -5, -17, -10, -15);
      poly(c, '#61ffbf', -9, -24, -5, -21, 0, -24, 0, -17, -5, -18, -9, -17);
      oval(c, -5, -20, 2.3, 2.3, '#0baf92');
    } else {
      oval(c, 7, -15, 3, 4, '#ac6ccc');
      poly(c, '#e3baff', -8, -12, -6, -22, -1, -24, 5, -22, 7, -18, 1, -21, -4, -20);
      oval(c, -7, -14, 4, 5, '#784398');
      oval(c, -7, -15, 3.5, 4, '#dda1ff');
    }
    c.restore();
  }

  function ferry(c, x, y, home, t) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    const panes = home ? '#ffdb59' : '#81588b';
    oval(c, 0, 2, 55, 4, '#c9fbf9');
    rect(c, -23, -42, 12, 19, red);
    rect(c, -24, -43, 14, 6, ink);
    rect(c, -36, -27, 68, 16, cream);
    rect(c, 3, -38, 26, 11, '#fffbe3');
    rect(c, 1, -39, 30, 3, ink);
    rect(c, 14, -49, 2, 10, cream);
    poly(c, red, 14, -49, 1, -46 + sin(t * 6), 14, -43);
    for (let i = 0; i < 3; i++) rect(c, 5 + i * 8, -35, 6, 5, panes);
    rect(c, -36, -24, 68, 9, ink);
    for (let i = 0; i < 9; i++) rect(c, -34 + i * 7.5, -22, 5, 5, panes);
    poly(c, '#8a2648', -43, -13, 16, -13, 51, -19, 39, 1, -35, 1);
    poly(c, '#ef4144', -44, -14, 16, -14, 51, -20, 41, -4, -39, -4);
    oval(c, 39, -12, 3.7, 3.7, cream);
    oval(c, 39, -12, 2, 2, red);
    for (let i = 0; i < 5; i++) {
      rect(c, 2 + i * 5 + sin(t * 3 + i) * 7, 9 + i * 4, 27 - i * 3, 1.5, '#ffdea4');
    }
    c.restore();
  }
  function wash(c, top, bottom, a, b) {
    const gradient = c.createLinearGradient(0, top, 0, bottom);
    gradient.addColorStop(0, a);
    gradient.addColorStop(1, b);
    rect(c, 0, top, 320, bottom - top, gradient);
  }

  function coast(c, scroll, t) {
    // Cross the waterfall and Iceberg Alley as the sun lowers behind Finch.
    const dusk = clamp((scroll - 2480) / 1550, 0, 1);
    const shade = (r, g, b, dr, dg, db) =>
      `rgb(${Math.round(r + dusk * dr)},${Math.round(g + dusk * dg)},${Math.round(b + dusk * db)})`;
    wash(c, 0, 143, shade(33,118,224, 35,-71,-104), shade(153,255,237, 102,-81,-126));
    if (dusk > 0) {
      c.fillStyle = `rgba(255,252,222,${dusk})`;
      for (let i = 0; i < 30; i++) c.fillRect(i * 113 % 320, i * 53 % 76, 1 + i % 2, 1);
    }
    const sunset = 42 + 69 * dusk;
    oval(c, 65, sunset, 29, 29, '#ffffbf32');
    oval(c, 65, sunset, 22, 22, '#fff7ac');
    const bow = 564 - scroll * 0.34;
    if (bow < 425 && bow > -105) {
      c.save();
      c.lineWidth = 6;
      for (const [i, color] of ['#ff8c92', '#ffe68a', '#9ffdae', '#5fe9f7', '#a7a3ff'].entries()) {
        c.strokeStyle = color;
        c.beginPath();
        c.arc(bow, 122, 100 - i * 5, PI, 2 * PI);
        c.stroke();
      }
      c.restore();
    }
    const cloud = shade(255,252,223, 0,-62,-56);
    const shadow = shade(194,236,255, 36,-112,-100);
    for (let i = 0; i < 5; i++) {
      const x = (i * 107 + 570 - scroll * 0.11 + t * 2) % 505 - 75;
      const y = [59, 83, 48, 78, 39][i];
      const w = 24 + (i % 3) * 8;
      oval(c, x, y, w + 18, 5, shadow);
      oval(c, x - 13, y - 5, 12, 10, cloud);
      oval(c, x + 6, y - 8, w * 0.46, w * 0.41, cloud);
      oval(c, x + 22, y - 4, 14, 7, cloud);
      oval(c, x, y, w + 9, 3, cloud);
    }
    for (let i = 0; i < 4; i++) {
      const x = 149 + i * 16 + 9 * sin(t * 0.4 + i);
      const y = 30 + 9 * sin(1.2 * i + t * 0.6);
      const wing = -2 - 2 * cos(t * 4 + i);
      poly(c, '#315790', x - 6, y + wing, x, y, x + 6, y + wing, x, y + 2);
    }
    wash(c, 143, 240, shade(56,223,234, 132,-104,-46), shade(18,70,170, 22,-33,-67));
    for (let i = 0; i < 4; i++) {
      const x = (i * 172 + 1028 - scroll * 0.21) % 688 - 165;
      if (x < -164 || x > 342) continue;
      const y = 110 + 16 * sin(i * 2.2);
      if (i === 2) {
        poly(c, '#6e9acf', x, 144, x + 25, 119, x + 57, 108, x + 81, 65,
          x + 106, 91, x + 118, 120, x + 141, 129, x + 154, 144);
        poly(c, '#bdfbff', x + 3, 144, x + 25, 119, x + 57, 108, x + 81, 65, x + 74, 144);
        poly(c, '#88cde7', x + 38, 144, x + 72, 87, x + 60, 144);
        poly(c, cream, x + 27, 121, x + 82, 62, x + 110, 97, x + 85, 84,
          x + 76, 106, x + 71, 89, x + 58, 115, x + 50, 108);
        oval(c, x + 73, 145, 86, 2, '#d7fffe');
        continue;
      }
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
      if (i === 0 && scroll < 1800) {
        c.save();
        c.translate(x + 88, y + 6);
        c.scale(0.51, 0.51);
        beacon(c);
        c.restore();
      }
      if (i === 1 && scroll < 2400) {
        poly(c, '#9efffb', x + 44, y + 8, x + 62, y + 8, x + 68, 153, x + 38, 153);
        for (let j = 0; j < 6; j++) {
          const tx = x + 39 + j * 5;
          rect(c, tx + 3, 136 + ((7 * j + t * 32) % 12), 2, 6, cream);
          oval(c, tx, 151 + 2 * sin(4 * t + j), 7, 4, '#ecffed');
        }
      } else for (let j = 0; j < 6; j++) {
        const bx = x + 18 + j * 12, by = y + 14 - 2 * j;
        rect(c, bx, by, 11, 10, ['#ffb665', '#ff826a', '#e0f9da'][j % 3]);
        poly(c, '#355088', bx - 2, by, bx + 5, by - 5, bx + 13, by);
        rect(c, bx + 4, by + 4, 3, 6, dusk > 0.6 ? '#ffff8d' : '#3e7196');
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

  function island(c, s, i, saved, t, home, stamp, ready) {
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
        poly(c, '#fff69080', 0, -73, -270 * home, -73 + 61 * home, -270 * home, -73 + 177 * home);
        oval(c, 0, -73, 24 * home, 24 * home, '#fff49c99');
      }
      beacon(c);
      if (home) {
        poly(c, cream, 0, -95, 3, -76, 23, -73, 3, -70, 0, -53, -3, -70, -23, -73, -3, -76);
      }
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
      if (!saved) {
        const bounce = Math.max(0, sin(t * 4 + s.roost)) ** 3;
        puffling(c, 101, -10 * bounce, s.roost, t, true, false);
      }
    }
    // The lip brightens in the takeoff window. Follow the capelin arc.
    if (s.kind !== 'light') {
      poly(c, ready ? '#fff885' : '#2b8567', w - 34, 1, w - 10, -1, w - 6, 3, w - 30, 6);
      for (let j = 0; j < 3; j++) {
        const dx = w - 30 + j * 7;
        poly(c, ready ? '#fd7d27' : cream, dx, 1, dx + 4, 1, dx + 6, 4, dx + 2, 4);
      }
    }
    for (let k = 0; k < 6; k++) {
      const x = 10 + ((k * 31 + i * 13) % (w - 20));
      if (x > w - 36) continue;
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
