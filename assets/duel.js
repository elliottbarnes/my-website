// Sky Breakers. Move timings are ticks on the cabinet's fixed 60 Hz clock.
(() => {
  'use strict';
  const {abs,min,max,round,sign,sin,cos,PI} = Math;
  const ink='#141033', ivory='#fffcec', gold='#ffe35e', cyan='#22ecff', rose='#ff4298';
  const clamp=(v,a,b)=>max(a,min(b,v));
  // Contact frame, total duration, damage, push, lift.
  const moves = {
    jab:   [8,15,2,2,0],
    cross: [7,15,3,3,0],
    kick:  [9,26,5,11,4],
    smash: [26,47,11,11,5],
    beam:  [25,51,15,13,6],
    counter:[5,22,6,8,3],
  };
  function actor(p2) {
    return {p2, name:p2?'ONYX':'SORA', color:p2?rose:cyan, x:p2?244:76, facing:p2?-1:1,
      vx:0, y:0, vy:0, hp:100, trail:100, ki:0, combo:0, next:0, age:0, left:0,
      pose:'idle', cooldown:0, dodge:0, tap:0, vanish:0, stride:0, stun:0};
  }
  // Re-enter neutral when the move recovers. A fresh press may already be buffered.
  function pose(f,kind,ticks = moves[kind]?.[1] || 0) {
    f.pose=kind; f.left=ticks; f.age=0;
  }
  function read(f,held,pressed) {
    if (f.tap) f.tap--;
    if (f.vanish) f.vanish--;
    if (pressed[f.p2?'p2a':'a']) f.tap=12;
    if (pressed[f.p2?'p2b':'b']) f.vanish=9;
    f.stride=Number(!!held[f.p2?'p2right':'right'])-Number(!!held[f.p2?'p2left':'left']);
  }
  function tick(f,o) {
    f.age++;
    if (f.left && !--f.left) pose(f,'idle');
    if (f.cooldown) f.cooldown--;
    if (f.dodge) f.dodge--;
    if (f.stun) f.stun--;
    if (f.next && !--f.next) f.combo=0;
    if (f.pose==='idle') f.facing=sign(o.x-f.x) || f.facing;
    f.x=clamp(f.x+f.vx,27,293);
    f.vx*=.84;
    f.y=min(0,f.y+f.vy);
    f.vy=f.y===0 ? 0 : f.vy+.56;
    f.trail=max(f.hp,f.trail-.38);
  }
  const cue = f => (f.pose==='smash'||f.pose==='beam') && f.age < moves[f.pose][0];
  const incoming = f => (moves[f.pose]?.[0] ?? -1)-f.age;
  const names = ['Novice','Ace','Master'];

  globalThis.CapsuleDuel = ({sound=()=>{}, reduced=false, stage, versus=false, rank=0}={}) => {
    rank=clamp(rank|0,0,2);
    const hero=actor(false), foe=actor(true);
    let frame=0, freeze=0, shake=0, end=null, score=0, best=0, counters=0;
    let notice='', timer=0, blast=null, impact=null, after=null, cpu=56, turns=0;
    const popup=(text,t=28)=>{ notice=text; timer=t; };
    function charge(f,n) {
      if (f.ki===100) return;
      f.ki=min(100,f.ki+n);
      if (f.ki===100) { popup(f.name+'  /  MAX KI'); sound('boost'); }
    }
    function move(f,o,hold) {
      if (f.vanish && !f.cooldown && f.pose!=='beam' && f.pose!=='hit') {
        f.tap=f.vanish=0;
        f.cooldown=60; f.dodge=14;
        after={x:f.x, color:f.color, life:14};
        const dir=sign(o.x-f.x)||f.facing;
        // Make room behind even a rival pinned against the edge of the ring.
        o.x=clamp(o.x,70,250);
        f.x=o.x+dir*43; f.facing=-dir; f.vx=0;
        f.combo=f.next=0;
        const gap=incoming(o);
        if (gap>=0 && gap<=14) {
          if (!f.p2) { counters++; score+=300; }
          pose(o,'open',16);
          pose(f,'counter');
          charge(f,24);
          popup('VANISH COUNTER!');
        } else pose(f,'blink',11);
        sound('vanish');
      }
      if (f.pose==='idle') {
        if (f.tap || hold) {
          f.tap=0;
          if (f.ki===100) {
            f.ki=f.combo=f.next=0;
            pose(f,'beam'); sound('boost');
            popup(f.p2?'NOVA BEAM':'SKY BREAKER',42);
          } else {
            pose(f,['jab','cross','kick'][f.combo%3]);
          }
        } else f.x=clamp(f.x+f.stride*3,27,293);
      }
      // A flying backstep opens space for the full-width beam.
      if (f.pose==='beam' && f.age<16) {
        f.x=clamp(f.x-f.facing*11,32,288);
      }
      // Commit to the direction at startup. A vanish can leave the punch
      // travelling into empty space instead of turning it around mid-swing.
      if (moves[f.pose] && f.pose!=='beam' && incoming(f)>=0 && incoming(f)<9) {
        const gap=(o.x-f.x)*f.facing;
        if (gap>46) f.x+=f.facing*min(27,gap-46);
      }
    }
    function rival() {
      if (cpu>0) cpu--;
      const distance=abs(hero.x-foe.x);
      foe.stride=distance>88 ? foe.facing : distance<53 ? -foe.facing : 0;
      if (foe.pose==='idle') {
        // Onyx learns to read predictable strings in rematches.
        if (rank && !foe.cooldown && hero.pose==='kick' && incoming(hero)===5 && turns%(4-rank)===1) {
          foe.vanish=1; cpu=36;
        } else if (!cpu) {
          turns++;
          if (foe.ki===100) foe.tap=1;
          else pose(foe,'smash');
          cpu=70-rank*2-(foe.hp<40?9:0);
        }
      }
      move(foe,hero,false);
    }
    function contact(f,o) {
      if (incoming(f)!==0) return false;
      if (f.pose==='beam') {
        blast={x:f.x+f.facing*28, dir:f.facing, life:20, color:f.color};
        sound('beam');
      }
      const d=(o.x-f.x)*f.facing;
      return !o.dodge && d>0 && (f.pose==='beam'||d<=62);
    }
    function hit(f,o) {
      const type=f.pose, [, ,damage,push,lift]=moves[type];
      // An amber warning is an armoured wind-up. A beam can still break it.
      const blocked=cue(o) && type!=='beam';
      o.hp=max(0,o.hp-(blocked?1:damage));
      impact={x:o.x-f.facing*12,y:143+o.y,color:blocked?gold:f.color,life:13};
      if (blocked && o.hp) {
        f.combo=f.next=0;
        pose(f,'recoil',11); f.vx=-f.facing*3;
        popup('GUARD!',12); sound('hit'); return;
      }
      f.combo++; f.next=33;
      if (!f.p2) {
        best=max(best,f.combo);
        score+=damage*10+25*(f.combo-1);
      }
      o.combo=o.next=0;
      // A wall absorbs the launch and throws the attacker back instead.
      const wall=(f.facing>0 ? 293-o.x : o.x-27)<36;
      if (wall && lift) f.vx=-f.facing*push*1.3;
      o.vx=f.facing*push; o.vy=-lift; o.stun=6;
      pose(o,'hit',lift?24:10);
      if (f.combo>=2 && type!=='beam') popup(f.combo+' HIT'+(type==='kick'?'  /  LAUNCH!':''));
      if (type!=='beam') charge(f,type==='smash'?34:18);
      charge(o,6);
      freeze=type==='beam'?8:lift?5:3;
      shake=lift?6:3;
      sound(f.p2?'hit':'punch');
      if (!o.hp) {
        end=f.p2?'loss':'win';
        blast=impact=after=null; shake=0;
        pose(o,'down'); o.vx=o.vy=o.y=o.ki=o.stun=o.trail=0;
        o.x=160+f.facing*56; f.x=160-f.facing*50;
        pose(f,'win'); f.y=0;
        if (!f.p2) score+=hero.hp*10+500*(rank+1);
        sound(end==='win' || versus?'clear':'hit');
      }
    }
    function step(dt,held={},pressed={}) {
      if (end) return;
      read(hero,held,pressed);
      if (versus) read(foe,held,pressed);
      if (freeze) { freeze--; return; }
      frame++;
      if (timer) timer--;
      if (shake) shake--;
      if (impact && !--impact.life) impact=null;
      if (blast && !--blast.life) blast=null;
      if (after && !--after.life) after=null;
      tick(hero,foe); tick(foe,hero);
      move(hero,foe,held.a);
      if (versus) move(foe,hero,held.p2a); else rival();
      // Keep bodies separate without changing sides except through Vanish.
      const push=(41-abs(foe.x-hero.x))/2;
      if (push>0) {
        const side=sign(foe.x-hero.x)||hero.facing;
        const mid=clamp((hero.x+foe.x)/2,48,272);
        hero.x=mid-side*20.5; foe.x=mid+side*20.5;
      }
      const a=contact(hero,foe), b=contact(foe,hero);
      if (a && b && (hero.pose==='beam')===(foe.pose==='beam')) {
        for (const f of [hero,foe]) {
          pose(f,'recoil',15); f.vx=-f.facing*7; charge(f,12);
        }
        if (blast?.life===20) blast={clash:true,life:16};
        impact={x:(hero.x+foe.x)/2,y:143,color:gold,life:13};
        freeze=4; shake=4; popup('CLASH!'); sound('hit');
      } else if (a && (!b || hero.pose==='beam')) hit(hero,foe);
      else if (b) hit(foe,hero);
    }
    function stats() {
      const winner=end==='win'?hero:foe;
      return {
        score,end,beat:min(3,Math.floor((100-foe.hp)/25)), hp:hero.hp,rivalHp:foe.hp,
        ki:hero.ki,rivalKi:foe.ki,counters,best,
        status:versus?'Local duel':names[rank]+' · '+counters+' counter'+(counters===1?'':'s'),
        hint:versus?(notice==='CLASH!' && timer ? 'Break the clash! Vanish as they rush in.' :
          'Strike to build KI. Vanish just before contact.'):
          cue(foe)?'Tap Vanish as the amber ring closes!':
          hero.ki===100?'Full KI! Strike to fire Sky Breaker.':
          'Hold Strike for combos. Watch for the amber ring.',
        message:!end?'':versus?winner.name+' wins the duel!':end==='win'?
          names[rank]+' cleared. '+best+'-hit best · '+hero.hp+' HP left.':
          'Vanish as the amber ring closes to counter Onyx.',
      };
    }
    function draw(g) {
      g.save();
      const time=reduced?0:frame;
      if (!reduced && shake) {
        const scale=1+shake*.006;
        g.translate(160+sin(frame*3)*shake*.55,120+cos(frame*5)*shake*.4);
        g.scale(scale,scale); g.translate(-160,-120);
      }
      if (stage?.naturalWidth) g.drawImage(stage,0,0,320,240);
      else court(g);
      g.lineJoin='round';
      for (const f of [hero,foe]) {
        g.fillStyle='#2d155456';
        g.beginPath(); g.ellipse(round(f.x),199,25+f.y*.25,5,0,0,2*PI); g.fill();
      }
      if (after && !reduced) {
        g.fillStyle=after.color;
        for(let i=0;i<8;i++) g.fillRect(after.x-19+i*5,111+(i*13%33),2,after.life*4);
      }
      if (impact && !reduced && impact.life>7) {
        for (let i=0;i<18;i++) {
          const a=2*PI*i/18;
          const x=impact.x,y=impact.y;
          poly(g,'#fffaf281',null,x+cos(a)*340,y+sin(a)*340,
            x+cos(a+.055)*340,y+sin(a+.055)*340,x+cos(a)*85,y+sin(a)*60);
        }
      }
      fighter(g,foe,time,reduced);
      fighter(g,hero,time,reduced);
      if (blast?.clash) {
        const x=round((hero.x+foe.x)/2);
        for (const f of [hero,foe]) {
          g.save(); g.beginPath(); g.rect(x,0,-f.facing*320,240); g.clip();
          wave(g,{x:f.x+f.facing*24,dir:f.facing,color:f.color,life:blast.life});
          g.restore();
        }
        circle(g,x,145,blast.life*1.8,gold);
        circle(g,x,145,blast.life*1.4,ivory);
      } else if (blast) wave(g,blast);
      if (impact && !end) spark(g,impact);
      if (!end) {
        if (cue(foe)) warning(g,foe);
        if (versus && cue(hero)) warning(g,hero);
      }
      g.restore();
      panel(g,hero); panel(g,foe);
      label(g,'VS',160,23,13,gold);
      if (end) {
        label(g,'K.O.',160,89,36,gold);
        label(g,(end==='win'?'SORA':'ONYX')+' WINS',160,225,16,ivory);
      } else if (timer) label(g,notice,160,225,14,gold);
    }
    return {step,draw,stats};
  };

  function poly(g,color,edge,...p) {
    g.beginPath();
    for(let i=0;i<p.length;i+=2) g.lineTo(p[i],p[i+1]);
    g.closePath(); g.fillStyle=color; g.fill();
    if (edge) { g.lineWidth=1.65; g.strokeStyle=edge; g.stroke(); }
  }
  function circle(g,x,y,r,c) {
    g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,2*PI); g.fill();
  }
  function label(g,text,x,y,size,color,anchor='center') {
    g.font='italic 900 '+size+'px Arial, sans-serif';
    g.textAlign=anchor; g.strokeStyle=ink;
    g.lineWidth=size>20 ? 6:3;
    g.lineJoin='round';
    g.strokeText(text,x,y); g.fillStyle=color; g.fillText(text,x,y);
  }
  function panel(g,f) {
    g.save();
    if (f.p2) {g.translate(320,0);g.scale(-1,1);}
    poly(g,ink,null,4,4,119,4,128,13,147,13,135,35,4,35);
    g.fillStyle='#58214b'; g.fillRect(7,16,128,9);
    g.fillStyle='#ff6848'; g.fillRect(7,16,f.trail*1.28,9);
    g.fillStyle=f.hp<=25?'#ff754d':'#8bf449'; g.fillRect(7,16,f.hp*1.28,9);
    g.fillStyle='#fff9';g.fillRect(7,16,f.hp*1.28,2);
    for (let i=0;i<5;i++) {
      g.fillStyle='#534c7c'; g.fillRect(7+18*i,28,16,4);
      g.fillStyle=f.ki===100?gold:f.color; g.fillRect(7+18*i,28,16*clamp(f.ki/20-i,0,1),4);
    }
    g.fillStyle='#534c7c'; g.fillRect(101,28,31,4);
    g.fillStyle=f.cooldown?'#aaa6d9':ivory; g.fillRect(101,28,31*(1-f.cooldown/60),4);
    g.restore();
    label(g,f.name,f.p2?311:9,14,11,f.color,f.p2?'right':'left');
    label(g,f.ki===100?'MAX':'KI',f.p2?256:64,14,10,gold);
    label(g,'VANISH',f.p2?221:99,14,9,f.cooldown?'#aaa6d9':ivory);
  }
  function court(g) {
    g.fillStyle='#49c6f4'; g.fillRect(0,0,320,240);
    circle(g,245,69,27,'#fffba6');
    for(let i=0;i<16;i++) circle(g,i*23,114+sin(i)*14,26,ivory);
    for(let i=0;i<8;i++) {
      const x=i*46, y=126+cos(i*8)*16;
      poly(g,'#1b8eb5',null,x-42,180,x-17,y,x+7,y-10,x+33,180);
      poly(g,'#71cf64',null,x-22,y+10,x-17,y,x+7,y-10,x+15,y+9,x-2,y+2);
    }
    g.fillStyle='#f3bb54';g.fillRect(0,172,320,68);
    for(let i=0;i<5;i++) {
      g.fillStyle=ivory;g.fillRect(i*80-6,133,13,40);
      g.fillStyle='#b3762b';g.fillRect(i*80-10,132,21,5);
      circle(g,i*80,130,6,gold);
    }
    g.fillStyle='#ffeaac';g.fillRect(0,177,320,63);
    g.fillStyle='#c68040';g.fillRect(0,195,320,2);g.fillRect(0,221,320,2);
    for(let i=-3;i<=3;i++) poly(g,'#cf985c',null,160+i*47,177,160+i*91,240,163+i*91,240);
  }
  function warning(g,f) {
    const x=clamp(round(f.x),26,294), t=incoming(f);
    g.strokeStyle='#b53612'; g.lineWidth=5; g.beginPath(); g.arc(x,69,10+t*.58,0,2*PI); g.stroke();
    g.strokeStyle=gold; g.lineWidth=2.5; g.stroke();
    // Invert the centre for the exact counter window, including reduced motion.
    circle(g,x,69,10,t<=14?gold:ink);
    label(g,'!',x,75,17,t<=14?ivory:gold);
  }
  function spark(g,p) {
    g.save(); g.translate(round(p.x),round(p.y));
    for(let i=0;i<11;i++) {
      g.rotate(2.4);
      const r=2+13-p.life, l=r*2+p.life*(i%4+1);
      poly(g,i%2?p.color:gold,null,r,-3,l,0,r,4);
      poly(g,ivory,null,r,-2,l*.73,0,r,2);
    }
    circle(g,0,0,p.life*.8,ivory);
    g.restore();
  }
  function wave(g,b) {
    g.save();g.translate(b.x,145);g.scale(b.dir,1);
    const r=min(1,b.life/6);
    g.scale(1,r);
    poly(g,b.color,null,0,-21,320,-53,320,49,0,19);
    poly(g,ivory,null,0,-13,320,-36,320,30,0,14);
    for (let i=0;i<8;i++) {
      const x=((i*45-b.life*14)+350)%330,y=i%2?1:-1;
      poly(g,b.color,null,x,y*(32+x*.1),x+85,y*(29+x*.1),x+26,y*(26+x*.1));
    }
    circle(g,0,0,22,b.color); circle(g,0,0,16,ivory);
    g.restore();
  }

  // Arms and boots use a local axis following each joint. Limbs keep their
  // volume as the fighter ducks, launches a kick, pivots or hits the floor.
  function segment(g,x,y,a,b,w,m,shade,light,cuff) {
    const n=Math.hypot(a-x,b-y);
    g.save();g.translate(x,y);g.rotate(Math.atan2(b-y,a-x));
    poly(g,m,ink,-3,-w*.65,n*.25,-w,n-1,-w*.72,n+2,0,n,w*.72,3,w,-3,w*.6);
    poly(g,shade,null,-2,1,n*.45,w*.38,n,0,n-1,w*.66,3,w*.85);
    poly(g,light,null,0,-w*.42,n*.28,-w*.86,n-1,-w*.5,n*.31,-w*.43);
    if(cuff)poly(g,cuff,ink,n-6,-w,n,-w*.82,n,w*.9,n-6,w);
    g.restore();
  }
  const sora={skin:'#ffad68', lit:'#ffe2a0', dark:'#bf5233', cloth:'#2752df', deep:'#14228b', rim:'#62b1ff', wrap:'#e92c27'};
  const onyx={skin:'#af75ef',lit:'#ebbfff',dark:'#562f9e',cloth:'#332966',deep:'#1a1438',rim:'#9364d8',wrap:'#ffc544'};
  function leg(g,c,x,y,kx,ky,fx,fy,kicking) {
    segment(g,x,y,kx,ky,8,c.cloth,c.deep,c.rim);
    segment(g,kx,ky,fx,fy,6,c.cloth,c.deep,c.rim,c.wrap);
    g.save();g.translate(fx,fy);
    if (kicking) g.rotate(-1.2);
    poly(g,ink,ink,-4,-2,3,-3,6,1,11,3,11,7,-5,7);
    poly(g,c.wrap,null,-4,4,10,4,10,6,-4,6);
    poly(g,ivory,null,-3,-1,2,-2,6,2,0,1);
    g.restore();
  }
  function arm(g,c,x,y,ex,ey,fx,fy) {
    segment(g,x,y,ex,ey,5.5,c.skin,c.dark,c.lit);
    segment(g,ex,ey,fx,fy,4.7,c.skin,c.dark,c.lit,c.wrap);
    poly(g,c.skin,ink,fx-3,fy+4,fx-4,fy-3,fx,fy-5,fx+5,fy-4,fx+6,fy+1,fx+3,fy+5);
    poly(g,c.dark,null,fx-3,fy,fx+1,fy+2,fx+5,fy,fx+3,fy+4,fx-2,fy+3);
    poly(g,c.lit,null,fx-3,fy-2,fx,fy-4,fx+4,fy-3,fx,fy-2);
  }
  function head(g,c,alien,power,hurt) {
    if (alien) {
      poly(g,c.dark,ink,-13,-4,-8,-14,-1,-16,11,-11,14,-3,9,8,-10,7,-16,3);
      for(const s of [-1,1]){
        const x=s*8;
        poly(g,'#e89129',ink,x-2,-7,x-4,-13,x+s*6,-22,x+4,-8);
        poly(g,gold,null,x-2,-11,x+s*5,-19,x+1,-10);
      }
    } else {
      poly(g,power?'#00618c':'#9a1536',ink,-8,10,-17,9,-13,6,-24,2,-17,-1,-23,-9,-9,-6,-13,-17,6,-12,10,-3);
    }
    poly(g,c.skin,ink,-11,-4,-4,-10,11,-7,12,-1,15,3,12,4,11,9,7,12,-3,10,-8,6,-12,5,-14,0);
    poly(g,c.dark,null,-12,-1,-7,1,-2,-8,4,-7,0,2,4,8,10,9,7,11,-3,9,-8,5,-12,4);
    poly(g,c.lit,null,2,-3,11,-5,11,-1,5,1);
    if (alien) {
      poly(g,c.skin,ink,-10,1,-17,-4,-13,6,-7,5);
      poly(g,'#211c48',ink,-10,-6,-6,-13,0,-10,9,-13,13,-7,4,-5,1,1,-4,-5);
      poly(g,power?ivory:rose,null,-3,-10,2,-8,1,-4);
    } else {
      const red=power?'#39eaff':'#f83d26';
      poly(g,red,ink,-8,4,-13,-4,-22,-11,-12,-9,-19,-20,-7,-14,-8,-24,4,-15,10,-22,10,-15,17,-17,13,-9,17,-6,11,-6,9,-2,5,-6,-1,0,0,-6,-7,-2);
      poly(g,power?ivory:'#ffbb42',null,-16,-17,-4,-12,-5,-19,3,-13,8,-19,7,-12,14,-15,8,-9,0,-10,-7,-9);
      poly(g,power?'#078ec9':'#bd182b',null,-18,-10,-7,-7,-4,-8,-9,0,-11,-5);
    }
    poly(g,ink,null,1,-3,12,0,10,4,5,4);
    if (!hurt) {
      poly(g,ivory,null,3,-1,11,1,10,3,6,3);
      g.fillStyle=power?(alien?rose:cyan):ink;g.fillRect(8,.6,2,3);
    }
    poly(g,ink,null,6,7,11,6,10,8);
  }
  function aura(g,f,t) {
    const c=f.color;
    for(let i=0;i<16;i++) {
      const x=i*4-30, y=-63-Math.sqrt(900-x*x)*1.25-10*sin(t*.2+i);
      poly(g,c+'8e',null,0,-4,x,-30,x*1.3,y,x*.75,y+29,x*.4,-12);
    }
    for(let i=0;i<7;i++){
      const a=i*4.8,x=cos(a)*35, y=-((t*2+i*33)%112);
      poly(g,ivory,null,x-2,y,x,y-9,x+2,y);
    }
  }
  function fighter(g,f,t,reduced) {
    g.save(); g.translate(round(f.x),198+round(f.y)); g.scale(f.facing,1);
    const alien=f.p2,c=alien?onyx:sora, p=f.pose;
    const power=f.ki===100 || p==='beam' || p==='win';
    const hurt=p==='hit' || p==='open' || p==='down';
    const jab=p==='jab',cross=p==='cross'||p==='counter',kick=p==='kick'||p==='smash';
    const strike=moves[p] ? clamp(1-max(0,abs(incoming(f))-2)/5,0,1) : 0;
    const charge=p==='beam' && incoming(f)>0;
    const fire=p==='beam' && !charge;
    const idle=p==='idle',step=idle && f.stride && !reduced ? sin(f.age*.39) : 0;
    const launch=kick*strike;
    if (p==='down') { g.translate(21,-5);g.rotate(-PI*.46);g.scale(.78,.74); }
    if (p==='blink') g.globalAlpha=.52;
    if (power) aura(g,f,t);
    if (!reduced && moves[p] && incoming(f)>0 && incoming(f)<6) {
      for(let i=0;i<6;i++) {
        const j=-(i+1)*11;
        poly(g,i%2?ivory:f.color,null,-6,j,-75+(i*13)%40,j+4,-20,j+5);
      }
    }
    const y=round(-32+sin(t*.12)*1.5+abs(step)*3-launch*6+(charge?4:0)+(alien?-4:0));
    leg(g,c,-3,y,-11+step*8,y+17,-21+step*11+launch*13,-7,false);
    leg(g,c,3,y,16+launch*6-step*8,y+9-launch*21,19+launch*25-step*11,-7-launch*49,kick);
    // The body leans around the waist, keeping both feet anchored.
    g.translate(0,y);
    const lean=hurt?-.42 : launch?-.44 : (jab||cross) ? .08+strike*.32 :
      charge||p==='recoil'?-.21 : (fire?.25:idle?.11+f.stride*f.facing*.12:0);
    g.rotate(lean);
    const flutter=round(3*sin(t*.16));
    poly(g,alien?rose:'#316aff',ink,0,2,-12,-3,-22,-6+flutter,-33,-3+flutter,-24,-1+flutter,-28,3+flutter,-14,3,0,6);
    if (p==='win') arm(g,c,7,-20,12,-32,17,-45);
    else if (fire) arm(g,c,6,-20,19,-23,31,-27);
    else if (charge) arm(g,c,7,-21,16,-12,4,-14);
    else if (jab) arm(g,c,7,-21,16+strike*5,-12-strike*11,17+strike*17,-20-strike*12);
    else if (hurt||kick) arm(g,c,6,-20,6,-7,15,-2);
    else arm(g,c,7,-20,19,-10,21,-24);
    poly(g,alien?'#292145':ivory,ink,-8,3,-13,-17,-10,-25,-4,-28,7,-26,13,-21,13,-13,8,-4,10,3);
    poly(g,alien?'#6c559e':'#a0c8e3',null,-11,-20,-6,-12,-3,-6,8,-10,4,-4,9,1,-9,1);
    poly(g,c.skin,ink,-5,-28,7,-26,5,-15);
    if (alien) {
      poly(g,gold,ink,-12,-23,-3,-19,5,-14,11,-21,13,-17,5,-10,-8,-16);
      poly(g,rose,ink,-1,-15,4,-17,7,-13,4,-9);
    } else {
      poly(g,c.deep,null,-9,-25,4,-15,9,-24,11,-21,3,-10);
      poly(g,c.cloth,null,2,-13,6,-16,0,-3,-5,-3);
    }
    poly(g,alien?'#852373':c.deep,ink,-9,-4,10,-3,10,2,-8,3);
    poly(g,alien?rose:c.rim,null,-8,-3,8,-2,8,0,-6,0);
    g.save();g.translate(3,-36);g.rotate(-lean*.55);
    head(g,c,alien,power,hurt);g.restore();
    if (fire) arm(g,c,-7,-20,10,-19,29,-24);
    else if (charge) arm(g,c,-7,-21,-16,-9,-4,-8);
    else if (cross) arm(g,c,-7+strike*12,-20,5+strike*15,-9-strike*14,8+strike*26,-18-strike*15);
    else if (kick||jab||hurt||p==='win') arm(g,c,-8,-20,-19,-10,-12,-5);
    else arm(g,c,-7,-20,-10,-7,3,-13);
    if (alien) {
      poly(g,'#392c68',ink,-19,-22,-12,-29,-5,-28,-1,-20,-13,-17);
      poly(g,gold,null,-18,-22,-12,-27,-5,-26,-12,-24,-11,-19);
    }
    if (charge) {
      const r=3+f.age*.55;
      circle(g,-1,-11,r+3,f.color);
      circle(g,-1,-11,r*.75,ivory);
    }
    if (f.stun>0 && !reduced) circle(g,1,-15,11,'#fff9');
    g.restore();
  }
})();
