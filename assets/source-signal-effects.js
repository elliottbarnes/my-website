// Mathematical sketches drawn from the same source glyphs as the surrounding text.
// No timers: the host's effect clock owns animation, pause, and reduced motion.
(() => {
  const TAU = Math.PI * 2;
  const kinds = Object.freeze(['fourier', 'attractor', 'phyllotaxis']);
  const oddHarmonics = [1, 3, 5, 7];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const mod = (value, period) => ((value % period) + period) % period;
  let lorenzTrace;

  // Lorenz (1963), equations 25–27; sigma=10, rho=28, beta=8/3.
  // Primary source: https://doi.org/10.1175/1520-0469(1963)020<0130:DNF>2.0.CO;2
  // Fixed-step RK4 and a discarded transient keep every replay deterministic.
  function attractorTrace() {
    if (lorenzTrace) return lorenzTrace;
    const derivative = ([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z];
    const advance = (p, d, step) => p.map((value, i) => value + d[i] * step);
    const dt = .008, trace = [], twin = [], gap = [];
    function tick(p) {
      const a = derivative(p), b = derivative(advance(p, a, dt / 2));
      const c = derivative(advance(p, b, dt / 2)), d = derivative(advance(p, c, dt));
      return p.map((value, i) => value + dt * (a[i] + 2 * b[i] + 2 * c[i] + d[i]) / 6);
    }
    let p = [1, 1, 1];
    for (let step = 0; step <= 2000; step++) p = tick(p);
    // Only the first x differs. The gap is measured in state space, before rotation.
    let q = [p[0] + .0001, p[1], p[2]];
    for (let i = 0; i < 2048; i++) {
      trace.push(p); twin.push(q);
      gap.push(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
      p = tick(tick(p)); q = tick(tick(q));
    }
    lorenzTrace = { trace, twin, gap };
    return lorenzTrace;
  }

  const circle = Object.freeze(Array.from({ length: 65 }, (_, i) => Object.freeze({ x: Math.cos(i / 64 * TAU), y: Math.sin(i / 64 * TAU) })));
  const seedModels = new Map();
  function seeds(count) {
    if (!seedModels.has(count)) seedModels.set(count, Object.freeze(Array.from({ length: count }, (_, n) => Object.freeze({
      angle: n * goldenAngle, fraction: (n + .5) / count, radius: Math.sqrt((n + .5) / count),
    }))));
    return seedModels.get(count);
  }
  function path(ctx, points, color, alpha, width = 1, fill = false) {
    if (!points.length || alpha <= 0) return;
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    if (fill) { ctx.closePath(); ctx.fill(); } else ctx.stroke();
  }
  function ring(ctx, x, y, radius, color, alpha, width = 1) {
    path(ctx, circle.map(p => ({ x: x + p.x * radius, y: y + p.y * radius })), color, alpha, width);
  }
  function instrument(ctx, helpers, box, title, caption, value, args) {
    const { text } = helpers;
    const { amount, accent, muted, highlight, ink } = args;
    const size = box.w < 320 ? 11 : 12;
    text(ctx, title, 10, 15, accent, amount, size);
    const right = box.w - 10 - value.length * .6 * size;
    if (right > title.length * .6 * size + 16) text(ctx, value, right, 15, highlight, amount, size);
    if (box.h < 159) return;
    text(ctx, caption, 10, 34, ink, amount * .9, box.w < 300 ? 10 : 11);
    if (box.h >= 218) path(ctx, [{ x: 10, y: 47 }, { x: box.w - 10, y: 47 }], muted, amount * .18);
  }

  const signed = n => (n < -.005 ? '−' : '+') + Math.abs(n).toFixed(2);

  function fourier(args, helpers, box, ctx) {
    const { carry, text, segment, dot, smooth } = helpers;
    const { amount, time, accent, muted, highlight } = args;
    const compact = box.h < 218;
    const top = compact ? box.h < 159 ? 28 : 45 : 67, bottom = box.h - (compact ? 32 : 89);
    const center = { x: box.w * .235, y: (top + bottom) / 2 };
    const radius = Math.max(1, Math.min(box.w * .123, (bottom - top) * .33));
    const phase = time / 1700 + args.pointerX * .55;
    const terms = 4 - Math.min(3, Math.round(Math.abs(args.pointerY) * 6));
    const mesh = amount * smooth((amount - .32) / .68);
    const glyph = amount * (1 - smooth((amount - .6) / .4));
    const waveLeft = box.w * .53, waveRight = box.w - 12;
    const sampleCount = 193, span = TAU * 1.35;
    const active = oddHarmonics.slice(0, terms);
    const sample = angle => active.reduce((sum, n) => sum + Math.sin(n * angle) / n, 0);
    instrument(ctx, helpers, box, 'FOURIER SYNTHESIS', 'More odd tones sharpen the edges.', 'Σ ' + signed(sample(phase)), args);
    const phaseLabel = 'PHASE ' + Math.floor(mod(phase, TAU) * 360 / TAU) + '°';
    const toneLabel = terms + (terms === 1 ? ' TONE' : ' TONES');
    if (!compact) {
      text(ctx, phaseLabel, 10, 60, muted, amount, 10);
      text(ctx, toneLabel, box.w - 55, 60, muted, amount, 10);
    }
    // A calibrated scope grid and amplitude envelope leave the waveform readable.
    for (const multiple of [-1, 0, 1]) path(ctx, [{ x: waveLeft, y: center.y + radius * multiple }, { x: waveRight, y: center.y + radius * multiple }], muted, mesh * (multiple ? .1 : .25));
    for (let i = 0; i < 5; i++) {
      const x = waveLeft + (waveRight - waveLeft) * i / 4;
      path(ctx, [{ x, y: top + 3 }, { x, y: bottom - 3 }], muted, mesh * .12);
    }
    // Locus of the actual moving tip. The four arcs grow brighter toward now.
    const locus = Array.from({length: 65}, (_, i) => {
      const angle = phase - (64 - i) * .037;
      return {x: center.x + radius * active.reduce((v,n) => v + Math.cos(n * angle) / n, 0),
        y: center.y + radius * sample(angle)};
    });
    for (let i = 0; i < 4; i++) path(ctx, locus.slice(i*16, i*16+17), accent, mesh * (.12 + .17*i), 1 + .4*i);
    let tip = { ...center };
    active.forEach((harmonic, index) => {
      const r = radius / harmonic;
      ring(ctx, tip.x, tip.y, r, index ? accent : muted, mesh * (index ? .3 : .45), index ? .85 : 1.1);
      const next = { x: tip.x + r * Math.cos(harmonic * phase), y: tip.y + r * Math.sin(harmonic * phase) };
      segment(ctx, tip.x, tip.y, next.x, next.y, index === terms - 1 ? highlight : accent, mesh * .95);
      dot(ctx, tip.x, tip.y, accent, mesh * .8, index ? 1.7 : 2.2);
      // These source characters dissolve as the continuous construction settles.
      for (let i = 0; glyph > 0 && i < 16; i++) {
        const angle = i / 16 * TAU;
        carry(ctx, index ? '+' : 'o', tip.x + Math.cos(angle) * r - 3, tip.y + Math.sin(angle) * r, accent, glyph * .65, 9);
      }
      tip = next;
    });
    // Stack the partial sums in order. A rib joins equal phase samples.
    const waveform = [], layers = active.map(() => []);
    for (let i = 0; i < sampleCount; i++) {
      const f = i / (sampleCount - 1), x = waveLeft + (waveRight - waveLeft) * f;
      let y = center.y;
      for (let j = 0; j < terms; j++) {
        const n = active[j], depth = (terms - 1 - j) / 3;
        y += radius * Math.sin(n * (phase - f * span)) / n;
        if (!(i % 4)) layers[j].push({ x: x - depth * 9, y: y - depth * radius * .44 });
      }
      waveform.push({ x, y });
    }
    for (let j = 1; j < terms; j++) {
      const back = layers[j-1], front = layers[j];
      path(ctx, back, accent, mesh * (.19 + j * .1), .95);
      for (let i = 0; i < back.length - 1; i++) {
        path(ctx, [back[i], back[i+1], front[i+1], front[i]], accent, mesh * .1, 1, true);
        if (!(i % 3)) path(ctx, [back[i], front[i]], muted, mesh * .25, .8);
      }
    }
    path(ctx, [{ x: waveLeft, y: center.y }, ...waveform, { x: waveRight, y: center.y }], accent, mesh * .07, 1, true);
    path(ctx, waveform, accent, mesh * .14, 5);
    path(ctx, waveform, highlight, mesh * .95, 1.6);
    segment(ctx, tip.x, tip.y, waveLeft, tip.y, accent, mesh * .5);
    dot(ctx, tip.x, tip.y, highlight, mesh, 3);
    dot(ctx, waveLeft, tip.y, highlight, mesh, 2.5);
    ring(ctx, tip.x, tip.y, 6, highlight, mesh * .6);
    if (glyph > 0) carry(ctx, '*', tip.x - 4, tip.y, highlight, glyph, 11);
    for (let i = 0; glyph > 0 && i < waveform.length; i += 8) carry(ctx, '~', waveform[i].x - 3, waveform[i].y, accent, glyph * .75, 10);
    if (compact) return text(ctx, '↕ ' + toneLabel + '    ↔ ' + phaseLabel, 10, box.h - 11, accent, amount, 10);
    // The small traces isolate each real term with the same phase and amplitude ratio.
    oddHarmonics.forEach((harmonic, index) => {
      const y = box.h - 70 + index * 15;
      const enabled = index < terms;
      text(ctx, harmonic + '×', 10, y, enabled ? accent : muted, amount, 10);
      text(ctx, enabled ? signed(Math.sin(harmonic * phase) / harmonic) : 'off', box.w - 41, y, enabled ? args.ink : muted, amount, 10);
      const component = Array.from({ length: 97 }, (_, i) => ({ x: 34 + (box.w - 84) * i / 96,
        y: y + 5.5 * Math.sin(harmonic * (phase - i / 96 * span)) / harmonic }));
      path(ctx, [{ x: 34, y }, { x: box.w - 50, y }], muted, mesh * .15);
      path(ctx, component, enabled ? accent : muted, mesh * (enabled ? .72 : .18), 1.05);
      if (enabled) dot(ctx, 34, component[0].y, highlight, mesh, 1.9);
    });
    text(ctx, '↕ mix tones    ↔ shift phase', 10, box.h - 9, accent, amount, 10);
  }

  function attractor(args, helpers, box, ctx) {
    const { carry, text, dot, smooth, clamp } = helpers;
    const { amount, time, accent, muted, highlight } = args;
    const { trace, twin, gap } = attractorTrace();
    const yaw = -.16 + Math.sin(time / 5700) * .22 + args.pointerX * .5;
    const pitch = .17 + args.pointerY * .38;
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const project = ([x, y, z]) => ({ x: x * c - y * s, y: -(z - 26) * cp + (x * s + y * c) * sp, depth: (x * s + y * c) * cp + (z - 26) * sp });
    const points = trace.map(project), second = twin.map(project);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minD = Infinity, maxD = -Infinity;
    for (const orbit of [points, second]) for (const p of orbit) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      minD = Math.min(minD, p.depth); maxD = Math.max(maxD, p.depth);
    }
    const compact = box.h < 218;
    const top = compact ? box.h < 159 ? 29 : 47 : 56;
    const bottom = box.h - (compact ? 31 : 61), centerY = (top + bottom) / 2;
    const scale = Math.min((box.w - 40) / (maxX - minX), (bottom - top) / (maxY - minY));
    const place = p => {
      p.x = box.w / 2 + (p.x - (minX + maxX) / 2) * scale;
      p.y = centerY + (p.y - (minY + maxY) / 2) * scale;
      p.depth = (p.depth - minD) / (maxD - minD);
      return p;
    };
    points.forEach(place); second.forEach(place);
    const mesh = amount * smooth((amount - .32) / .68), glyph = amount * (1 - smooth((amount - .6) / .4));
    // The complete true trajectory remains visible, shaded by projected depth.
    path(ctx, points, muted, mesh * .12, .65);
    for (let start = 0; start < points.length - 1; start += 16) {
      const strip = points.slice(start, start + 17), depth = strip.reduce((sum, p) => sum + p.depth, 0) / strip.length;
      path(ctx, strip, depth > .55 ? accent : muted, mesh * (.08 + depth * .44), .5 + depth);
    }
    for (let i = 0; glyph > 0 && i < points.length; i += 12) carry(ctx, i % 36 ? '.' : ':', points[i].x - 2, points[i].y, accent, glyph * .7, 10);
    // Phase starts inside the record so reduced motion is a finished instrument.
    const clock = mod(time / 21 + 900, points.length), head = Math.floor(clock), fraction = clock - head;
    for (let band = 11; band >= 0; band--) {
      const start = Math.max(0, head - (band + 1) * 28), end = Math.max(0, head - band * 28);
      path(ctx, points.slice(start, end + 1), band < 3 ? highlight : accent, mesh * (.96 - band * .065), band < 3 ? 1.85 : 1.15);
    }
    const after = Math.min(head + 1, points.length - 1);
    const lerp = (a,b) => a + (b - a) * fraction;
    const headX = lerp(points[head].x, points[after].x), headY = lerp(points[head].y, points[after].y);
    // Never invent a segment between the end and beginning of the finite record.
    const seam = clamp(Math.min(clock, points.length - clock) / 18);
    const x2 = lerp(second[head].x, second[after].x), y2 = lerp(second[head].y, second[after].y);
    for (let band = 7; band >= 0; band--) {
      const start = Math.max(0, head - (band + 1) * 18);
      const end = Math.max(0, head - band * 18);
      path(ctx, second.slice(start, end + 1), accent, mesh * (.95 - band * .11), 2.2 - band * .19);
    }
    path(ctx, [{x:headX, y:headY}, {x:x2, y:y2}], args.ink, mesh * seam * .38, .85);
    path(ctx, [{x:x2, y:y2-5},{x:x2+5, y:y2},{x:x2, y:y2+5},{x:x2-5, y:y2}], accent, mesh * seam, 1, true);
    dot(ctx, headX, headY, accent, mesh * seam * .14, 8);
    dot(ctx, headX, headY, highlight, mesh * seam, 2.8);
    if (glyph > 0) carry(ctx, '+', headX - 4, headY, highlight, glyph * seam, 11);
    // Crosshairs mark the actual nonzero equilibria, not decorative orbit centres.
    for (const sign of [-1, 1]) {
      const equilibrium = place(project([sign * Math.sqrt(72), sign * Math.sqrt(72), 27]));
      const { x, y } = equilibrium;
      path(ctx, [{ x: x - 4, y }, { x: x + 4, y }], muted, mesh * .45);
      path(ctx, [{ x, y: y - 4 }, { x, y: y + 4 }], muted, mesh * .45);
    }
    // The chart restarts with the recording. Never join unrelated endpoints.
    const distance = Math.hypot(...trace[head].map((v,i) =>
      lerp(v - twin[head][i], trace[after][i] - twin[after][i])));
    instrument(ctx, helpers, box, 'LORENZ ATTRACTOR', 'Two paths start 0.0001 apart.', 'gap ' + distance.toFixed(distance < .1 ? 4 : 2), args);
    const legend = box.w < 260 ? '↔ orbit  ↕ tilt    ρ 28' : '↔ orbit  ↕ tilt    σ 10   ρ 28   β 8/3';
    text(ctx, legend, 10, box.h - 11, accent, amount, 10);
    if (compact) return;
    const y = box.h - 32, history = [];
    for (let i = Math.max(head % 2, head - 240); i <= head; i += 2) {
      history.push({x:box.w-12-(head-i)*(box.w-94)/240, y:y-gap[i]*.44});
    }
    path(ctx, [{x:82,y},{x:box.w-12,y}], muted, mesh * .36);
    path(ctx, history, accent, mesh * .87, 1.4);
    text(ctx, 'GAP / TIME', 10, y - 5, args.ink, amount, 10);
  }

  function phyllotaxis(args, helpers, box, ctx) {
    const { carry, text, dot, smooth, clamp } = helpers;
    const { amount, time, accent, muted, highlight } = args;
    const compact = box.h < 218;
    const count = compact ? 89 : box.w < 300 ? 233 : 377, model = seeds(count);
    const top = compact ? box.h < 159 ? 35 : 53 : 57;
    const bottom = box.h - (compact ? 34 : 43);
    const radius = Math.max(1, Math.min(box.w * .405, (bottom - top - 6) / 2));
    const center = { x: box.w / 2, y: (top + bottom) / 2 };
    const rotation = time / 32000 + args.pointerX * .95;
    // At rest use the exact golden angle. A small change per seed accumulates
    // into a dramatic shift in the outer rows, without changing their radii.
    const delta = clamp(args.pointerY * 2, -1, 1) * .028;
    const step = goldenAngle + delta;
    const opening = .72 + .28 * smooth(Math.max(0, time) / 2400);
    const mesh = amount * smooth((amount - .32) / .68), glyph = amount * (1 - smooth((amount - .6) / .4));
    const points = model.map((seed, n) => {
      const reveal = smooth(clamp((opening - seed.fraction) * 12 + 1)), angle = seed.angle + n * delta + rotation;
      const r = radius * seed.radius * (.85 + .15 * reveal);
      return { x: center.x + Math.cos(angle) * r, y: center.y + Math.sin(angle) * r, angle, reveal, radius: seed.radius };
    });
    // Opposing real index families reveal the same parastichies seen in a seed head.
    const arms = [];
    for (const stride of [13, 21]) for (let start = 0; start < stride; start++) {
      const arm = [];
      for (let i = start; i < count; i += stride) if (points[i].reveal > .95) arm.push(points[i]);
      if (!start) arms.push(arm);
      path(ctx, arm, stride === 13 ? accent : muted, mesh * (start === 0 ? .55 : .14), start === 0 ? 1.35 : .65);
    }
    const sweep = time / 8100;
    const size = radius / Math.sqrt(count);
    points.forEach((p, n) => {
      const phase = TAU * (p.radius - sweep);
      const pulse = ((1 + Math.cos(phase)) / 2) ** 9;
      const light = (1 - p.radius * Math.cos(p.angle - .8 + time / 4700)) * .5;
      const lit = n % 13 === 0 || n % 21 === 0;
      ctx.globalAlpha = mesh * p.reveal * (lit ? .95 : .39 + .33 * light + .27 * pulse);
      ctx.fillStyle = pulse > .55 || n % 21 === 0 ? highlight : lit || light > .53 ? accent : muted;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, size * (.59 + pulse * .18), size * (.28 + light * .14), p.angle + Math.PI / 2 + .4 * Math.sin(phase), 0, TAU);
      ctx.fill();
      if (glyph > 0 && n % 6 === 0) carry(ctx, n % 18 ? '.' : '*', p.x - 3, p.y, accent, glyph * p.reveal * .85, 10);
    });
    // Show each step along a real index family. A brighter tail follows it.
    arms.forEach((arm, i) => {
      const travel = mod(time / 6100 + .26 + i * .38, 1);
      const position = travel * (arm.length - 1), k = Math.floor(position);
      const a = arm[k], b = arm[k + 1];
      if (!b) return;
      const x = a.x + (b.x - a.x) * (position - k), y = a.y + (b.y - a.y) * (position - k);
      const color = i ? highlight : accent;
      const alpha = mesh * smooth(Math.min(travel, 1 - travel) * 9);
      const trail = arm.slice(Math.max(0, k - 3), k + 1).concat({x,y});
      path(ctx, trail, color, alpha * .19, 6);
      path(ctx, trail, color, alpha, 1.7);
      dot(ctx, x, y, color, alpha, 3.6);
      ring(ctx, x, y, 6.5, color, alpha * .7);
    });
    ring(ctx, center.x, center.y, radius + 6, muted, mesh * .16, .8);
    // Radial calibration ticks stay outside the seed field.
    for (let i = 0; i < 12; i++) {
      const angle = i / 12 * TAU;
      path(ctx, [{ x: center.x + Math.cos(angle) * (radius + 7), y: center.y + Math.sin(angle) * (radius + 7) },
        { x: center.x + Math.cos(angle) * (radius + 10), y: center.y + Math.sin(angle) * (radius + 10) }], muted, mesh * .3);
    }
    const rim = Array.from({length: 37}, (_, i) => {
      const a = rotation + step * i / 36;
      return {x:center.x + Math.cos(a) * (radius + 6), y:center.y + Math.sin(a) * (radius + 6)};
    });
    path(ctx, rim, accent, mesh * .78, 1.5);
    for (const p of [rim[0],rim[36]]) dot(ctx, p.x, p.y, highlight, mesh, 2.3);
    instrument(ctx, helpers, box, 'PHYLLOTAXIS',
      Math.abs(delta) < .00001 ? 'Each seed turns by the golden angle.' : 'Tiny shifts realign the outer seeds.',
      (step * 360 / TAU).toFixed(3) + '°', args);
    if (!compact) {
      text(ctx, 'every 13th seed', 10, box.h - 23, accent, amount, 10);
      text(ctx, 'every 21st seed', box.w - 100, box.h - 23, highlight, amount, 10);
    }
    text(ctx, '↕ change angle    ↔ rotate', 10, box.h - 9, args.ink, amount * .85, 10);
  }

  window.PortfolioSignalEffects = Object.freeze({
    kinds,
    draw(kind, args, helpers) {
      if (!kinds.includes(kind) || !args?.context || !(args.width > 0) || !(args.height > 0) || !helpers) return null;
      const { clamp, layout, begin } = helpers;
      const ink = args.ink || '#cbcbb6', accent = args.accent || ink;
      const frame = { ...args, ink, accent, muted: args.muted || ink, highlight: args.highlight || accent,
        time: Number.isFinite(args.time) ? args.time : 0, amount: clamp(Number.isFinite(args.amount) ? args.amount : 1),
        pointerX: clamp(Number.isFinite(args.pointerX) ? args.pointerX : 0, -1, 1),
        pointerY: clamp(Number.isFinite(args.pointerY) ? args.pointerY : 0, -1, 1) };
      const box = layout(frame, 320), ctx = begin(frame, box);
      try {
        if (kind === 'fourier') fourier(frame, helpers, box, ctx);
        else if (kind === 'attractor') attractor(frame, helpers, box, ctx);
        else phyllotaxis(frame, helpers, box, ctx);
      } finally { ctx.restore(); }
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    },
  });
})();
