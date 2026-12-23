// Capsule Arcade. A single cabinet runs one 320 × 240 cartridge at a time.
(() => {
  'use strict';
  const carts = {
    duel: {
      title:'Sky Breakers', genre:'1P / 2P · Duel', art:'/assets/duel.webp', engine:'CapsuleDuel',
      action:'Strike', tip:'Hold Strike to combo. Vanish when the ring fills gold.',
    },
    rush: {
      title:'Ki Rush 64', genre:'Sky race', art:'/assets/rush.webp', engine:'CapsuleRush',
      action:'Dash', tip:'Hold a direction to fly. Release to centre. Dash through rocks for orbs.',
    },
    burst: {
      title:'Burst Rally', genre:'Power tennis', art:'/assets/burst.webp', engine:'CapsuleBurst',
      action:'Smash', tip:'Follow the marker. Smash on blue or gold. First to three!',
    },
  };
  const ids = Object.keys(carts);
  const dialog = document.getElementById('arcade-dialog');
  const find = selector => dialog.querySelector(selector);
  const shelf = find('#arcade-picker'), grid = find('.deck-grid'), heading = find('#arcade-title');
  const screen = find('#arcade-console'), canvas = find('canvas'), ctx = canvas.getContext('2d', {alpha:false});
  const start = find('#deck-start'), retry = find('#deck-retry'), pause = find('#deck-pause');
  const hint = find('#deck-hint'), result = find('#deck-result'), record = find('#deck-record');
  const points = find('#deck-points'), status = find('#deck-status'), back = find('#arcade-back');
  const pad = find('#deck-pad'), speaker = find('#deck-sound'), next = find('#deck-next');
  const guide = find('#deck-guide'), versusButton = find('#deck-versus');
  const difficulty=find('#deck-rank');
  const tiers=['Novice','Ace','Master'];
  const topRank=()=>Math.min(2,best('duel','win'));
  const keys = [...pad.querySelectorAll('[data-key]')];
  const held = {}, inputs = new Map();
  let pressed = {}, mode, cart, game, state, frame, previous, elapsed;
  let last = {}, padFrame, rank, versus, stage;
  let audio, enabled = false;
  const clips = {};
  function quiet() {
    for (const clip of Object.values(clips)) clip.pause();
  }
  const voices = {
    pick:[740,1110,.1], hit:[160,44,.2], jump:[290,680,.13], shot:[330,65,.09],
    boost:[106,475,.21], clear:[523,1568,.46], ping:[988,980,.28],
  };
  function sound(name) {
    if (!enabled) return;
    if (clips[name]) {
      const player = clips[name];
      if (player.currentTime > 0) player.currentTime = 0;
      player.play().catch(() => {});
      return;
    }
    if (name === 'vanish') name = 'jump';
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
      if (enabled) {
        audio.resume().catch(() => {});
        sound('pick');
        clips.punch ||= new Audio('/assets/punch.mp3');
        clips.beam ||= new Audio('/assets/beam.mp3');
      } else {
        quiet();
        audio.suspend().catch(() => {});
      }
      speaker.textContent = enabled ? 'Sound on' : 'Sound off';
      speaker.setAttribute('aria-pressed', String(enabled));
    } catch { enabled = false; speaker.hidden = true; }
  });

  // Keep individual records even if the browser disables persistent storage.
  const memory = new Map();
  function best(id, field, value=0) {
    const key = 'capsule.v2.'+id+'.'+field;
    let n = Math.max(memory.get(key)||0,value);
    try {
      const old = Number(localStorage.getItem(key));
      if (Number.isSafeInteger(old) && old>n) n=old;
      if (n>old) localStorage.setItem(key,String(n));
    } catch { /* This tab still keeps its records. */ }
    memory.set(key,n);
    return n;
  }

  // A touch, keyboard key and gamepad can hold the same action independently.
  function input(source,key) {
    if (key && state==='ready') play();
    if (state!=='playing') return;
    const old=inputs.get(source);
    if (old===key) return;
    if (key) {
      if (!held[key]) pressed[key]=true;
      inputs.set(source,key);
      held[key]=true;
    } else inputs.delete(source);
    if (old) held[old]=[...inputs.values()].includes(old);
    for (const b of keys) b.classList.toggle('held',!!held[b.dataset.key]);
  }
  function stop() {
    cancelAnimationFrame(frame);
    inputs.clear();
    for (const key in held) held[key]=false;
    for (const b of keys) b.classList.remove('held');
    pressed={};
  }
  function paint() {
    ctx.save(); game.draw(ctx); ctx.restore();
  }
  function update() {
    paint();
    const stats=game.stats();
    const score=versus?'P1 × P2':String(stats.score).padStart(5,'0');
    if (points.textContent!==score) points.textContent=score;
    if (status.textContent!==stats.status) status.textContent=stats.status;
    if (state==='playing' && stats.hint && stats.hint!==hint.textContent) hint.textContent=stats.hint;
    if (!stats.end) return;
    if (!versus) {
      if (stats.end==='win') best(mode,'win',rank+1);
      const personal=stats.score>best(mode,'points');
      record.textContent=(personal?'New best · ':'Best · ')+best(mode,'points',stats.score);
    }
    phase(stats.end);
    result.textContent=versus ? (stats.end==='win'?'Player 1 wins':'Player 2 wins') :
      stats.end==='loss'?'Try again!' : mode==='duel' ? (rank===2?'Champion!':'K.O. · You win!') : 'You win!';
    hint.textContent=stats.message;
  }
  function tick(time) {
    if (state!=='playing' || !dialog.open) return;
    // Bound catch-up, step at 60 Hz and draw once per display frame at most.
    elapsed+=Math.min((time-previous)/1000,.1);
    previous=time;
    if (elapsed>=1/60) {
      while (elapsed>=1/60) {
        game.step(1/60,held,pressed);
        pressed={};
        elapsed-=1/60;
      }
      update();
    }
    if (state==='playing') frame=requestAnimationFrame(tick);
  }
  function controls() {
    if (versus) return 'P1  A D · F G  /  P2  ← → · J K';
    if (last.connected) return 'Stick · A '+cart.action+(mode==='duel'?' · B Vanish':'')+' · Start pauses';
    if (matchMedia('(pointer: coarse)').matches) return state==='ready'?'Touch any play button to start':'Slide to steer · Tap screen to '+cart.action.toLowerCase();
    return '← → · Space '+cart.action+(mode==='duel'?' · X Vanish':'')+' · P pause';
  }
  const advance = () => mode==='duel' && !versus && state==='win' && rank<2;
  function phase(to) {
    stop();
    state=dialog.dataset.state=to;
    const ready=to==='ready', running=to==='playing', paused=to==='paused';
    pad.hidden=!running && !ready;
    start.hidden=!ready;
    pause.hidden=!running;
    retry.parentElement.hidden=!pad.hidden;
    retry.textContent=paused?'Resume':'Rematch';
    next.textContent=paused?'Restart':advance()?'Rank up':versus?'Solo':'Next game';
    result.textContent=paused?'Paused':ready && versus?'Keyboard duel':'';
    hint.textContent=versus?'P1 is Sora. P2 is Onyx. Move · Strike · Vanish.':cart.tip;
    guide.textContent=controls();
    guide.hidden=pad.hidden;
    difficulty.hidden=mode!=='duel' || versus || !ready || !topRank();
    difficulty.textContent=tiers[rank]+' ↻';
    difficulty.setAttribute('aria-label',tiers[rank]+' · Change rank');
    record.hidden=!difficulty.hidden;
    versusButton.hidden=mode!=='duel' || !ready;
    versusButton.textContent=versus?'Solo':'2P · Keyboard';
    if (running) {
      elapsed=0;
      previous=performance.now();
      canvas.focus({preventScroll:true});
      frame=requestAnimationFrame(tick);
    } else (ready?start:retry).focus({preventScroll:true});
  }
  function reset() {
    if (!ctx) {
      phase('ready');
      start.disabled=true;
      pad.hidden=true;
      hint.textContent='Enable Canvas in your browser to play.';
      return;
    }
    const print=document.getElementById('ticket-print')?.dataset.print;
    game=window[cart.engine]({
      stamp:print?.match(/../g).map(byte=>parseInt(byte,16)),
      sound, stage, rank, versus,
      reduced:document.documentElement.dataset.motion==='paused'||matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    record.textContent=versus?'Local VS':'Best · '+best(mode,'points');
    phase('ready');
    update();
  }
  function play() {
    if (!dialog.open || !game) return;
    if (state==='loss'||state==='win') reset();
    phase('playing');
  }
  function suspend() {
    quiet();
    if (state==='playing' && dialog.open) phase('paused');
  }
  function showShelf() {
    stop(); quiet();
    game=cart=null;
    state=dialog.dataset.state='shelf';
    screen.hidden=back.hidden=true;
    shelf.hidden=find('.deck-brand').hidden=false;
    heading.textContent='Capsule Arcade';
    if (!grid.children.length) {
      for (const [id,info] of Object.entries(carts)) {
        const button=document.createElement('button');
        button.type='button'; button.className='game-choice'; button.id='game-pick-'+id;
        button.dataset.game=id;
        button.innerHTML='<img width="448" height="224" alt=""><span><small></small><strong></strong><em></em></span><i aria-hidden="true">▶</i>';
        button.querySelector('img').src=info.art;
        button.querySelector('strong').textContent=info.title;
        button.querySelector('small').textContent=info.genre;
        button.addEventListener('click',()=>{sound('pick');window.PortfolioGames.run(id,button);});
        grid.append(button);
      }
    }
    let wins=0;
    for (const b of grid.children) {
      const id=b.dataset.game, won=best(id,'win'), high=best(id,'points');
      if (won) wins++;
      b.classList.toggle('won',!!won);
      const tag=b.querySelector('em');
      tag.textContent=(won?'★ ':'')+(high?'Best '+high:'');
      tag.hidden=!won && !high;
    }
    find('#deck-wins').textContent=wins===ids.length?'★ Champion':wins+' / '+ids.length+' cleared';
    (find('#game-pick-'+mode)||grid.firstElementChild).focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  function open(id) {
    stop();
    if (!dialog.open) dialog.showModal();
    if (id==='choose') showShelf();
    else {
      mode=dialog.dataset.game=id;
      cart=carts[id];
      rank=mode==='duel'?topRank():0; versus=false;
      screen.hidden=back.hidden=false;
      shelf.hidden=find('.deck-brand').hidden=true;
      heading.textContent=cart.title;
      canvas.setAttribute('aria-label',cart.title+' game');
      find('[data-key=a]').textContent=cart.action;
      find('[data-key=b]').hidden=id!=='duel';
      if (id==='duel' && !stage) {
        stage=new Image();
        stage.onload=()=>{if (game && mode==='duel' && state==='ready') paint();};
        stage.src='/assets/sky-ring.webp';
      }
      reset();
      dialog.scrollTop=0;
    }
    connect();
  }
  function leave() {
    stop(); quiet();
    window.PortfolioGames.close();
  }
  function backOrClose() {
    if (state==='shelf') leave(); else showShelf();
  }
  start.addEventListener('click',play);
  retry.addEventListener('click',play);
  pause.addEventListener('click',suspend);
  difficulty.addEventListener('click',()=>{
    rank=(rank+1)%(topRank()+1);
    reset();
  });
  versusButton.addEventListener('click',()=>{
    versus=!versus; reset();
  });
  next.addEventListener('click',()=>{
    if (state==='paused') { reset(); play(); }
    else if (advance()) { rank++; reset(); }
    else if (versus) { versus=false; reset(); }
    else window.PortfolioGames.run(ids[(ids.indexOf(mode)+1)%ids.length],next);
  });
  back.addEventListener('click',showShelf);
  find('#arcade-close').addEventListener('click',leave);
  dialog.addEventListener('cancel',event=>{
    event.preventDefault(); event.stopPropagation(); backOrClose();
  });
  dialog.addEventListener('close',()=>{
    if (!dialog.open) { stop(); quiet(); state=null; cart=game=null; }
  });
  document.addEventListener('visibilitychange',()=>{if (document.hidden) suspend();});
  window.addEventListener('blur',suspend);
  window.addEventListener('pagehide',suspend);

  function menu() {
    if (state==='shelf') return [...grid.children];
    if (state==='ready') return [start];
    return [retry,next];
  }
  function navigate(step) {
    const list=menu(), index=list.indexOf(document.activeElement);
    list[index<0?0:(index+step+list.length)%list.length].focus();
  }
  // No polling loop until a standard controller is actually present.
  function controller() {
    padFrame=0;
    if (!dialog.open || document.hidden || !document.hasFocus()) return;
    let device;
    try {device=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard');}
    catch {return;}
    if (!device) {
      if (last.connected) suspend();
      last={};
      return;
    }
    const [x,y]=device.axes, button=n=>device.buttons[n]?.pressed;
    const now={connected:true,left:button(14)||x<-.45,right:button(15)||x>.45,
      up:button(12)||y<-.45,down:button(13)||y>.45,
      a:button(0),b:button(1),back:button(8),start:button(9)};
    const tap=k=>now[k]&&!last[k];
    if (tap('back') || (tap('b') && (mode!=='duel'||!['playing','ready'].includes(state)))) backOrClose();
    else if (state==='playing') {
      if (tap('start')) suspend();
      else for (const k of ['left','right','a','b']) {
        const down=k==='a'||k==='b'?last[k]:inputs.has('pad-'+k);
        if (now[k]!==down) input('pad-'+k,now[k]?k:null);
      }
    } else if (state==='ready') {
      if (tap('start')) play();
      else if (tap('a')) input('pad-a','a');
      else if (tap('b')) input('pad-b','b');
      else if (tap('up') && !difficulty.hidden) difficulty.click();
      else if (tap('left')) input('pad-left','left');
      else if (tap('right')) input('pad-right','right');
    } else {
      if (tap('left')||tap('up')) navigate(-1);
      if (tap('right')||tap('down')) navigate(1);
      if (tap('a')||tap('start')) {
        const list=menu();
        (list.includes(document.activeElement)?document.activeElement:list[0]).click();
      }
    }
    last=now;
    if (dialog.open) padFrame=requestAnimationFrame(controller);
  }
  function connect() {
    if (navigator.getGamepads && dialog.open && !padFrame) padFrame=requestAnimationFrame(controller);
  }
  window.addEventListener('gamepadconnected',connect);
  window.addEventListener('focus',connect);
  document.addEventListener('visibilitychange',connect);

  const bindings={ArrowLeft:'left',ArrowRight:'right',a:'left',d:'right',' ':'a',z:'a',x:'b'};
  const twoPlayers={a:'left',d:'right',f:'a',g:'b',ArrowLeft:'p2left',ArrowRight:'p2right',j:'p2a',k:'p2b'};
  dialog.addEventListener('keydown',e=>{
    if (e.altKey||e.metaKey||e.ctrlKey||e.isComposing) return;
    if (state!=='playing' && state!=='ready') {
      const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
      if (dir && menu().includes(e.target)) { e.preventDefault(); navigate(dir); return; }
    }
    const key=e.key.length===1?e.key.toLowerCase():e.key;
    if (key==='p' && !e.repeat && ['paused','playing'].includes(state)) {
      e.preventDefault();
      if (state==='playing') suspend(); else play();
      return;
    }
    if (state!=='playing' && state!=='ready') {
      if (e.repeat && (key===' ' || key==='Enter')) e.preventDefault();
      return;
    }
    const mapping=versus?twoPlayers:bindings;
    if (!Object.hasOwn(mapping,key) || (key==='x' && mode!=='duel')) return;
    if (key===' ' && e.target.matches('button:not(#deck-start)')) return;
    e.preventDefault();
    if (!e.repeat) input(e.code||key,mapping[key]);
  });
  window.addEventListener('keyup',e=>{
    const source=e.code||e.key;
    if (inputs.has(source)) input(source,null);
  });
  for (const button of [...keys,canvas]) {
    const key=button.dataset.key||'a';
    button.addEventListener('pointerdown',e=>{
      if (!['ready','playing'].includes(state)||e.button!==0) return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      input(e.pointerId,key);
    });
    if (key==='left'||key==='right') button.addEventListener('pointermove',e=>{
      if (state!=='playing'||!button.hasPointerCapture(e.pointerId)) return;
      const target=document.elementFromPoint(e.clientX,e.clientY);
      input(e.pointerId,target?.closest('.deck-arrows [data-key]')?.dataset.key);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      button.addEventListener(type,e=>input(e.pointerId,null));
    }
    button.addEventListener('contextmenu',e=>e.preventDefault());
    button.addEventListener('click',e=>{
      if (e.detail!==0 || !['ready','playing'].includes(state)) return;
      const token=Symbol();
      input(token,key);
      setTimeout(()=>input(token,null),135);
    });
  }
  window.PortfolioArcade=Object.freeze({open});
})();
