/* Harbour Arcade. The shelf and a single controller are shared by all four games. */
(() => {
  'use strict';
  const carts = {
    wake: {
      title: 'Wake 64', genre: 'Racing', art: '/assets/wake.webp', engine: 'HarbourWake',
      action: 'Boost', name: 'Kit', goal: 'Win the race.',
      tip: 'Green gates refill Boost. Hit a ramp and boost in the air for free.',
      mission: 'Get a new battery to the lighthouse.', done: 'The beacon flashes twice for Kit’s sister.',
      radio: ['My sister’s on Finch. That battery has to get through.',
        'The Narrows! Take the ramps. Boost in midair for free.',
        'Ice ahead. Line up green gates for a streak.',
        'Two flashes. That’s our signal. Come on, sis.'],
    },
    puffin: {
      title: 'Puffin Peak', genre: 'Platformer', art: '/assets/puffin.webp', engine: 'HarbourPuffin',
      action: 'Jump', name: 'Pip', goal: 'Lead three chicks home.',
      tip: 'Run right. Hold Jump to glide up the wind. Flags save your place.',
      mission: 'Find three pufflings lost in the wind.', done: 'Three tiny shadows circle the light.',
      radio: ['Three chicks blown off course. Follow the fish!',
        'Yellow hat! One found. Hold Jump in the rising wind.',
        'Mint bow, hang on to my scarf. One more to find.',
        'Everybody flap! Let’s show Finch the way in.'],
    },
    sonar: {
      title: 'Deep Signal', genre: 'Exploration', art: '/assets/sonar.webp', engine: 'HarbourSonar',
      action: 'Ping', name: 'Nori', goal: 'Collect four logs.',
      tip: 'Follow the gold needle. Ping to reveal logs. Bubbles refill air.',
      mission: 'Piece together a lost whale song.', done: 'Two whales lead Finch past the reef.',
      radio: ['A calf is calling. The wreck recorded her mum’s song.',
        'She’s copying my pings! Our echoes stun jellyfish.',
        'Half a song. Fill up on bubbles before we dive.',
        'I hear her mum beyond the reef. One note left!'],
    },
    orbit: {
      title: 'Aurora X', genre: 'Shooter', art: '/assets/orbit.webp', engine: 'HarbourOrbit',
      action: 'Reflect', name: 'Vega', goal: 'Silence the jammer.',
      tip: 'Steer to aim. Guns fire automatically. Tap Reflect before impact.',
      mission: 'Break the radio blackout above Finch.', done: 'The radio crackles. “We see you!”',
      radio: ['Finch went quiet. Clear three waves to find the jammer.',
        'I hear two clicks. Tap Reflect as a shot nears the arc.',
        'That’s a voice! Sweep across the whole formation.',
        'There’s the jammer. Send those volleys right back!'],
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
  const book = find('#deck-book'), story = find('#deck-story'), list = find('#story-list');
  const toggle = find('#story-toggle'), finale = find('#story-end'), next = find('#deck-next');
  const guide = find('#deck-guide'), ids = Object.keys(carts);
  const keys = [...pad.querySelectorAll('[data-key]')];
  const held = {}, inputs = new Map();
  let pressed = {}, mode, cart, game, state, frame, previous, elapsed;
  let beat, audio, enabled = false;
  const clips = {};
  function playClip(id) {
    if (!enabled || !window.Audio) return;
    const call = id.startsWith('call');
    const key = call ? 'calf' : 'finch';
    const player = clips[key] ||= new Audio(call ? '/assets/calf.mp3' : '/assets/finch.mp3');
    if (player.currentTime > 0) player.currentTime = 0;
    if (call) {
      player.preservesPitch = false;
      player.playbackRate = .82 + Number(id.slice(-1)) * .1;
    }
    player.play().catch(() => {}); // The browser may require another gesture.
  }
  function quiet() {
    for (const player of Object.values(clips)) player.pause();
  }
  const voices = {
    pick:[740,1110,.1], hit:[160,44,.2], jump:[290,680,.13], shot:[330,65,.09],
    boost:[106,475,.21], clear:[523,1568,.46], ping:[988,980,.28],
  };
  function sound(name) {
    if (!enabled) return;
    if (name.startsWith('call')) return playClip(name);
    if (!voices[name]) return;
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
      if (enabled) { audio.resume().catch(() => {}); playClip('finch'); }
      else { quiet(); audio.suspend().catch(() => {}); }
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

  // A separate flag per game keeps wins in different tabs from overwriting each other.
  const earned = new Set();
  const flag = id => 'harbour.ferry.' + id;
  function readWins() {
    try {
      for (const id of ids) if (localStorage.getItem(flag(id)) === '1') earned.add(id);
    } catch { /* Keep victories in this tab. */ }
  }
  const complete = () => earned.size === ids.length;
  function win() {
    readWins();
    earned.add(mode);
    try { localStorage.setItem(flag(mode),'1'); } catch { /* Session only. */ }
    if (mode !== 'sonar') playClip('finch');
  }
  function showStory(ending = false) {
    stop();
    game = cart = null;
    state = dialog.dataset.state = 'story';
    shelf.hidden = screen.hidden = find('.deck-brand').hidden = true;
    book.hidden = back.hidden = false;
    readWins();
    heading.textContent = ending ? 'Homecoming' : 'The Last Ferry';
    find('#story-log').hidden = ending;
    find('#story-log p:nth-child(2)').hidden = complete();
    finale.hidden = !ending;
    toggle.hidden = !complete();
    toggle.textContent = ending ? 'Meet the crew' : 'See the ending';
    if (ending) {
      finale.querySelector('img').src = '/assets/homecoming.webp';
      playClip('finch');
    } else {
      list.replaceChildren();
      for (const id of ids) {
        const info = carts[id], won = earned.has(id);
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.game = id;
        b.innerHTML = '<i aria-hidden="true"></i><span><strong></strong><small></small></span>';
        b.querySelector('strong').textContent = (won ? '✓ ' : '') + info.name + ' · ' + info.title;
        b.querySelector('small').textContent = won ? info.done : info.mission;
        b.addEventListener('click', () => window.PortfolioGames.run(id,b));
        list.append(b);
      }
    }
    (ending ? toggle : list.firstElementChild).focus({preventScroll:true});
    dialog.scrollTop = 0;
  }
  story.addEventListener('click', () => showStory(complete()));
  toggle.addEventListener('click', () => showStory(finale.hidden));
  next.addEventListener('click', () => {
    if (complete()) showStory(true);
    else window.PortfolioGames.run(ids.find(id => !earned.has(id)),next);
  });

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
    if (beat !== stats.beat) {
      beat = stats.beat;
      if (state === 'playing') hint.textContent = cart.radio[beat];
    }
    if (stats.end) {
      if (stats.end === 'win') win();
      best(stats.score);
      setState(stats.end);
      result.textContent = stats.end === 'win' ? cart.name + ' · You win!' : 'Game over';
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
  function setState(phase) {
    stop();
    state = dialog.dataset.state = phase;
    const running = phase === 'playing';
    start.parentElement.hidden = running;
    pad.hidden = !running;
    restart.hidden = phase !== 'paused';
    next.hidden = phase !== 'win';
    next.textContent = complete() ? 'Ending' : 'Next game';
    start.textContent = phase === 'ready' ? 'Start' : phase === 'paused' ? 'Resume' : 'Play again';
    result.textContent = phase === 'ready' ? cart.name + ' · ' + cart.goal : phase === 'paused' ? 'Paused' : '';
    hint.textContent = running ? cart.radio[beat] : cart.tip;
    guide.hidden = !running || !!game?.stats().ghost || (!last.connected && matchMedia('(pointer: coarse)').matches);
    guide.textContent = last.connected ? 'Stick · A ' + cart.action + ' · Start pause'
      : (mode === 'sonar' ? 'Arrows' : '← →') + ' · Space ' + cart.action + ' · P pause';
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
    quiet();
    if (state === 'playing' && dialog.open) setState('paused');
  }
  function showShelf() {
    const fromBook = state === 'story';
    stop(); game = cart = null;
    book.hidden = true;
    readWins();
    state = dialog.dataset.state = 'shelf';
    screen.hidden = back.hidden = true;
    shelf.hidden = find('.deck-brand').hidden = false;
    heading.textContent = 'Harbour Arcade';
    if (!grid.children.length) {
      for (const [id,info] of Object.entries(carts)) {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'game-choice'; button.id = 'game-pick-'+id;
        button.dataset.game = id;
        button.innerHTML = '<img width="432" height="288" alt=""><span><strong></strong><small></small></span>';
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
    for (const button of grid.children) {
      const id = button.dataset.game, won = earned.has(id);
      button.classList.toggle('won',won);
      if (won) button.setAttribute('aria-description','Completed');
    }
    find('#story-count').textContent = complete() ? 'View ending · 4/4' : 'Story · ' + earned.size + '/4';
    (fromBook ? story : find('#game-pick-'+mode) || grid.firstElementChild).focus({preventScroll:true});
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
    book.hidden = true;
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
    if (!dialog.open) { stop(); quiet(); state = null; cart = game = null; }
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
    } else if (state !== 'playing') {
      const step = tap('left') ? -1 : tap('right') ? 1 : tap('up') ? -2 : tap('down') ? 2 : 0;
      if (step) navigate(menu(),step);
      if (tap('a') || tap('start')) {
        const choices = menu();
        const focused = choices.includes(document.activeElement) ? document.activeElement : choices[0];
        (tap('start') && state === 'paused' ? start : focused).click();
      }
    } else {
      if (tap('start')) suspend();
      else for (const key of ['left','right','up','down','a']) {
        const down = key === 'a' ? last.a : inputs.has('pad-'+key);
        if (now[key] !== down) input('pad-'+key,now[key] ? key : null);
      }
    }
    last = now;
    if (dialog.open) padFrame = requestAnimationFrame(controller);
  }
  function connect() {
    if (navigator.getGamepads && dialog.open && !padFrame) padFrame = requestAnimationFrame(controller);
  }
  window.addEventListener('gamepadconnected', connect);
  window.addEventListener('focus', connect);
  document.addEventListener('visibilitychange', connect);

  function menu() {
    if (state === 'shelf') return [...grid.children,story];
    if (state === 'story') return [...(finale.hidden ? list.children : []),...(!toggle.hidden ? [toggle] : [])];
    return [start,restart,next].filter(b => !b.hidden);
  }
  function navigate(choices,step) {
    const i = choices.indexOf(document.activeElement);
    if (i < 0) return choices[0].focus();
    let target = i + Math.sign(step);
    if (Math.abs(step) === 2 && (state === 'shelf' || state === 'story')) {
      // A landscape shelf has four columns. The portrait log has one.
      const rows = state === 'shelf' ? grid : list;
      const columns = getComputedStyle(rows).gridTemplateColumns.split(' ').length;
      if (i < rows.children.length) {
        target = i + Math.sign(step)*columns;
        if (target >= rows.children.length) target = rows.children.length;
        if (target < 0 && choices.length > rows.children.length) target = choices.length-1;
      } else target = step > 0 ? 0 : rows.children.length-columns;
    }
    choices[(target+choices.length)%choices.length].focus();
  }
  const bindings = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down',
    a:'left', d:'right', w:'up', s:'down', ' ':'a', z:'a' };
  dialog.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    if (state !== 'playing') {
      const offset = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[e.key];
      if (offset && menu().includes(e.target)) {
        e.preventDefault();
        navigate(menu(),offset);
        return;
      }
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
    button.addEventListener('pointermove', e => {
      if (state !== 'playing' || button.dataset.key === 'a' || !button.hasPointerCapture(e.pointerId)) return;
      const target = document.elementFromPoint(e.clientX,e.clientY);
      const key = target?.closest('.deck-arrows [data-key]')?.dataset.key;
      if (inputs.get(e.pointerId) !== key) input(e.pointerId,key);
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
