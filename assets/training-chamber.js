/* A local, explicitly started training chamber. Physics lives in brick-breaker.js. */
(() => {
  "use strict";

  const dialog = document.getElementById("training-dialog");
  const canvas = document.getElementById("training-canvas");
  const engine = window.PortfolioBreakerEngine;
  if (!dialog || !canvas || !engine) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  const root = document.documentElement;
  const status = document.getElementById("training-status");
  const score = document.getElementById("training-score");
  const lives = document.getElementById("training-lives");
  const wave = document.getElementById("training-wave");
  const chain = document.getElementById("training-chain");
  const action = document.getElementById("training-action");
  const pause = document.getElementById("training-pause");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const game = engine.create();
  const keys = new Set();
  const sprites = [];
  let arena = null;
  let opener = null;
  let paused = false;
  let frame = 0;
  let lastTime = null;
  let accumulator = 0;
  const fixedStep = 1 / 120;
  let layoutBounds;
  let pointer = null;
  let trail = [];
  let sparks = [];
  let rings = [];
  let collections = [];
  let catchLight = 0;
  let previousCollections = new Set();
  let palette;
  let previousHealth = new Map();
  let previousPhase = game.phase;
  let lastCollected = 0, previousRemaining = game.bricks.length;
  let lastAnnouncement = "";
  const recordKey = "portfolio:breaker:pulse-v1";
  let best = readRecord(), resultSaved = false, newBest = false, lastFeedback = -10;

  function readRecord() {
    try {
      const raw = window.localStorage?.getItem(recordKey);
      if (!raw || raw.length > 512) return null;
      const value = JSON.parse(raw);
      if (value?.version === 1 && Number.isSafeInteger(value.score) && value.score > 0 && value.score <= 1e9
        && Number.isSafeInteger(value.chain) && value.chain >= 0 && value.chain <= 10000
        && Number.isFinite(value.time) && value.time > 0 && value.time <= 86400) return value;
    } catch { /* Storage can be unavailable; playing never depends on it. */ }
    return null;
  }

  function mergeRecords(session, stored) {
    if (!session || !stored) return session || stored;
    const winner = session.score > stored.score || session.score === stored.score && session.time < stored.time ? session : stored;
    return { version: 1, score: winner.score, time: winner.time, chain: Math.max(session.chain, stored.chain) };
  }

  function saveResult() {
    if (resultSaved || !["won", "lost"].includes(game.phase)) return;
    resultSaved = true;
    if (game.score <= 0 || game.time <= 0) return;
    const points = game.score * 15;
    best = mergeRecords(best, readRecord());
    newBest = !best || points > best.score || points === best.score && game.time < best.time;
    best = { version: 1, score: newBest ? points : best.score,
      chain: Math.max(best?.chain || 0, game.bestChain), time: newBest ? game.time : best.time };
    try { window.localStorage?.setItem(recordKey, JSON.stringify(best)); } catch { /* Keep the result for this visit. */ }
  }

  const decorative = () => !reducedMotion.matches && root.dataset.motion !== "paused";
  const active = () => dialog.open && !document.hidden && !paused;
  const terminal = () => ["clear", "won", "lost"].includes(game.phase);
  const direction = () => Number(keys.has("ArrowRight") || keys.has("d")) - Number(keys.has("ArrowLeft") || keys.has("a"));

  function loadSprites() {
    if (sprites.length) return;
    arena = new Image();
    arena.decoding = "async";
    arena.onload = () => { if (dialog.open) draw(); };
    arena.src = "/assets/training-arena.webp";
    const orbPaths = ["/assets/dragon-ball-1.webp", "/assets/dragon-ball-2.webp", "/assets/dragon-ball-3.webp", "/assets/dragon-ball-4.webp", "/assets/dragon-ball-5.webp", "/assets/dragon-ball-6.webp", "/assets/dragon-ball-7.webp"];
    for (let star = 1; star <= 7; star++) {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => { if (dialog.open) draw(); };
      sprites.push(image);
      image.src = orbPaths[star - 1];
    }
  }

  function colors() {
    // The arena keeps its own dark art direction in every outer-site theme.
    // Essential targets stay legible even when the scenery cannot be loaded.
    palette = {
      paper: "#102148", ink: "#f7fbff", muted: "#b9d4ee", line: "#4367a0",
      panel: "#183965", blue: "#67edff", orange: "#ffc54b", white: "#fff7d9",
      gems: ["#ff7184", "#ffad55", "#ffe36b", "#74ecc1", "#6dcfff", "#b59bff", "#f393eb"],
      skies: [["#123a64", "#136779", "#75d6ff"], ["#412d72", "#9a426f", "#ffa678"], ["#174e64", "#287e77", "#c4e77f"]],
    };
  }

  function announce(text) {
    if (text !== lastAnnouncement) {
      lastAnnouncement = text;
      if (status) status.textContent = text;
    }
  }

  function updateUI() {
    const text = (element, value) => { if (element && element.textContent !== value) element.textContent = value; };
    text(score, String(game.score * 15));
    text(lives, String(game.lives));
    text(wave, `${game.wave} / ${game.totalWaves}`);
    text(chain, `×${1 + Math.min(4, game.chain)}`);
    saveResult();
    if (action) {
      text(action, game.phase === "clear" ? "next arena ↵" : terminal() ? "try again ↵" : game.phase === "ready" ? "launch · space" : game.time < game.pulseReadyAt ? "pulse cooling…" : "pulse · space");
      action.disabled = paused || game.phase === "playing" && game.time < game.pulseReadyAt;
    }
    if (pause) {
      text(pause, paused ? ":resume" : ":pause");
      if (pause.getAttribute("aria-pressed") !== String(paused)) pause.setAttribute("aria-pressed", String(paused));
      const label = paused ? "resume game" : "pause game";
      if (pause.getAttribute("aria-label") !== label) pause.setAttribute("aria-label", label);
      pause.disabled = terminal();
    }
    if (paused) announce("training paused");
    else if (game.phase === "clear") announce(`${engine.arenas[game.wave - 1]} cleared. Seven Dragon Balls collected. Continue to ${engine.arenas[game.wave]}; recover one life, up to three.`);
    else if (["won", "lost"].includes(game.phase)) announce(`${game.phase === "won" ? "All three arenas cleared!" : "Run complete."} ${game.score * 15} power · ${game.perfects} perfect returns · best chain ${game.bestChain}. ${newBest ? "New personal best!" : best ? `Best ${best.score}.` : "Time your pulse just before the return."}`);
    else if (game.phase === "ready") announce(`${game.lives < 3 ? "Missed the paddle. " : ""}${engine.arenas[game.wave - 1]} · arena ${game.wave} of ${game.totalWaves}. Catch off-centre to aim. Pulse just before contact for three powered hits.${best ? ` Best ${best.score}.` : ""}`);
    else if (game.feedbackAt !== lastFeedback && game.feedback === "perfect") announce(`Perfect return! Multiplier ×${1 + Math.min(4, game.chain)}. ${game.bricks.filter(brick => brick.active).length <= 3 ? "Final targets expanded!" : "Three powered shield hits."} Chain ${game.chain}.`);
    else if (game.feedbackAt !== lastFeedback && game.feedback === "early") announce("Pulse too early. Try just before the ball meets the paddle.");
    else if (game.feedbackAt !== lastFeedback && game.feedback === "return") announce("Safe return. Catch off-centre to steer; pulse just before contact for power.");
    else if (game.bricks.filter(brick => brick.active).length <= 3 && game.phase === "playing" && previousRemaining > 3) announce("Final shields! Perfect returns expand the gold targets. Aim with the dashed return guide.");
    else if (game.collected.length !== lastCollected) announce(`${game.collected.length} of seven dragon balls collected.`);
    else if (game.phase !== previousPhase || lastAnnouncement === "training paused") announce("Aim with the paddle. Tap pulse or Space as the ball enters the return zone.");
    previousPhase = game.phase;
    lastCollected = game.collected.length;
    previousRemaining = game.bricks.filter(brick => brick.active).length;
    lastFeedback = game.feedbackAt;
  }

  function orb(star, x, y, size, opacity = 1) {
    const image = sprites[star - 1];
    context.save();
    context.globalAlpha = opacity;
    if (image?.complete && image.naturalWidth) context.drawImage(image, x - size / 2, y - size / 2, size, size);
    else {
      const gradient = context.createRadialGradient(x - size * .14, y - size * .18, 1, x, y, size / 2);
      gradient.addColorStop(0, "#ffe987");
      gradient.addColorStop(.6, palette.orange);
      gradient.addColorStop(1, "#d76019");
      context.fillStyle = gradient;
      context.beginPath(); context.arc(x, y, size / 2, 0, Math.PI * 2); context.fill();
      context.fillStyle = "#b33d21";
      context.font = "9px monospace"; context.textAlign = "center";
      context.fillText("★".repeat(star), x, y + 3, size * .8);
    }
    context.restore();
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
  }

  function shieldPath(x, y, width, height, cut = 3) {
    context.beginPath();
    context.moveTo(x + cut, y); context.lineTo(x + width - cut, y);
    context.lineTo(x + width, y + cut); context.lineTo(x + width, y + height - cut);
    context.lineTo(x + width - cut, y + height); context.lineTo(x + cut, y + height);
    context.lineTo(x, y + height - cut); context.lineTo(x, y + cut); context.closePath();
  }

  // One printed skyline per active wave. Keep the sky stationary during play
  // so the live ball and aim guide are the only fast, high-contrast objects.
  let printWave, scenery;
  function paintSky(g, wave, sky) {
    const hue = sky[2], dark = "#0c1734";
    const line = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    g.save();
    const cx = [271, 160, 88][wave-1], cy = wave === 2 ? 290 : 238;
    const glow = g.createRadialGradient(cx, cy, 8, cx, cy, 132);
    glow.addColorStop(0, hue + "6b"); glow.addColorStop(1, hue + "00");
    line(glow,0,100,360,300);
    g.globalAlpha = .43;
    for (let i=0; i<45; i++) {
      const x = 16+(i*97+29*wave)%326, y = 160+(i*31)%162;
      line(hue,x,y,1+i%2,1);
      if (i%8 === 2) { line(hue,x-2,y,5,1); line(hue,x,y-2,1,5); }
    }
    if (wave === 1) {
      // A banded midnight planet cut by two fine orbital tracks.
      g.globalAlpha = .62;
      g.fillStyle = "#112654"; g.beginPath(); g.arc(cx,cy,48,0,Math.PI*2); g.fill();
      for (let y=-46; y<=44; y+=5) {
        const half = Math.round(Math.sqrt(47**2-y*y));
        line(hue, cx-half, cy+y, 2*half, y < -20 ? 4 : y < 12 ? 2 : 1);
      }
      g.strokeStyle = hue;
      for (const r of [67,74]) {
        g.beginPath(); g.ellipse(cx,cy,r,14,-.38,0,Math.PI*2); g.stroke();
      }
    } else if (wave === 2) {
      // Eclipse, corona and three parallel atmospheric bands.
      g.globalAlpha = .7;
      g.strokeStyle = hue; g.lineWidth = 1.5;
      for (let i=0; i<56; i++) {
        const angle = i*Math.PI/28, x = Math.cos(angle), y = Math.sin(angle);
        const r = 52+(i%4)*6;
        g.beginPath(); g.moveTo(cx+47*x,cy+47*y); g.lineTo(cx+r*x,cy+r*y); g.stroke();
      }
      g.fillStyle = "#371b4b"; g.lineWidth = 4;
      g.beginPath(); g.arc(cx,cy,43,0,Math.PI*2); g.fill(); g.stroke();
      for (let i=0; i<3; i++) line(hue,89-i*5,cy+23+i*6,172,2);
    } else {
      // Aurora folded over the northern ridge.
      for (let x=0; x<360; x+=4) {
        const bottom = 241 + 47*Math.sin(x/70) - 15*Math.cos(x/31);
        const height = 58+19*Math.sin(x/18);
        const glow = g.createLinearGradient(0,bottom-height,0,bottom);
        glow.addColorStop(0,"#2ffed700"); glow.addColorStop(1,x<142?hue:"#67edff");
        line(glow,x,bottom-height,4,height);
      }
    }
    g.globalAlpha = .6;
    for (let row=0; row<2; row++) {
      let edge = row ? 345 : 310;
      for (let x=0; x<360; x+=6) {
        const y = Math.round(edge+10*Math.sin(x/22+wave)+25*Math.sin(x/57+row)-Math.abs(x-180)/5);
        line(row ? dark : "#293060",x,y,6,390-y);
        if (!row) line(hue,x,y,6,1);
      }
    }
    // Telescope station with stacked windows on the facing headland.
    const bank = wave === 3 ? 242 : 42;
    line(dark,bank-25,303,87,72);
    line(dark,bank+20,282,35,28);
    for (let i=0; i<7; i++) line(dark,bank+20+i*2,282-i*2,35-4*i,3);
    line(dark,bank-2,242,3,64);
    line(dark,bank-8,261,15,2);
    line(hue,bank-2,239,3,3);
    for (let i=0; i<9; i++) line(hue,bank-17+i*8,311,4,2);
    line(dark,0,343,360,137);
    g.globalAlpha = .35;
    for (let i=-6; i<=6; i++) {
      g.strokeStyle = hue; g.lineWidth = .8;
      g.beginPath(); g.moveTo(180+i*11,343); g.lineTo(180+i*83,455); g.stroke();
    }
    for (const y of [343,347,355,369,391,422]) line(hue,0,y,360,1);
    g.restore();
  }

  function skyline(sky) {
    if (game.wave !== printWave) {
      const sheet = canvas.ownerDocument?.createElement("canvas");
      const painter = sheet?.getContext("2d");
      if (!painter) return paintSky(context,game.wave,sky);
      sheet.width = game.width; sheet.height = game.height;
      paintSky(painter,game.wave,sky);
      scenery = sheet; printWave = game.wave;
    }
    context.save();
    context.imageSmoothingEnabled = false;
    context.drawImage(scenery,0,0);
    context.restore();
  }

  function drawArena(width, height) {
    const sky = palette.skies[game.wave - 1];
    const backdrop = context.createLinearGradient(0, 0, 0, height);
    backdrop.addColorStop(0, "#111d40"); backdrop.addColorStop(.5, sky[0]); backdrop.addColorStop(1, sky[1]);
    context.fillStyle = backdrop; context.fillRect(0, 0, width, height);
    if (arena?.complete && arena.naturalWidth && arena.naturalHeight) {
      const scale = Math.max(width / arena.naturalWidth, height / arena.naturalHeight);
      const imageWidth = arena.naturalWidth * scale, imageHeight = arena.naturalHeight * scale;
      context.save(); context.globalAlpha = .28;
      context.drawImage(arena, (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight);
      context.restore();
    }
    skyline(sky);
    const shade = context.createLinearGradient(0, 0, 0, 226);
    shade.addColorStop(0, "#080e26ed");
    shade.addColorStop(.68, "#09142eaa");
    shade.addColorStop(1, "#09142e00");
    context.fillStyle = shade; context.fillRect(0, 0, width, 226);
    // An inset instrument rail leaves the entire launch and return lane clear.
    context.save();
    context.fillStyle = "#152d4b";
    shieldPath(74,3,212,34,12); context.fill();
    context.strokeStyle = "#477397"; context.lineWidth = 1; context.stroke();
    for (const side of [-1,1]) {
      const start = width/2 + side*113;
      for (let i=0; i<3; i++) {
        const filled = i < (side < 0 ? game.wave : game.lives);
        context.fillStyle = filled ? side < 0 ? sky[2] : palette.orange : "#334467";
        context.fillRect(start+side*16*i,17,side*12,9);
        context.fillStyle = filled ? palette.ink : "#486182";
        context.fillRect(start+side*16*i,17,side*12,2);
      }
      context.fillStyle = palette.muted;
      context.textAlign = "center";
      context.font = 'bold 9px "Plex Mono", monospace';
      context.fillText(side < 0 ? "ZONE" : "LIVES",width/2+side*133,11);
    }
    context.restore();
    context.fillStyle = "rgba(9, 20, 46, .42)"; context.fillRect(0, 397, width, height - 397);
    context.save();
    context.strokeStyle = palette.blue; context.lineWidth = 2; context.globalAlpha = .5;
    context.beginPath();
    context.moveTo(10, 49); context.lineTo(10, height - 33); context.lineTo(25, height - 21);
    context.moveTo(width - 10, 49); context.lineTo(width - 10, height - 33); context.lineTo(width - 25, height - 21);
    context.stroke();
    context.fillStyle = palette.orange; context.globalAlpha = .8;
    for (let y = 222; y < height - 48; y += 48) {
      context.fillRect(8, y, 5, 12); context.fillRect(width - 13, y, 5, 12);
    }
    context.restore();
  }

  function drawShield(brick) {
    const { x, y, width, height } = brick;
    const damaged = brick.health < brick.maxHealth;
    const edge = palette.gems[brick.star - 1];
    const target = engine.shieldBounds(game, brick);
    if (target !== brick) {
      context.save(); context.fillStyle = "#ffd75e"; context.strokeStyle = "#fff6c3"; context.lineWidth = 1.5;
      // Gold wings are a real rectangular target. Keep every visible corner
      // on the shared collision bounds; the jewel inside may stay beveled.
      context.fillRect(target.x, target.y, target.width, target.height);
      context.strokeRect(target.x + .75, target.y + .75, target.width - 1.5, target.height - 1.5);
      context.fillStyle = "#825414";
      context.fillRect(target.x + 3, target.y + 7, 3, target.height - 14);
      context.fillRect(target.x + target.width - 6, target.y + 7, 3, target.height - 14);
      context.restore();
    }
    context.save();
    // A beveled housing surrounds the orb. Armour is visible as solid end caps,
    // not just a colour difference; broken caps remain split after a hit.
    const metal = context.createLinearGradient(0, y, 0, y + height);
    metal.addColorStop(0, "#fff7df");
    metal.addColorStop(.2, edge);
    metal.addColorStop(.65, edge);
    metal.addColorStop(1, "#29486b");
    context.fillStyle = metal;
    shieldPath(x, y, width, height, 4); context.fill();
    context.strokeStyle = "#07172e"; context.lineWidth = 2;
    context.stroke();
    context.strokeStyle = "rgba(235, 247, 255, .65)";
    context.beginPath(); context.moveTo(x + 4, y + 1.5); context.lineTo(x + width - 4, y + 1.5); context.stroke();
    context.strokeStyle = "#030a16"; context.lineWidth = 2;
    context.beginPath(); context.moveTo(x + 4, y + height - 1.5); context.lineTo(x + width - 4, y + height - 1.5); context.stroke();

    for (const side of [-1, 1]) {
      const end = side < 0 ? x + 3 : x + width - 9;
      context.fillStyle = damaged ? "#355272" : "#203858";
      shieldPath(end, y + 3, 6, height - 6, 2); context.fill();
      context.fillStyle = edge;
      context.fillRect(end + (side < 0 ? 1 : 4), y + 5, 1, height - 10);
      if (damaged) {
        context.strokeStyle = "#080e19"; context.lineWidth = 2;
        context.beginPath(); context.moveTo(end, y + 8); context.lineTo(end + 3, y + 10); context.lineTo(end + 6, y + 7); context.stroke();
      }
    }
    // A dark socket and a thin energy ring make the warm core read at phone size.
    const coreX = x + width / 2, coreY = y + height / 2 - 2;
    context.fillStyle = "#070d1b";
    context.beginPath(); context.arc(coreX, coreY, 6.6, 0, Math.PI * 2); context.fill();
    context.strokeStyle = edge; context.lineWidth = .8;
    context.beginPath(); context.arc(coreX, coreY, 6.6, -.8, Math.PI - .8); context.stroke();
    context.beginPath(); context.arc(coreX, coreY, 6.6, Math.PI - .6, Math.PI * 2 - 1); context.stroke();
    // Countable pips and persistent cracks carry damage without animation or
    // colour discrimination. The remaining hit count is never decorative-only.
    const segmentWidth = 8, gap = 3, total = brick.maxHealth * segmentWidth + (brick.maxHealth - 1) * gap;
    for (let segment = 0; segment < brick.maxHealth; segment++) {
      const left = x + (width - total) / 2 + segment * (segmentWidth + gap);
      context.fillStyle = "#fff8dc"; context.strokeStyle = "#152444";
      context.globalAlpha = segment < brick.health ? 1 : .6;
      if (segment < brick.health) context.fillRect(left, y + height - 4, segmentWidth, 2);
      else context.strokeRect(left, y + height - 4, segmentWidth, 2);
    }
    context.globalAlpha = 1;
    if (damaged) {
      context.strokeStyle = "#ffdfae"; context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x + width - 11, y + 1); context.lineTo(x + width - 15, y + 5);
      context.lineTo(x + width - 10, y + 8); context.lineTo(x + width - 14, y + 12);
      context.moveTo(x + 10, y + 4); context.lineTo(x + 13, y + 8); context.lineTo(x + 9, y + 11);
      context.stroke();
    }
    // Rings are cleared when motion is disabled, so old hits cannot light up
    // again merely because the visitor re-enables decorative movement.
    if (decorative() && rings.length && game.lastHit?.id === brick.id) {
      const age = game.time - game.lastHit.time;
      if (age >= 0 && age < .22) {
        context.globalAlpha = (1 - age / .22) * .85;
        context.strokeStyle = palette.white; context.lineWidth = 1.5;
        shieldPath(x + 1, y + 1, width - 2, height - 2, 3); context.stroke();
      }
    }
    context.restore();
    orb(brick.star, coreX, coreY, 12);
  }

  function drawEffects(ball) {
    if (!decorative()) return;
    context.save();
    context.lineCap = "round";
    for (let index = 1; index < trail.length; index++) {
      const point = trail[index], previous = trail[index - 1];
      const strength = index / trail.length;
      context.globalAlpha = Math.min(1, point.life / .14) * strength * .65;
      context.strokeStyle = game.powerHits > 0 ? palette.blue : palette.orange; context.lineWidth = ball.radius * (1.8 * strength + .2);
      context.beginPath(); context.moveTo(previous.x, previous.y); context.lineTo(point.x, point.y); context.stroke();
      context.globalAlpha *= .8; context.strokeStyle = palette.white; context.lineWidth = Math.max(.7, strength * 2.5);
      context.stroke();
    }
    for (const ring of rings) {
      const progress = 1 - ring.life / ring.duration;
      context.globalAlpha = (1 - progress) * .8;
      context.strokeStyle = ring.orange ? palette.orange : palette.blue;
      context.lineWidth = 1.5 - progress;
      context.beginPath(); context.arc(ring.x, ring.y, 4 + progress * ring.radius, 0, Math.PI * 2); context.stroke();
    }
    for (const spark of sparks) {
      context.globalAlpha = Math.max(0, spark.life / spark.duration);
      context.fillStyle = spark.orange ? palette.orange : palette.blue;
      const length = 2 + spark.life / spark.duration * 4;
      context.beginPath();
      context.moveTo(spark.x + spark.dx * length, spark.y + spark.dy * length);
      context.lineTo(spark.x - spark.dy * 1.3, spark.y + spark.dx * 1.3);
      context.lineTo(spark.x - spark.dx * length, spark.y - spark.dy * length);
      context.lineTo(spark.x + spark.dy * 1.3, spark.y - spark.dx * 1.3);
      context.closePath(); context.fill();
    }
    context.restore();
  }

  function drawReturnGuide() {
    if (paused) return;
    const aim = engine.returnGuide(game);
    if (!aim) return;
    const finishing = game.bricks.filter(brick => brick.active).length <= 3;
    const { radius } = game.ball;
    // A quiet, short-lived aiming aid uses the actual return-angle rule. It
    // never steers the ball, changes collisions, or promises a moving catch.
    context.save();
    context.strokeStyle = palette.blue; context.lineWidth = 1;
    context.globalAlpha = .58; context.setLineDash([4, 6]);
    context.beginPath(); context.moveTo(aim.x, aim.y);
    let x = aim.x, y = aim.y, vx = aim.vx;
    const top = finishing ? 54 : aim.y - 100;
    for (let bounce = 0; bounce < 3 && y > top; bounce++) {
      const untilTop = (top - y) / aim.vy;
      const wall = vx > 0 ? game.width - radius : radius;
      const untilWall = (wall - x) / vx;
      const seconds = Math.min(untilTop, untilWall);
      x += vx * seconds; y += aim.vy * seconds;
      context.lineTo(x, y);
      if (untilTop <= untilWall) break;
      vx = -vx;
    }
    if (!finishing) {
      context.globalAlpha = .9; context.strokeStyle = "#07172e"; context.lineWidth = 4; context.stroke();
      context.strokeStyle = palette.blue; context.lineWidth = 1.5;
    }
    context.stroke();
    // A short arrow teaches that paddle position chooses the outgoing shot.
    // Only the final shields need the full board-length guide.
    if (!finishing) {
      const length = Math.hypot(vx, aim.vy), dx = vx / length, dy = aim.vy / length;
      context.setLineDash([]); context.globalAlpha = .9;
      context.beginPath(); context.moveTo(x - dx * 8 - dy * 4, y - dy * 8 + dx * 4);
      context.lineTo(x, y); context.lineTo(x - dx * 8 + dy * 4, y - dy * 8 - dx * 4); context.stroke();
      context.fillStyle = palette.white; context.strokeStyle = "#07172e"; context.lineWidth = 1.5;
      context.beginPath(); context.arc(aim.x, aim.y, 3, 0, Math.PI * 2); context.fill(); context.stroke();
    }
    context.restore();
  }

  function draw() {
    if (!dialog.open || !palette) return;
    const { width, height, paddle, ball } = game;
    context.clearRect(0, 0, width, height);
    drawArena(width, height);
    for (let star = 1; star <= 7; star++) {
      const x = width / 2 + (star - 4) * 28, collected = game.collected.includes(star);
      context.save();
      context.strokeStyle = collected ? palette.orange : palette.line;
      context.lineWidth = collected ? 1 : .7;
      context.beginPath(); context.arc(x, 20, 11.5, 0, Math.PI * 2); context.stroke();
      context.restore();
      orb(star, x, 20, 20, collected ? 1 : .22);
    }
    drawReturnGuide();
    for (const brick of game.bricks) if (brick.active) drawShield(brick);
    context.fillStyle = palette.muted; context.font = '10px "Plex Mono", monospace'; context.textAlign = "center";
    const remaining = game.bricks.filter(brick => brick.active).length;
    context.fillText(remaining > 0 && remaining <= 3 ? game.powerHits > 0 ? "GOLD TARGETS · FINISH THE ARENA!" : `${remaining} LEFT · PERFECT = WIDE TARGETS` : `${engine.arenas[game.wave - 1].toUpperCase()} / ${game.wave} OF ${game.totalWaves}`, width / 2, 46);
    drawEffects(ball);

    // The last 0.22s of descent is shown as a stable timing band, including
    // reduced motion. The pulse never changes paddle geometry or ball speed.
    if (game.phase === "playing") {
      const band = Math.max(20, Math.min(90, Math.max(0, ball.vy) * .22));
      const incoming = ball.vy > 0 && ball.y >= paddle.y - ball.radius - band && ball.y < paddle.y;
      context.save();
      context.fillStyle = incoming ? "rgba(109,220,255,.16)" : "rgba(109,220,255,.04)";
      context.fillRect(18, paddle.y - ball.radius - band, width - 36, band);
      context.fillStyle = incoming ? palette.ink : palette.muted;
      context.font = '10px "Plex Mono", monospace'; context.textAlign = "center";
      const hint = game.feedback === "perfect" && game.time - game.feedbackAt < 1 ? `PERFECT · ×${1 + Math.min(4, game.chain)}`
        : game.pulseUntil > game.time ? "PULSE ARMED" : incoming && game.time >= game.pulseReadyAt ? "PULSE NOW" : game.powerHits > 0 ? `${game.powerHits} POWERED HITS` : "PULSE ON THE RETURN";
      context.fillStyle = game.feedback === "perfect" && game.time - game.feedbackAt < 1 ? palette.orange : "#163050";
      roundRect(74, 359, 212, 25, 7); context.fill();
      context.fillStyle = game.feedback === "perfect" && game.time - game.feedbackAt < 1 ? "#152444" : palette.ink;
      context.font = 'bold 11px "Plex Mono", monospace';
      context.fillText(hint, width / 2, 375);
      // The two side rails mark the real return window. Gold arrows indicate
      // a usable pulse; a draining blue bar shows how long it stays armed.
      const top = paddle.y - ball.radius - band;
      const armed = game.pulseUntil > game.time;
      const ready = game.time >= game.pulseReadyAt;
      const cue = incoming && ready ? palette.orange : palette.blue;
      context.fillStyle = cue;
      context.globalAlpha = incoming || armed ? 1 : .45;
      for (const side of [-1, 1]) {
        const x = width / 2 + side * (width / 2 - 20);
        context.fillRect(x,top,3,band);
        context.fillRect(x,top,-13*side,2);
        context.fillRect(x,top+band-2,-13*side,2);
        if (incoming && ready) {
          for (let i=0; i<3; i++) {
            const y = top+band/2, tip = x-side*(7+i*4);
            context.fillRect(tip,y-6+i*2,3,12-i*4);
          }
        }
      }
      context.globalAlpha = 1;
      const charge = armed ? (game.pulseUntil-game.time)/.22
        : 1-Math.min(1,(game.pulseReadyAt-game.time)/.7);
      if (!ready) {
        context.fillStyle = "#0a1535"; context.fillRect(74,381,212,3);
        context.fillStyle = armed ? palette.blue : "#a89bd8";
        context.fillRect(74,381,Math.min(1,charge)*212,3);
      }
      // Countable charges make the perfect-return reward visible even without
      // particles, motion, or distinguishing the ball's colour.
      if (game.powerHits > 0) for (let charge = 0; charge < 3; charge++) {
        const x = width / 2 - 15 + charge * 11;
        context.strokeStyle = palette.orange; context.lineWidth = 1;
        context.fillStyle = charge < game.powerHits ? palette.orange : "#163050";
        context.fillRect(x, 388, 8, 4); context.strokeRect(x, 388, 8, 4);
      }
      context.restore();
    }

    context.save();
    const left = paddle.x - paddle.width / 2;
    // The catch platform has a static halo too; reduced motion retains the
    // same aiming silhouette, bright front edge, and clear collision surface.
    context.fillStyle = "rgba(109, 220, 255, .09)";
    roundRect(left - 6, paddle.y - 4, paddle.width + 12, paddle.height + 10, 8); context.fill();
    context.fillStyle = palette.blue; context.strokeStyle = "#07172e"; context.lineWidth = 2;
    shieldPath(left, paddle.y, paddle.width, paddle.height, 4); context.fill(); context.stroke();
    context.fillStyle = game.pulseUntil > game.time ? palette.orange : palette.blue; context.fillRect(left + 5, paddle.y, paddle.width - 10, 2);
    context.fillStyle = palette.ink; context.fillRect(left + 11, paddle.y + 1, paddle.width - 22, 1);
    // Split polished caps keep the exact collision edge legible. The centre
    // notch and three small cuts on each wing give off-centre aiming marks.
    context.fillStyle = "#244877";
    context.fillRect(left+4,paddle.y+4,paddle.width-8,5);
    const activePulse = game.pulseUntil > game.time;
    context.fillStyle = activePulse ? palette.orange : palette.blue;
    for (const side of [-1,1]) {
      for (let i=0; i<3; i++) {
        const x = paddle.x + (16+4*i)*side;
        context.fillRect(x,paddle.y+5,2,2);
      }
    }
    context.fillStyle = palette.white;
    context.fillRect(paddle.x-3,paddle.y+4,6,2);
    context.fillRect(paddle.x-1,paddle.y+6,2,2);

    if (decorative() && catchLight > 0) {
      const progress = 1 - catchLight / .3;
      const perfectCatch = game.feedback === "perfect" && game.time - game.feedbackAt < .3;
      context.globalAlpha = (1 - progress) * .65; context.strokeStyle = perfectCatch ? palette.orange : palette.blue;
      context.lineWidth = 2 - progress;
      roundRect(left - 3 - progress * 11, paddle.y - 3 - progress * 5, paddle.width + 6 + progress * 22, paddle.height + 6 + progress * 10, 8);
      context.stroke();
      if (perfectCatch) {
        context.lineWidth = 2;
        for (const side of [-1, 1]) {
          const x = paddle.x + side * (paddle.width / 2 + 7 + progress * 12);
          context.beginPath(); context.moveTo(x, paddle.y + 4);
          context.lineTo(x + side * 7, paddle.y - 5 - progress * 7); context.stroke();
        }
      }
    }
    context.restore();

    if (!terminal()) {
      context.save();
      context.fillStyle = "rgba(255, 173, 72, .15)";
      context.beginPath(); context.arc(ball.x, ball.y, ball.radius + 5, 0, Math.PI * 2); context.fill();
      context.shadowColor = palette.orange; context.shadowBlur = decorative() ? 16 : 0;
      context.fillStyle = game.powerHits > 0 ? palette.blue : palette.orange;
      context.beginPath(); context.arc(ball.x, ball.y, ball.radius + 1, 0, Math.PI * 2); context.fill();
      context.shadowBlur = 0; context.fillStyle = palette.white;
      context.beginPath(); context.arc(ball.x - .6, ball.y - .6, ball.radius * .68, 0, Math.PI * 2); context.fill();
      context.restore();
    }
    if (decorative()) for (const flight of collections) {
      const progress = 1 - flight.life / flight.duration, eased = 1 - (1 - progress) ** 3;
      const targetX = width / 2 + (flight.star - 4) * 28;
      const x = flight.x + (targetX - flight.x) * eased;
      const y = flight.y + (20 - flight.y) * eased - Math.sin(progress * Math.PI) * 25;
      context.save(); context.shadowColor = palette.orange; context.shadowBlur = 12;
      orb(flight.star, x, y, 14 + progress * 6, Math.min(1, flight.life * 8));
      context.restore();
    }

    context.font = '11px "Plex Mono", monospace'; context.textAlign = "center";
    context.fillStyle = palette.muted;
    context.fillText("move paddle · catch off-centre to aim", width / 2, height - 12);
    if (paused || game.phase !== "playing") {
      const title = paused ? "time stands still" : game.phase === "clear" ? "arena cleared" : game.phase === "won" ? "wish granted" : game.phase === "lost" ? "another round?" : game.lives < 3 ? "ki scattered" : "master the return";
      const subtitle = paused ? "resume when you’re ready" : game.phase === "clear" ? `${engine.arenas[game.wave - 1]} mastered · next / +1 life` : game.phase === "won" ? `${game.perfects} perfect returns · ${game.score * 15} power` : game.phase === "lost" ? "even saiyans need practice" : game.lives < 3 ? `${game.lives} ${game.lives === 1 ? "life" : "lives"} left · tap / space to release` : "launch / pulse just before contact";
      context.save();
      const mid = height * .49;
      context.fillStyle = "#121334";
      shieldPath(30,mid-34,width-60,80,12); context.fill();
      context.fillStyle = "#fff4d5"; context.strokeStyle = palette.orange; context.lineWidth = 3;
      shieldPath(34, height * .49 - 33, width - 68, 72, 9); context.fill(); context.stroke();
      for (const side of [-1,1]) {
        context.fillStyle = "#cb6650";
        context.fillRect(width/2 + side*22, mid-23, 96*side, 1);
        for (let i=0; i<3; i++) {
          context.fillStyle = i < game.wave ? "#bd3e38" : "#e6a764";
          context.fillRect(width/2+side*(3+6*i), mid-24, 4*side, 4);
        }
        context.fillStyle = "#783457";
        for (let i=0; i<4; i++) context.fillRect(width/2+side*(124-i*2),mid-10+2*i,3,14-4*i);
      }
      context.fillStyle = "#19294b"; context.font = 'bold 18px "Plex Mono", monospace';
      context.fillText(title, width / 2, height * .49 + 4, 211);
      context.fillStyle = "#355274"; context.font = '10px "Plex Mono", monospace';
      context.fillText(subtitle, width / 2, height * .49 + 23, 266);
      context.restore();
    }
  }

  function resize() {
    if (!dialog.open) return;
    const bounds = canvas.getBoundingClientRect();
    if (pointer && layoutBounds && ["width", "height", "left", "top"].some(key => bounds[key] !== layoutBounds[key])) releasePointer();
    layoutBounds = { width: bounds.width, height: bounds.height, left: bounds.left, top: bounds.top };
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(bounds.width * ratio));
    const height = Math.max(1, Math.round(bounds.height * ratio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    context.setTransform(canvas.width / game.width, 0, 0, canvas.height / game.height, 0, 0);
    draw();
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = null;
    accumulator = 0;
  }

  function inputTime(event) {
    const now = performance.now(), timestamp = Number(event?.timeStamp);
    // DOM events normally share performance.now()'s time origin. Reject stale
    // or legacy epoch timestamps rather than importing another clock domain.
    return Number.isFinite(timestamp) && timestamp >= now - 1000 && timestamp <= now + 1 ? timestamp : now;
  }

  function schedule(time = performance.now()) {
    if (!frame && active() && (game.phase === "playing" || (!terminal() && direction()))) {
      if (lastTime === null) lastTime = time;
      frame = requestAnimationFrame(tick);
    }
  }

  function clearEffects() {
    trail = []; sparks = []; rings = []; collections = []; catchLight = 0;
  }

  function impact(brick) {
    const hit = game.lastHit?.id === brick.id ? game.lastHit : null;
    const x = hit?.x ?? brick.x + brick.width / 2, y = hit?.y ?? brick.y + brick.height / 2;
    const orange = !brick.active;
    rings.push({ x, y, life: .34, duration: .34, radius: orange ? 24 : 17, orange });
    if (rings.length > 16) rings.splice(0, rings.length - 16);
    for (let index = 0; index < (orange ? 10 : 6); index++) {
      const angle = index * Math.PI * 2 / (orange ? 10 : 6) + brick.id * .73;
      const dx = Math.cos(angle), dy = Math.sin(angle), speed = 35 + index % 3 * 21;
      sparks.push({ x, y, dx, dy, vx: dx * speed, vy: dy * speed, life: .42, duration: .42, orange });
    }
    if (sparks.length > 96) sparks.splice(0, sparks.length - 96);
  }

  function advanceClock(time) {
    if (!active()) return;
    // Consume elapsed foreground time in fixed steps. A bounded catch-up budget
    // covers ordinary frame stalls without a runaway loop after a long suspension.
    const seconds = lastTime === null ? 0 : Math.min(.25, Math.max(0, (time - lastTime) / 1000));
    // An already queued rAF may be older than a just-flushed input event.
    // Never rewind the clock or count that interval twice.
    lastTime = Math.max(lastTime ?? time, time);
    const phaseBefore = game.phase;
    accumulator += seconds;
    while (accumulator + 1e-10 >= fixedStep) {
      if (!terminal() && direction()) engine.movePaddle(game, game.paddle.x + direction() * 330 * fixedStep);
      if (game.phase === "playing") {
        const descending = game.ball.vy > 0;
        engine.step(game, fixedStep);
        if (decorative() && descending && game.ball.vy < 0 && game.ball.y > game.paddle.y - 20) catchLight = .3;
      }
      accumulator = Math.max(0, accumulator - fixedStep);
    }
    if (game.phase !== phaseBefore) clearEffects();
    if (game.phase === "playing") {
      if (decorative()) {
        trail = trail.filter(point => { point.life -= seconds; return point.life > 0; });
        if (seconds > 0) trail.push({ x: game.ball.x, y: game.ball.y, life: .14 });
        if (trail.length > 18) trail.splice(0, trail.length - 18);
        sparks = sparks.filter(spark => {
          spark.life -= seconds; spark.x += spark.vx * seconds; spark.y += spark.vy * seconds;
          spark.vy += 35 * seconds;
          return spark.life > 0;
        });
        rings = rings.filter(ring => { ring.life -= seconds; return ring.life > 0; });
        collections = collections.filter(flight => { flight.life -= seconds; return flight.life > 0; });
        catchLight = Math.max(0, catchLight - seconds);
        for (const brick of game.bricks) {
          if ((previousHealth.get(brick.id) ?? brick.health) > brick.health) impact(brick);
        }
        for (const star of game.collected) {
          if (previousCollections.has(star)) continue;
          const source = game.bricks.find(brick => brick.star === star && (previousHealth.get(brick.id) ?? brick.health) > brick.health);
          collections.push({ star, x: source ? source.x + source.width / 2 : game.width / 2,
            y: source ? source.y + source.height / 2 : 100, life: .7, duration: .7 });
        }
        if (collections.length > 7) collections.splice(0, collections.length - 7);
      } else clearEffects();
    }
    // Hits and collections hidden by reduced motion must never replay later.
    for (const brick of game.bricks) previousHealth.set(brick.id, brick.health);
    previousCollections = new Set(game.collected);
    updateUI();
  }

  function flushInput(event) {
    if (lastTime !== null && active()) advanceClock(inputTime(event));
  }

  function tick(time) {
    frame = 0;
    if (!active()) { lastTime = null; return; }
    advanceClock(time);
    draw();
    schedule();
    if (!frame) { lastTime = null; accumulator = 0; }
  }

  function reset() {
    stop();
    releasePointer();
    engine.reset(game);
    best = mergeRecords(best, readRecord()); resultSaved = false; newBest = false; lastFeedback = -10;
    previousHealth = new Map(game.bricks.map((brick) => [brick.id, brick.health]));
    previousPhase = game.phase;
    lastCollected = 0; previousRemaining = game.bricks.length;
    previousCollections = new Set();
    keys.clear(); clearEffects(); paused = false;
  }

  function release(event) {
    if (!dialog.open || document.hidden || paused) return;
    const wasPlaying = game.phase === "playing";
    flushInput(event);
    // An input arriving at the end of a flight must leave the new result or
    // ready serve visible; starting another round needs a fresh action.
    if (wasPlaying) { if (game.phase === "playing") engine.pulse(game); updateUI(); draw(); return; }
    if (game.phase === "clear") {
      stop(); releasePointer(); keys.clear(); clearEffects();
      engine.nextArena(game);
      previousHealth = new Map(game.bricks.map(brick => [brick.id, brick.health]));
      previousCollections = new Set(); lastCollected = 0; previousRemaining = game.bricks.length;
      updateUI(); draw(); return;
    }
    if (terminal()) reset();
    if (game.phase !== "ready") return;
    paused = false;
    engine.launch(game);
    updateUI(); draw(); schedule(inputTime(event));
  }

  function setPaused(next, event) {
    // Completed rounds retain their result when the visitor changes tabs.
    if (terminal()) return;
    if (next) flushInput(event);
    if (terminal()) { keys.clear(); releasePointer(); stop(); draw(); return; }
    paused = next;
    engine.cancelPulse(game);
    keys.clear();
    releasePointer();
    stop();
    updateUI(); draw();
    if (!paused) schedule(inputTime(event));
  }

  function releasePointer() {
    if (pointer && canvas.hasPointerCapture?.(pointer.id)) canvas.releasePointerCapture(pointer.id);
    pointer = null;
  }

  function close() { if (dialog.open) dialog.close(); }

  function cleanup() {
    stop(); keys.clear(); releasePointer(); clearEffects(); engine.cancelPulse(game);
    if (dialog.open) return;
    const arcadeOpen = ["arcade-dialog", "piccolo-dialog", "platformer-dialog", "goku-dialog", "game-loading-dialog"].some(id => document.getElementById(id)?.open);
    if (!arcadeOpen) opener?.focus?.({ preventScroll: true });
    opener = null;
    if (!arcadeOpen) delete root.dataset.training;
    window.dispatchEvent(new CustomEvent("portfolio:training", { detail: { open: arcadeOpen } }));
  }

  function open(trigger = document.activeElement) {
    if (dialog.open) { canvas.focus({ preventScroll: true }); return; }
    opener = trigger instanceof HTMLElement ? trigger : document.activeElement;
    reset(); colors();
    root.dataset.training = "open";
    dialog.showModal();
    loadSprites();
    window.dispatchEvent(new CustomEvent("portfolio:training", { detail: { open: true } }));
    resize(); updateUI(); canvas.focus({ preventScroll: true });
  }

  function move(event) {
    const bounds = canvas.getBoundingClientRect();
    if (!pointer || !bounds.width || paused || terminal()) return;
    flushInput(event);
    if (terminal()) return;
    const delta = (event.clientX - pointer.lastX) / bounds.width * game.width;
    // Incremental drag preserves the grab point and reverses immediately at an
    // edge. The finger can stay clear of the paddle and incoming ball.
    pointer.lastX = event.clientX;
    engine.movePaddle(game, game.paddle.x + delta);
    draw();
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!dialog.open || !event.isPrimary || event.button !== 0 || pointer || paused || terminal()) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, moved: false, ready: game.phase === "ready" };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (pointer?.id !== event.pointerId) return;
    event.preventDefault();
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 8) pointer.moved = true;
    move(event);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (pointer?.id !== event.pointerId) return;
    event.preventDefault();
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 8) pointer.moved = true;
    // The release can contain a final position with no delivered pointermove.
    move(event);
    const tapped = !pointer.moved && pointer.ready;
    releasePointer();
    if (tapped && game.phase === "ready") release(event);
  });
  canvas.addEventListener("pointercancel", event => { if (pointer?.id === event.pointerId) releasePointer(); });
  canvas.addEventListener("lostpointercapture", event => { if (pointer?.id === event.pointerId) pointer = null; });

  // Capture only the game's keys while its modal is open, so the portfolio wheel stays put.
  document.addEventListener("keydown", (event) => {
    if (!dialog.open) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "Escape") { event.stopImmediatePropagation(); return; }
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (!["ArrowLeft", "ArrowRight", "a", "d", " ", "p"].includes(key)) return;
    if (key === " " && event.target instanceof Element && event.target.closest("button")) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (key === " ") { if (!event.repeat) release(event); return; }
    if (key === "p") { if (!event.repeat && !terminal()) setPaused(!paused, event); return; }
    if (paused || terminal()) return;
    // A reset, pause or focus loss clears held keys. OS repeat events must not
    // resurrect that old press after play resumes; wait for a fresh keydown.
    if (event.repeat && !keys.has(key)) return;
    flushInput(event);
    if (terminal()) return;
    keys.add(key);
    if (!event.repeat) engine.movePaddle(game, game.paddle.x + direction() * 12);
    draw(); schedule(inputTime(event));
  }, true);
  document.addEventListener("keyup", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!dialog.open || !keys.has(key)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    flushInput(event);
    keys.delete(key);
    draw();
    if (game.phase !== "playing") { stop(); schedule(inputTime(event)); }
  }, true);
  action?.addEventListener("click", event => { release(event); canvas.focus({ preventScroll: true }); });
  pause?.addEventListener("click", event => setPaused(!paused, event));
  dialog.querySelectorAll("[data-training-close]").forEach((button) => button.addEventListener("click", close));
  if (!window.PortfolioGames) document.querySelectorAll("[data-training-open]").forEach((button) => button.addEventListener("click", () => open(button)));
  dialog.addEventListener("cancel", (event) => { event.stopPropagation(); if (window.PortfolioGames) { event.preventDefault(); window.PortfolioGames.run("choose", opener); } });
  dialog.addEventListener("close", cleanup);
  window.addEventListener("resize", resize);
  window.addEventListener("blur", () => { if (dialog.open) setPaused(true); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && dialog.open) setPaused(true); });
  window.addEventListener("pagehide", () => { if (dialog.open) setPaused(true); stop(); keys.clear(); releasePointer(); });
  window.addEventListener("portfolio:view", () => { if (dialog.open) close(); });
  window.addEventListener("portfolio:preferences", () => { colors(); if (!decorative()) clearEffects(); draw(); });
  reducedMotion.addEventListener("change", () => { clearEffects(); draw(); });
  new ResizeObserver(resize).observe(canvas);
  window.PortfolioTraining = Object.freeze({ open, close });
})();
