/* Harbour Arcade. The shelf and a single controller are shared by all four games. */
(() => {
  'use strict';
  const carts = {
    wake: {
      title: 'Wake 64', genre: 'Racing', art: '/assets/wake.webp', engine: 'HarbourWake',
      action: 'Boost', goal: 'Beat both boats to the lighthouse.',
      tip: 'Take green gates and gold ramps to refill your boost.',
    },
    puffin: {
      title: 'Puffin Peak', genre: 'Platformer', art: '/assets/puffin.webp', engine: 'HarbourPuffin',
      action: 'Jump', goal: 'Follow the fish to the lighthouse.',
      tip: 'Hold Jump to glide and ride updrafts. Flags save your place.',
    },
    sonar: {
      title: 'Deep Signal', genre: 'Exploration', art: '/assets/sonar.webp', engine: 'HarbourSonar',
      action: 'Ping', goal: 'Recover four logs before your air runs out.',
      tip: 'Ping to find logs and repel jellyfish. Bubbles refill air.',
    },
    orbit: {
      title: 'Aurora X', genre: 'Shooter', art: '/assets/orbit.webp', engine: 'HarbourOrbit',
      action: 'Reflect', goal: 'Clear three waves and take down the mothership.',
      tip: 'Auto-fire is on. Tap Reflect just before impact when the mint arc is lit.',
    },
  };
  const dialog = document.getElementById('arcade-dialog');
  const find = selector => dialog.querySelector(selector);
  const shelf = find('#arcade-picker'), grid = find('.deck-grid'), heading = find('#arcade-title');
  const screen = find('#arcade-console'), canvas = find('canvas'), ctx = canvas.getContext('2d', {alpha:false});
  const start = find('#deck-start'), restart = find('#deck-restart'), pause = find('#deck-pause');
  const hint = find('#deck-hint'), result = find('#deck-result'), record = find('#deck-record');
  const points = find('#deck-points'), status = find('#deck-status'), back = find('#arcade-back');
  const pad = find('#deck-pad'), speaker = find('#deck-sound');
  const keys = [...pad.querySelectorAll('[data-key]')];
  const held = {}, inputs = new Map();
  let pressed = {}, mode, cart, game, state, frame, previous, elapsed;
  let audio, enabled = false;
  const voices = {
    pick:[740,1110,.1], hit:[160,44,.2], jump:[290,680,.13], shot:[330,65,.09],
    boost:[106,475,.21], clear:[523,1568,.46], ping:[988,980,.28],
  };
  function sound(name) {
    if (!enabled || !voices[name]) return;
    const [from,to,duration] = voices[name], t = audio.currentTime;
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.type = name === 'ping' ? 'sine' : 'triangle';
    tone.frequency.setValueAtTime(from,t);
    tone.frequency.exponentialRampToValueAtTime(to,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(.11,t+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    tone.connect(gain).connect(audio.destination);
    tone.start(); tone.stop(t+duration);
  }
  speaker.hidden = !window.AudioContext;
  speaker.addEventListener('click', event => {
    if (event.detail && state === 'playing') canvas.focus({preventScroll:true});
    try {
      audio ||= new AudioContext();
      enabled = !enabled;
      if (enabled) { audio.resume().catch(() => {}); sound('pick'); }
      speaker.textContent = enabled ? 'Sound on' : 'Sound off';
      speaker.setAttribute('aria-pressed', String(enabled));
    } catch { enabled = false; speaker.hidden = true; }
  });

  const session = {};
  function best(score = 0) {
    const id = 'harbour.v1.' + mode;
    let old = session[id] || 0;
    try {
      const value = Number(localStorage.getItem(id));
      if (Number.isSafeInteger(value) && value > old) old = value;
      if (score > old) localStorage.setItem(id, String(score));
    } catch { /* Private browsing still gets a session record. */ }
    session[id] = Math.max(old, score);
    record.textContent = score > old ? 'New best · ' + score : 'Best · ' + session[id];
  }

  // Track each finger and physical key separately. Releasing one must not
  // cancel an action still held by another finger or the keyboard.
  function input(source, key) {
    if (key && !held[key]) pressed[key] = true;
    if (key) inputs.set(source,key); else inputs.delete(source);
    const active = [...inputs.values()];
    for (const button of keys) {
      const k = button.dataset.key;
      const down = active.includes(k);
      if (down !== held[k]) {
        held[k] = down;
        button.classList.toggle('held',down);
      }
    }
  }
  function stop() {
    cancelAnimationFrame(frame);
    inputs.clear(); input(null,null); pressed = {};
  }
  function draw() {
    ctx.save(); game.draw(ctx); ctx.restore();
    const stats = game.stats();
    if (stats.ghost && !stats.end) {
      const label = 'Ghost · ' + stats.ghost;
      if (record.textContent !== label) record.textContent = label;
    }
    const score = String(stats.score).padStart(5,'0');
    if (points.textContent !== score) points.textContent = score;
    if (status.textContent !== stats.status) status.textContent = stats.status;
    if (stats.end) {
      best(stats.score);
      setState(stats.end);
      result.textContent = stats.end === 'win' ? 'You win!' : 'Game over';
      hint.textContent = stats.message;
    }
  }
  function tick(time) {
    if (state !== 'playing' || !dialog.open) return;
    // Preserve physics across refresh rates and bound catch-up on slow CPUs.
    elapsed += Math.min((time-previous)/1000,.1);
    previous = time;
    if (elapsed >= 1/60) {
      while (elapsed >= 1/60) {
        game.step(1/60,held,pressed);
        pressed = {};
        elapsed -= 1/60;
      }
      draw();
    }
    if (state === 'playing') frame = requestAnimationFrame(tick);
  }
  function setState(next) {
    stop();
    state = dialog.dataset.state = next;
    const running = next === 'playing';
    start.parentElement.hidden = running;
    pad.hidden = !running;
    restart.hidden = next !== 'paused';
    start.textContent = next === 'ready' ? 'Start' : next === 'paused' ? 'Resume' : 'Play again';
    result.textContent = next === 'ready' ? cart.goal : next === 'paused' ? 'Paused' : '';
    const controls = (mode === 'sonar' ? 'Arrows' : '← →') + ' to move · Space to ' + cart.action.toLowerCase() + ' · P to pause';
    hint.textContent = running ? (last.connected ? 'Stick to move · A to ' + cart.action.toLowerCase() + ' · Start to pause'
      : matchMedia('(pointer: coarse)').matches ? cart.tip : controls) : cart.tip;
    if (running) {
      elapsed = 0; previous = performance.now();
      canvas.focus({preventScroll:true});
      frame = requestAnimationFrame(tick);
    } else start.focus({preventScroll:true});
  }
  function reset() {
    const print = document.getElementById('ticket-print')?.dataset.print;
    game = window[cart.engine]({
      stamp: print?.match(/../g).map(byte => parseInt(byte,16)),
      sound, reduced: document.documentElement.dataset.motion === 'paused' || matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    best();
    draw();
  }
  function play(fresh = false) {
    if (!dialog.open || !cart || !ctx) return;
    if (fresh || state === 'loss' || state === 'win') reset();
    sound('pick');
    setState('playing');
  }
  function suspend() {
    if (state === 'playing' && dialog.open) setState('paused');
  }
  function showShelf() {
    stop(); game = cart = null;
    state = dialog.dataset.state = 'shelf';
    screen.hidden = back.hidden = true;
    shelf.hidden = find('.deck-brand').hidden = false;
    heading.textContent = 'Harbour Arcade';
    if (!grid.children.length) {
      for (const [id,info] of Object.entries(carts)) {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'game-choice'; button.id = 'game-pick-'+id;
        button.dataset.game = id;
        button.innerHTML = '<img width="540" height="360" alt=""><span><strong></strong><small></small></span>';
        button.querySelector('img').src = info.art;
        button.querySelector('strong').textContent = info.title;
        button.querySelector('small').textContent = info.genre;
        button.addEventListener('click', () => {
          sound('pick');
          window.PortfolioGames.run(id, button);
        });
        grid.append(button);
      }
    }
    (find('#game-pick-'+mode) || grid.firstElementChild).focus({preventScroll:true});
    dialog.scrollTop = 0;
  }
  function open(id) {
    stop();
    if (id === 'choose') {
      if (!dialog.open) dialog.showModal();
      showShelf();
      connect();
      return;
    }
    mode = dialog.dataset.game = id;
    cart = carts[id];
    screen.hidden = back.hidden = false;
    shelf.hidden = find('.deck-brand').hidden = true;
    heading.textContent = cart.title;
    canvas.setAttribute('aria-label', cart.title+' game');
    find('[data-key=a]').textContent = cart.action;
    find('[data-key=up]').hidden = find('[data-key=down]').hidden = id !== 'sonar';
    if (ctx) reset();
    if (!dialog.open) dialog.showModal();
    setState('ready');
    connect();
    start.disabled = !ctx;
    if (!ctx) hint.textContent = 'This browser cannot draw the game. Try a browser with Canvas enabled.';
    dialog.scrollTop = 0;
  }
  function leave() {
    stop();
    window.PortfolioGames.close();
  }
  start.addEventListener('click', () => play());
  restart.addEventListener('click', () => play(true));
  pause.addEventListener('click', suspend);
  back.addEventListener('click', showShelf);
  find('#arcade-close').addEventListener('click', leave);
  dialog.addEventListener('cancel', event => {
    event.preventDefault(); event.stopPropagation();
    if (state === 'shelf') leave(); else showShelf();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) { stop(); state = null; cart = game = null; }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
  window.addEventListener('blur', suspend);
  window.addEventListener('pagehide', suspend);

  // Poll only when a standard gamepad is present and the arcade is visible.
  let padFrame, last = {};
  function controller() {
    padFrame = 0;
    if (!dialog.open || document.hidden || !document.hasFocus()) return;
    let device;
    try { device = Array.from(navigator.getGamepads()).find(p => p?.mapping === 'standard'); }
    catch { return; }
    if (!device) {
      if (last.connected) suspend();
      last = {};
      return;
    }
    const [x,y] = device.axes, button = n => device.buttons[n]?.pressed;
    const now = {connected:true, left:button(14) || x<-.45, right:button(15) || x>.45,
      up:button(12) || y<-.45, down:button(13) || y>.45,
      a:button(0), back:button(1), start:button(9)};
    const tap = key => now[key] && !last[key];
    if (tap('back')) {
      if (state === 'shelf') leave(); else showShelf();
    } else if (state === 'shelf') {
      const i = Math.max(0,[...grid.children].indexOf(document.activeElement));
      const step = tap('left') ? -1 : tap('right') ? 1 : tap('up') || tap('down') ? 2 : 0;
      const choice = grid.children[(i+step+4)%4];
      if (step) choice.focus();
      if (tap('a') || tap('start')) choice.click();
    } else if (state === 'playing') {
      if (tap('start')) suspend();
      else for (const key of ['left','right','up','down','a']) {
        const down = key === 'a' ? last.a : inputs.has('pad-'+key);
        if (now[key] !== down) input('pad-'+key,now[key] ? key : null);
      }
    } else if (tap('a') || tap('start')) play();
    last = now;
    if (dialog.open) padFrame = requestAnimationFrame(controller);
  }
  function connect() {
    if (navigator.getGamepads && dialog.open && !padFrame) padFrame = requestAnimationFrame(controller);
  }
  window.addEventListener('gamepadconnected', connect);
  window.addEventListener('focus', connect);
  document.addEventListener('visibilitychange', connect);

  const bindings = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down',
    a:'left', d:'right', w:'up', s:'down', ' ':'a', z:'a' };
  dialog.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    if (state === 'shelf') {
      const offset = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[e.key];
      const i = [...grid.children].indexOf(e.target);
      if (offset && i >= 0) {
        e.preventDefault();
        grid.children[(i+offset+4)%4].focus();
      }
      return;
    }
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === 'p' && !e.repeat && ['paused','playing'].includes(state)) {
      e.preventDefault();
      if (state === 'playing') suspend(); else play();
      return;
    }
    if (state !== 'playing' || !Object.hasOwn(bindings,key)) return;
    if (key === ' ' && e.target.matches('button:not([data-key])')) return;
    e.preventDefault();
    if (!e.repeat) input(e.code || key,bindings[key]);
  });
  window.addEventListener('keyup', e => {
    const source = e.code || e.key;
    if (inputs.has(source)) input(source,null);
  });
  for (const button of keys) {
    button.addEventListener('pointerdown', e => {
      if (state !== 'playing' || e.button !== 0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      input(e.pointerId,button.dataset.key);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      button.addEventListener(type, e => input(e.pointerId,null));
    }
    button.addEventListener('contextmenu', e => e.preventDefault());
    button.addEventListener('click', e => {
      if (e.detail === 0 && state === 'playing') {
        const token = Symbol();
        input(token,button.dataset.key);
        setTimeout(() => input(token,null),150);
      }
    });
  }
  window.PortfolioArcade = Object.freeze({open});
})();
