// Bounded, deterministic algorithm studies drawn from the existing source glyphs.
(() => {
  const kinds = Object.freeze(['pathfinding', 'quadtree', 'convolution']);
  const freeze = value => {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  };
  const cycle = (time, duration) => ((time % duration) + duration) % duration;

  // Cache the actual breadth-first traversal and its shortest route once.
  const maze = [
    '#############',
    '#S....#.....#',
    '###.#.#.###.#',
    '#...#...#...#',
    '#.#####.#.#.#',
    '#.....#.#.#.#',
    '#.###.#.#.#G#',
    '#...#.....#.#',
    '#############',
  ];
  const pathfinding = (() => {
    const columns = maze[0].length, rows = maze.length;
    const start = maze.join('').indexOf('S'), goal = maze.join('').indexOf('G');
    const distances = Array(rows * columns).fill(-1), parents = Array(rows * columns).fill(-1);
    const visitOrder = [start]; distances[start] = 0;
    for (let head = 0; head < visitOrder.length; head++) {
      const id = visitOrder[head], x = id % columns, y = Math.floor(id / columns);
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy, next = ny * columns + nx;
        if (nx < 0 || nx >= columns || ny < 0 || ny >= rows || maze[ny][nx] === '#' || distances[next] >= 0) continue;
        distances[next] = distances[id] + 1; parents[next] = id; visitOrder.push(next);
      }
    }
    const path = [];
    for (let id = goal; id !== -1; id = parents[id]) path.unshift(id);
    return { grid: maze, columns, rows, start, goal, distances, parents, visitOrder, path, maxDistance: Math.max(...distances) };
  })();

  // The clustered points make adaptive subdivision visible; each point belongs
  // to exactly one half-open quadrant, including points on a split boundary.
  const quadtree = (() => {
    const points = [
      [.10, .12], [.16, .17], [.20, .09], [.22, .23], [.08, .27], [.29, .16],
      [.34, .29], [.41, .12], [.15, .40], [.28, .42], [.43, .38], [.51, .21],
      [.66, .10], [.81, .18], [.91, .33], [.73, .40], [.58, .43], [.09, .62],
      [.20, .81], [.34, .64], [.43, .91], [.48, .56], [.61, .68], [.69, .75],
      [.76, .67], [.82, .79], [.90, .72], [.87, .91], [.71, .91], [.62, .86],
      [.54, .75], [.94, .54],
    ].map(([x, y], id) => ({ x, y, id }));
    const capacity = 3, maxDepth = 3;
    const split = (x, y, size, ids, depth) => {
      const node = { x, y, size, ids, depth, children: [] };
      if (ids.length > capacity && depth < maxDepth) {
        const half = size / 2;
        for (let quadrant = 0; quadrant < 4; quadrant++) {
          const right = quadrant % 2, bottom = Math.floor(quadrant / 2);
          const children = ids.filter(id => Number(points[id].x >= x + half) === right && Number(points[id].y >= y + half) === bottom);
          node.children.push(split(x + right * half, y + bottom * half, half, children, depth + 1));
        }
      }
      return node;
    };
    return { points, capacity, maxDepth, root: split(0, 0, 1, points.map(point => point.id), 0) };
  })();

  // Valid 3×3 Laplacian convolution: every output is a real integer sum.
  const convolution = (() => {
    const input = ['0011100', '0100010', '1000001', '1000000', '1000001', '0100010', '0011100']
      .map(row => [...row].map(Number));
    const kernel = [[0, -1, 0], [-1, 4, -1], [0, -1, 0]];
    const output = Array.from({ length: 5 }, (_, y) => Array.from({ length: 5 }, (_, x) =>
      kernel.reduce((sum, row, ky) => sum + row.reduce((subtotal, weight, kx) => subtotal + weight * input[y + ky][x + kx], 0), 0)));
    return { input, kernel, output };
  })();
  const data = freeze({ pathfinding, quadtree, convolution });

  // Native geometry arrives after the source characters have begun to gather.
  // Labels and sparse construction marks still travel through the shared morph.
  const geometry = (amount, smooth) => amount * smooth((amount - .38) / .62);
  function fill(ctx, x, y, w, h, color, alpha) {
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
  }
  function outline(ctx, x, y, w, h, color, alpha, segment, width = 1) {
    ctx.lineWidth = width;
    segment(ctx, x, y, x + w, y, color, alpha);
    segment(ctx, x + w, y, x + w, y + h, color, alpha);
    segment(ctx, x + w, y + h, x, y + h, color, alpha);
    segment(ctx, x, y + h, x, y, color, alpha);
    ctx.lineWidth = 1;
  }
  function circle(ctx, x, y, radius, color, alpha) {
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  }
  function sourceMark(args, ctx, helpers, glyph, x, y, color, size = 10) {
    if (args.glyphs?.length && args.amount < .995) {
      helpers.carry(ctx, glyph, x, y, color, args.amount * (1 - helpers.smooth((args.amount - .72) / .27)), size);
    }
  }
  function progressBar(ctx, x, y, width, progress, color, muted, alpha) {
    fill(ctx, x, y, width, 3, muted, alpha * .16);
    fill(ctx, x, y, width * progress, 3, color, alpha * .75);
  }

  // An oblique view keeps rows parallel, so the camera can move without
  // changing cell membership. Leave the source characters in screen space
  // until they gather. Minimal drawing contexts retain the flat projection.
  function stage(args, box, ctx, helpers, width, height, cy, tilt = 1, reserve = 107) {
    ctx.save();
    if (!ctx.transform) return;
    const { time, pointerX, pointerY } = args;
    const t = time / 1900, reveal = helpers.smooth((args.amount - .67) / .33);
    const skew = (.18 + .08 * Math.sin(t) + pointerX * .18) * tilt;
    const roll = (-.065 + .04 * Math.cos(t * .8) + pointerY * .07) * tilt;
    const scale = Math.min(1.35, (box.w - 20 - Math.abs(skew) * height) / width);
    const pitch = Math.min(1.14, (box.h - reserve - Math.abs(roll) * width) / height);
    const a = 1 + (scale - 1) * reveal, b = roll * reveal, c = skew * reveal;
    const d = 1 + (pitch - 1) * reveal, x = box.w / 2;
    const e = x * (1 - a) - cy * c, f = cy * (1 - d) - b * x + (box.h / 2 + 1 - cy) * reveal;
    ctx.transform(a, b, c, d, e, f);
    // Invert the camera for the host canvas pointer (centre-relative).
    const u = ((.5 + pointerX) * args.width - box.left) / (box.scale || 1) - e;
    const v = ((.5 + pointerY) * args.height - box.top) / (box.scale || 1) - f;
    return { x: (d * u - c * v) / (a * d - b * c), y: (a * v - b * u) / (a * d - b * c) };
  }
  function ping(ctx, x, y, size, color, alpha, time) {
    const t = cycle(time, 1350) / 1350;
    if (!ctx.stroke) return;
    ctx.beginPath(); ctx.arc(x, y, size * (.5 + t), 0, 2 * Math.PI);
    ctx.lineWidth = 1; ctx.strokeStyle = color; ctx.globalAlpha = alpha * (1 - t) * .85; ctx.stroke();
  }
  function tag(args, box, ctx, helpers, value) {
    const x = box.w - 6 - value.length * 6;
    if (x > 230) helpers.text(ctx, value, x, 13, args.highlight, args.amount, 10);
  }

  function drawPathfinding(args, box, ctx, helpers) {
    const { text, carry, segment, clamp, smooth } = helpers;
    const { amount, time, ink, muted, accent, highlight, paper } = args;
    const model = data.pathfinding, solid = geometry(amount, smooth);
    const phase = cycle(time, 11000), search = clamp(phase / 2800);
    const wave = search * model.maxDistance, length = model.path.length - 1;
    const route = clamp((phase - 3100) / 1600) * length;
    const cell = Math.min((box.w - 24) / model.columns, (box.h - 100) / model.rows);
    const width = cell * model.columns, height = cell * model.rows;
    const left = (box.w - width) / 2, top = 54;
    const center = id => ({ x: left + (id % model.columns + .5) * cell, y: top + (Math.floor(id / model.columns) + .5) * cell });
    text(ctx, 'pathfinding / breadth-first', 6, 13, accent, amount, 12);
    text(ctx, phase < 3100 ? 'each wave travels one more step' : 'follow the shortest route', 6, 33, ink, amount * .82, 10);
    tag(args, box, ctx, helpers, phase < 3100 ? 'wave ' + Math.floor(wave) : 'step ' + Math.floor(route) + '/' + length);
    stage(args, box, ctx, helpers, width, height, top + height / 2);
    fill(ctx, left, top, width, height, paper, solid * .9);
    const lift = cell * (.23 + .06 * args.pointerY) * solid;

    // One block per wall run. Its lower face stays rooted to the maze.
    for (let y = 0; y < model.rows; y++) {
      for (let x = 0; x < model.columns;) {
        if (model.grid[y][x] !== '#') { x++; continue; }
        const start = x;
        while (x < model.columns && model.grid[y][x] === '#') x++;
        const u = left + start * cell, v = top + y * cell, w = (x - start) * cell;
        fill(ctx, u, v, w, cell, muted, solid * .34);
        fill(ctx, u, v - lift, w, cell, ink, solid * (.14 + .065 * Math.cos(time / 730 - y * .58)));
        fill(ctx, u, v + cell - lift, w, lift, paper, solid * .46);
        segment(ctx, u, v - lift, u + w, v - lift, ink, solid * .6);
        segment(ctx, u, v - lift, u, v + cell - lift, accent, solid * .48);
        if ((y + start) % 2) sourceMark(args, ctx, helpers, '▰', u + 4, v + cell / 2, muted);
      }
    }
    const visited = model.visitOrder.filter(id => model.distances[id] <= wave);
    for (const id of visited) {
      const { x, y } = center(id), distance = model.distances[id], age = wave - distance;
      const frontier = age < 1.6 && search < 1;
      fill(ctx, x - cell / 2 + .5, y - cell / 2 + .5, cell - 1, cell - 1, frontier ? highlight : accent,
        solid * (frontier ? .58 : .12 + .19 * (1 - distance / model.maxDistance)));
      if (id === model.start || id === model.goal) continue;
      if (frontier) {
        // Mark the newly reached cell and the actual predecessor edge.
        const parent = center(model.parents[id]);
        const t = smooth(age * 1.8);
        segment(ctx, parent.x, parent.y, x, y, highlight, solid * .68);
        circle(ctx, parent.x + (x - parent.x) * t, parent.y + (y - parent.y) * t, cell * .27, highlight, solid * .36);
        ping(ctx, x, y, cell * .39, highlight, solid, age * 800);
        circle(ctx, x, y, cell * .16, ink, solid);
      } else if (cell >= 21 && (!route || !model.path.includes(id))) {
        text(ctx, String(distance), x - (distance > 9 ? 6 : 3), y, accent, solid * .75, 10);
      } else circle(ctx, x, y, cell * .055, accent, solid * .72);
    }
    if (route > 0) {
      const full = Math.floor(route), progress = smooth(route - full);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [width, opacity] of [[cell * .48, .16], [Math.max(3, cell * .20), .95]]) {
        ctx.lineWidth = width;
        for (let i = 1; i <= length && i <= full + 1; i++) {
          const a = center(model.path[i - 1]), b = center(model.path[i]), t = i > full ? progress : 1;
          segment(ctx, a.x, a.y, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, highlight, solid * opacity);
        }
      }
      ctx.lineWidth = 1;
      // Follow only completed edges once the last hop is known.
      const head = full < length ? full + progress : cycle((phase - 4700) / 175, length);
      for (let k = 0; k < 7; k++) {
        const pos = Math.max(0, head - k * .19), i = Math.floor(pos);
        const a = center(model.path[i]), b = center(model.path[Math.min(length, i + 1)]);
        const x = a.x + (b.x - a.x) * (pos - i), y = a.y + (b.y - a.y) * (pos - i);
        if (!k) circle(ctx, x, y, cell * .31, highlight, solid * .25);
        circle(ctx, x, y, cell * (.14 - k * .012), ink, solid * (1 - k / 7));
      }
    }
    for (const [id, label] of [[model.start, 'S'], [model.goal, 'G']]) {
      const { x, y } = center(id);
      circle(ctx, x, y, cell * .44, paper, solid);
      if (id === model.goal) ping(ctx, x, y, cell * .55, highlight, solid, time);
      carry(ctx, label, x - 3.3, y, highlight, amount, 11);
    }
    ctx.restore();
    progressBar(ctx, 6, box.h - 42, box.w - 12, phase < 3100 ? visited.length / model.visitOrder.length : route / length, highlight, muted, solid);
    text(ctx, route >= length ? length + ' steps / shortest path' : visited.length + '/' + model.visitOrder.length + ' cells reached', 6, box.h - 27, highlight, amount, 11);
    text(ctx, 'S → G · move to tilt the maze', 6, box.h - 10, muted, amount * .96, 10);
  }

  function drawQuadtree(args, box, ctx, helpers) {
    const { text, segment, clamp, smooth } = helpers;
    const { amount, time, muted, accent, highlight, ink, paper } = args;
    const model = data.quadtree, phase = cycle(time + 2800, 12500), solid = geometry(amount, smooth);
    const refinement = clamp((phase - 600) / 1400, 0, model.maxDepth);
    const depth = Math.floor(refinement), partial = smooth(refinement - depth);
    const left = 14, top = 54, width = box.w - 28, height = box.h - 105;
    const { pointerX: px, pointerY: py } = args;
    const pointed = Math.abs(px) + Math.abs(py) > .035;
    const query = pointed ? { x: .5 + px * .48, y: .5 + py * .48 }
      : { x: .5 + Math.sin(time / 2100) * .39, y: .5 + Math.cos(time / 2700 + .7) * .39 };
    text(ctx, 'quadtree / adaptive partitions', 6, 13, accent, amount, 12);
    text(ctx, '32 points · split buckets above 3', 6, 33, ink, amount * .82, 10);
    const pointer = stage(args, box, ctx, helpers, width, height, top + height / 2, .82);
    const rise = Math.min(8, height * .038);
    if (pointed && pointer) {
      query.x = clamp((pointer.x - left) / width, .01, .99);
      query.y = clamp((pointer.y - top + rise * 1.33) / height, .01, .99);
    }
    const qx = left + query.x * width, qy = top + query.y * height;
    fill(ctx, left, top, width, height, paper, solid * .9);
    outline(ctx, left, top, width, height, muted, solid * .47, segment);
    // The probe descends through the visible tree. A split belongs to the
    // next level only when both cut lines have crossed their entire bucket.
    let selected;
    const address = [], leaves = [];
    function partition(node, match) {
      const { size, depth: level, children } = node;
      const x = left + node.x * width, y = top + node.y * height, w = size * width, h = size * height;
      if (!children.length || level === depth) {
        if (match) selected = node;
        leaves.push({ node, x, y, w, h, match });
        return;
      }
      const i = Number(query.x >= node.x + size / 2) + 2 * Number(query.y >= node.y + size / 2);
      if (match) {
        address.push(['NW', 'NE', 'SW', 'SE'][i]);
        fill(ctx, x, y, w, h, highlight, solid * .045);
      }
      sourceMark(args, ctx, helpers, '+', x + w / 2 - 3, y + h / 2, muted);
      children.forEach((child, k) => partition(child, match && i === k));
    }
    partition(model.root, true);
    const lift = node => rise * (node === selected ? 1.33 : node.depth * .19);
    for (const { node, x, y, w, h, match } of leaves) {
      const dz = lift(node), v = y - dz, color = match ? highlight : node.depth === 3 ? accent : muted;
      const density = Math.min(node.ids.length, 4);
      if (match) {
        // Riser edges anchor the highlighted tile to its parent.
        outline(ctx, x + 1, y + 1, w - 2, h - 2, color, solid * .33, segment);
        for (const a of [x + 1, x + w - 1]) for (const b of [y + 1, y + h - 1])
          segment(ctx, a, b, a, b - dz, color, solid * .72);
      }
      fill(ctx, x + 1, v + h - 1, w - 2, dz, color, solid * .4);
      fill(ctx, x + 1, v + 1, w - 2, h - 2, color, solid * (.045 + density * .035));
      outline(ctx, x + 1, v + 1, w - 2, h - 2, color, solid * (match ? .96 : .45), segment, match ? 2 : 1);
      if (node.children.length) {
        const dx = w * partial / 2, dy = h * partial / 2, a = x + w / 2, b = v + h / 2;
        segment(ctx, a - dx, b, a + dx, b, accent, solid * .9);
        segment(ctx, a, b - dy, a, b + dy, accent, solid * .9);
        for (const sign of [-1, 1]) {
          circle(ctx, a + sign * dx, b, 2, highlight, solid * partial);
          circle(ctx, a, b + sign * dy, 2, highlight, solid * partial);
        }
      }
    }
    // A selected bucket rises above the grid. Each spoke terminates at
    // one of its stored samples. Other points never join the query.
    const probeY = qy - lift(selected);
    for (const { node, match } of leaves) for (const id of node.ids) {
      const point = model.points[id], x = left + point.x * width, y = top + point.y * height - lift(node);
      if (match) {
        segment(ctx, qx, probeY, x, y, highlight, solid * .46);
        const t = cycle(time + id * 83, 1020) / 1020;
        circle(ctx, qx + t * (x - qx), probeY + t * (y - probeY), 1.25, highlight, solid);
        circle(ctx, x, y, 6, highlight, solid * .19);
      }
      circle(ctx, x, y, match ? 3.5 : 2.7, match ? highlight : accent, solid * (match ? 1 : .9));
      circle(ctx, x - .65, y - .8, 1, ink, solid * .84);
      sourceMark(args, ctx, helpers, match ? '+' : '·', x - 3, y, match ? highlight : accent);
    }
    ping(ctx, qx, probeY, 10, ink, solid, time);
    segment(ctx, qx - 7, probeY, qx + 7, probeY, ink, solid);
    segment(ctx, qx, probeY - 7, qx, probeY + 7, ink, solid);
    ctx.restore();
    const label = address.join(' › ') || 'root';
    tag(args, box, ctx, helpers, label);
    text(ctx, 'depth ' + depth + ' · ' + leaves.length + ' leaves · ' + selected.ids.length + ' found', 6, box.h - 27, highlight, amount, 11);
    text(ctx, 'move to query · ' + (box.w < 300 ? label : 'bright points match'), 6, box.h - 10, muted, amount * .96, 10);
    for (let i = 0; i <= model.maxDepth; i++) fill(ctx, 6 + i * (box.w - 12) / 4, box.h - 42,
      (box.w - 12) / 4 - 3, 3, i <= depth ? highlight : muted, solid * (i <= depth ? .75 : .15));
  }

  function drawConvolution(args, box, ctx, helpers) {
    const { text, segment, clamp, smooth } = helpers;
    const { amount, time, muted, accent, highlight, ink, paper, pointerX, pointerY } = args;
    const model = data.convolution, solid = geometry(amount, smooth);
    const phase = cycle(time, 10300), clock = Math.max(0, (phase - 600) / 160);
    const finished = clock >= 25, inspect = finished && Math.abs(pointerX) + Math.abs(pointerY) > .035;
    const sample = p => Math.min(4, Math.floor(clamp(p + .5) * 5));
    const index = inspect ? sample(pointerY) * 5 + sample(pointerX) : Math.min(24, Math.floor(clock));
    const sx = index % 5, sy = Math.floor(index / 5), response = model.output[sy][sx];
    const areaWidth = Math.min(box.w - 12, 484);
    const kernelCell = box.w < 300 ? 14 : box.w < 400 ? 18 : 22, gap = Math.min(24, box.w * .044);
    const cell = Math.min(30, (areaWidth - kernelCell * 3 - gap * 2) / 12, (box.h - 150) / 7);
    const usedWidth = cell * 12 + kernelCell * 3 + gap * 2;
    const inputX = (box.w - usedWidth) / 2;
    const kernelX = inputX + cell * 7 + gap, outputX = kernelX + kernelCell * 3 + gap;
    const middleY = box.h / 2, top = middleY - cell * 3.5;
    const outputY = middleY - cell * 2.5, kernelY = middleY - kernelCell * 1.5;
    text(ctx, 'convolution / pixels → edges', 6, 13, accent, amount, 12);
    text(ctx, 'a 3×3 window becomes one output', 6, 33, ink, amount * .82, 10);
    tag(args, box, ctx, helpers, '[' + sy + ',' + sx + ']');
    const label = (word, x, color) => text(ctx, word, x - word.length * 3, 55, color, amount, 10);
    label('input', inputX + cell * 3.5, accent);
    label('kernel', kernelX + kernelCell * 1.5, ink);
    label('output', outputX + cell * 2.5, highlight);
    stage(args, box, ctx, helpers, usedWidth, cell * 7, middleY, .56, 151);

    // Heights encode magnitude. The sign of the response selects its hue.
    const tile = (x, y, size, color, value, alpha) => {
      const lift = size * .29 * Math.abs(value) * solid;
      fill(ctx, x + .6, y + size - lift - .6, size - 1.2, lift, color, solid * alpha * .48);
      fill(ctx, x + .6, y - lift + .6, size - 1.2, size - 1.2, color, solid * alpha);
      if (lift) segment(ctx, x + .6, y - lift + .6, x + size - .6, y - lift + .6, ink, solid * .67);
    };
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
      const value = model.input[y][x], active = x >= sx && x < sx + 3 && y >= sy && y < sy + 3;
      const u = inputX + x * cell, v = top + y * cell;
      tile(u, v, cell, value ? accent : muted, value, value ? .84 : .16);
      if (active) {
        fill(ctx, u + .6, v + .6, cell - 1.2, cell - 1.2, highlight, solid * .15);
        if (model.kernel[y - sy][x - sx]) circle(ctx, u + cell / 2, v + cell * .45, cell * .12, value ? paper : ink, solid);
      }
      if (value) sourceMark(args, ctx, helpers, '▪', u + .3 * cell, v + .5 * cell, accent);
    }
    const progress = clock - Math.floor(clock);
    const u = inputX + sx * cell, v = top + sy * cell, tx = outputX + sx * cell;
    const flash = finished || index === 0 ? 1 : smooth(progress);
    const ty = outputY + sy * cell - cell * .29 * Math.abs(response) / 4 * flash * solid;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
      const i = y * 5 + x, value = model.output[y][x], ready = i <= index || finished;
      const z = ready ? Math.abs(value) / 4 * (i === index ? flash : 1) : 0;
      const color = value < 0 ? highlight : accent;
      const a = outputX + x * cell, b = outputY + y * cell;
      tile(a, b, cell, ready ? color : muted, z, ready ? .13 + .76 * z : .075);
      if (value && ready && cell > 16) {
        // Signed responses remain distinguishable even with monochrome themes.
        const sign = value > 0 ? '+' : '−';
        text(ctx, sign + Math.abs(value), a + cell / 2 - 6, b + cell * (.5 - .29 * z),
          z > .65 ? paper : ink, solid * .93, 10);
      }
    }
    // Two light cones join the exact receptive field, kernel and output pixel.
    const exit = kernelX + 3 * kernelCell, bottom = kernelY + kernelCell * 3;
    const transit = finished ? cycle(time, 1600) / 1600 : progress;
    for (const [x1, y1, h1, x2, y2, h2, t] of [
      [u + cell * 3, v, cell * 3, kernelX, kernelY, kernelCell * 3, transit * 2],
      [exit, kernelY, bottom - kernelY, tx, ty, cell, transit * 2 - 1],
    ]) {
      for (const f of [0, .5, 1]) {
        const a = y1 + h1 * f, b = y2 + h2 * f;
        segment(ctx, x1, a, x2, b, highlight, solid * (f === .5 ? .27 : .56));
        if (t >= 0 && t < 1) circle(ctx, x1 + (x2 - x1) * t, a + (b - a) * t, f === .5 ? 2.3 : 1.35, ink, solid);
      }
    }
    outline(ctx, u, v, cell * 3, cell * 3, highlight, solid, segment, 2);
    outline(ctx, tx, ty, cell, cell, ink, solid, segment, 2);
    ping(ctx, tx + cell / 2, ty + cell / 2, cell * .6, highlight, solid, time);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const value = model.kernel[y][x], hit = value && model.input[sy + y][sx + x];
      const color = value === 4 ? accent : highlight;
      const a = kernelX + x * kernelCell, b = kernelY + y * kernelCell;
      tile(a, b, kernelCell, value ? color : muted, hit ? .55 : 0, hit ? .58 : value ? .20 : .10);
      text(ctx, String(value), a + kernelCell / 2 - (value < 0 ? 6 : 3), b + kernelCell * (hit ? .35 : .5),
        value ? ink : muted, amount * (value ? 1 : .76), 10);
    }
    ctx.restore();
    const row = model.input[sy + 1], center = row[sx + 1];
    const sides = [model.input[sy][sx + 1], row[sx], row[sx + 2], model.input[sy + 2][sx + 1]];
    const sum = '4 × ' + center + ' − (' + sides.join(' + ') + ') = ' + response;
    text(ctx, sum, (box.w - sum.length * 6.6) / 2, box.h - 62, ink, amount, 11);
    progressBar(ctx, 6, box.h - 42, box.w - 12, finished ? 1 : (index + progress) / 25, highlight, muted, solid);
    text(ctx, finished ? '25/25 outputs · edge map complete' : `scan ${String(index + 1).padStart(2, '0')}/25 · weighted sum = ${response}`,
      6, box.h - 27, highlight, amount, 11);
    text(ctx, finished ? 'move to inspect any 3×3 window' : 'Laplacian · brightness = |response|', 6, box.h - 10, muted, amount * .96, 10);
  }

  window.PortfolioStructureEffects = Object.freeze({
    kinds,
    data,
    draw(kind, args, helpers) {
      if (!kinds.includes(kind) || !args?.context || !(args.width > 0) || !(args.height > 0) || !helpers?.layout) return null;
      const ink = args.ink || '#cbcbb6', accent = args.accent || ink;
      const values = { ...args, time: Number.isFinite(args.time) ? args.time : 0, amount: helpers.clamp(args.amount ?? 1),
        pointerX: helpers.clamp(Number.isFinite(args.pointerX) ? args.pointerX : 0, -1, 1),
        pointerY: helpers.clamp(Number.isFinite(args.pointerY) ? args.pointerY : 0, -1, 1),
        ink, accent, paper: args.paper || '#0c0c0c', muted: args.muted || ink, highlight: args.highlight || accent };
      const box = helpers.layout(values, 320), ctx = helpers.begin(values, box);
      try {
        // A short embed can fit the same scene without producing negative
        // cell sizes. Normal phone and desktop views keep their native type.
        const fit = Math.min(1, box.h / 220, box.w / 230);
        let frame = box;
        if (fit < 1 && fit > .5 && ctx.scale) {
          ctx.scale(fit, fit);
          frame = { ...box, w: box.w / fit, h: box.h / fit, scale: (box.scale || 1) * fit };
        }
        if (frame.h < 219 || frame.w < 229) {
          if (box.h > 24 && box.w > 92) helpers.text(ctx, kind, 6, 13, accent, values.amount, 11);
        } else if (kind === 'pathfinding') drawPathfinding(values, frame, ctx, helpers);
        else if (kind === 'quadtree') drawQuadtree(values, frame, ctx, helpers);
        else if (kind === 'convolution') drawConvolution(values, frame, ctx, helpers);
      } finally { ctx.restore(); }
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    },
  });
})();
