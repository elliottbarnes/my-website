// Aurora X. All coordinates are in the 320 × 240 viewport.
(() => {
  'use strict';
  const { PI, sin, cos, abs, min, max, round, hypot } = Math;
  const ink = '#150d35', pink = '#ff68bb', mint = '#64ffdd', gold = '#ffca50', white = '#fffaef';
  function disc(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill();
  }
  function poly(g, color, ...p) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.fill();
  }
  // Print the aurora, moon and city lights only once per run.
  function night() {
    const layer = document.createElement('canvas');
    layer.width = 320; layer.height = 240;
    const g = layer.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 215);
    ['#100d34','#381966','#8c4a9f','#ff7197'].forEach((color,i) => sky.addColorStop(i/3, color));
    g.fillStyle = sky; g.fillRect(0,0,320,240);
    disc(g,241,42,42,'#ff9acc18'); disc(g,241,42,36,'#ff9acc25');
    disc(g,241,42,32,'#ffbaba'); disc(g,240,43,31,'#f173ac');
    for (let i=0; i<50; i++) {
      const a=i*7.61, r=12+(i*31%16);
      disc(g,240+cos(a)*r,43+sin(a)*r,1+i%4,'#b738902d');
    }
    for (let i=0; i<320; i++) {
      const y = 77+sin(i/42)*17+cos(i/17)*11, h = 40+sin(i*.57)*6+cos(i/21)*11;
      const arc = g.createLinearGradient(0,y-h,0,y);
      arc.addColorStop(0,'#58fbd100'); arc.addColorStop(.93,'#58fbd182'); arc.addColorStop(1,'#aeffec05');
      g.fillStyle=arc; g.fillRect(i,y-h,1,h);
      const top = 162 + (i-190)**2 / 610;
      g.fillStyle='#94ecff'; g.fillRect(i,top,1,95);
      g.fillStyle='#6b62c7'; g.fillRect(i,top+2,1,95);
      g.fillStyle='#282062'; g.fillRect(i,top+5+sin(i/8),1,95);
      const coast=top+15+sin(i/14)*4+sin(i/6)*4+cos(i/2);
      g.fillStyle=ink; g.fillRect(i,coast,1,95);
      if (i%3) {
        g.fillStyle=i%2 ? '#e5925b' : '#fbd892';
        g.fillRect(i, coast+(i*13)%9,1,1);
      }
    }
    for (let i=0; i<110; i++) {
      const x=i*173%320, y=i*563%155;
      g.fillStyle=i%2 ? '#ffd2f8' : '#9898fc'; g.fillRect(x,y,1,1);
      if (!(i%13)) { g.fillRect(x-1,y,3,1); g.fillRect(x,y-2,1,5); }
    }
    return layer;
  }

  // Each broken pair of panels exposes another ring of the transmitter.
  function jammer(g,d,t) {
    const banks = Math.ceil(d.hp/16);
    const spread = sin(3*t)*2;
    for (const s of [-1,1]) {
      poly(g,ink,0,-14,24*s,-10,35*s,-21+spread,31*s,6,18*s,16,0,10);
      poly(g,'#6956bb',12*s,-9,24*s,-7,32*s,-16+spread,29*s,4,19*s,13,10*s,6);
      poly(g,pink,15*s,1,31*s,-12+spread,28*s,-3,17*s,9);
      for(let i=0;i<banks;i++) {
        const u=s*(30+i*8), y=spread+6-i*5;
        poly(g,ink,u,y-10,u+10*s,y-19,u+7*s,y+6,u-s,y+11);
        poly(g,'#da3e89',u+2*s,y-8,u+8*s,y-15,u+5*s,y+5,u+s,y+7);
        poly(g,gold,u+2*s,y-8,u+8*s,y-15,u+3*s,y-2);
      }
    }
    disc(g,0,0,21,ink); disc(g,0,0,18,'#8d459f'); disc(g,0,0,15,ink);
    for (let i=0;i<8;i++) {
      const a=i*PI/4+t*(5-banks);
      disc(g,cos(a)*17,sin(a)*17,2,d.warn ? white : pink);
    }
    const r=d.warn ? 12 : 9;
    disc(g,0,0,r+2,'#b72963'); disc(g,0,0,r,d.flash>0?white:gold);
    poly(g,'#c11d42',-r,0,0,-r,r,0,0,r);
    disc(g,0,0,r*.4,white);
  }
  function drone(g,d,t,wave) {
    g.save(); g.translate(round(d.x),round(d.y));
    if (d.boss) jammer(g,d,t);
    else {
      const spread=sin(5*t+d.slot)*2;
      for (const s of [-1,1]) {
        if (wave===1) {
          poly(g,ink,s*5,-6,s*16,-11+spread,s*10,5,0,6);
          poly(g,'#f8683a',s*5,-4,s*14,-9+spread,s*9,2,0,5);
          poly(g,gold,s*6,-3,s*14,-9+spread,s*7,0);
          poly(g,ink,s*4,0,s*13,7+spread,s*6,6);
        } else if(wave===2) {
          poly(g,ink,0,-10,12*s,-6,18*s,3+spread,10*s,11+spread,8*s,2,0,6);
          poly(g,gold,0,-8,11*s,-4,16*s,3+spread,12*s,7+spread,11*s,0,0,5);
          disc(g,10*s,-4,3,ink); disc(g,10*s,-4,1.5,pink);
        } else {
          poly(g,ink,0,-13,16*s,-2,5*s,10+spread,0,14);
          poly(g,'#bd89ff',0,-11,13*s,-2,4*s,7+spread,0,11);
          poly(g,pink,0,-10,12*s,-2,4*s,-4,0,8);
        }
      }
      disc(g,0,0,8,ink); disc(g,0,-1,6,d.flash>0 ? white : '#bc3566');
      disc(g,0,0,5,'#68164e'); disc(g,0,1,3.5,d.warn ? white : gold);
      disc(g,0,1,1.5,d.warn ? '#ed2841' : white);
    }
    if (d.warn) {
      const y=d.boss?25:12;
      poly(g,ink,-7,y,7,y,0,y+7);
      poly(g,gold,-5,y+1,5,y+1,0,y+5);
    }
    g.restore();
  }

  function transmission(g) {
    // The two lights in the radio portrait belong to Kit's sister.
    g.fillStyle=ink; g.fillRect(91,40,138,84);
    g.strokeStyle=mint; g.lineWidth=2; g.strokeRect(93,42,134,80);
    for(const s of [-1,1]) for(let i=0;i<3;i++) {
      g.beginPath(); g.arc(160,82,82+i*13,s<0 ? PI-.27 : -.27,s<0 ? PI+.27 : .27);
      g.strokeStyle=i===2?'#89c6da':mint; g.stroke();
    }
    poly(g,pink,111,83,208,83,195,97,122,97);
    g.fillStyle=white; g.fillRect(123,70,69,13); g.fillRect(148,61,33,9);
    g.fillStyle='#e55468'; g.fillRect(129,57,11,13);
    for(let i=0;i<7;i++) {
      g.fillStyle=ink; g.fillRect(126+i*9,73,6,6);
      if(i===1 || i===5) {disc(g,129+i*9,76,7,'#ffcc5490');disc(g,129+i*9,76,3,white);}
    }
    g.fillStyle=mint; g.font='bold 11px monospace'; g.textAlign='center';
    g.fillText('FINCH ONLINE',160,114);
  }

  function fighter(g, x, lean, shield, ready, t) {
    g.save(); g.translate(round(x),208); g.rotate(lean*.14);
    for(const s of [-1,1]) {
      const plume=20+sin(t*38+s)*4;
      poly(g,pink,4*s,5,7*s,plume+7,10*s,5);
      poly(g,white,5*s,5,7*s,plume,9*s,5);
      poly(g,ink,0,-17,4*s,-6,11*s,1,13*s,-5,17*s,11,7*s,8,0,11);
      poly(g,'#a091f9',0,-14,4*s,-4,13*s,3,15*s,9,5*s,6,0,9);
      poly(g,white,0,-14,4*s,-3,14*s,6,3*s,2,0,6);
      poly(g,'#6859c0',4*s,2,7*s,-3,9*s,7,5*s,7);
    }
    poly(g,ink,0,-10,3,1,0,4,-3,1);
    poly(g,mint,0,-8,1,1,-2,1);
    if (shield>0 || ready) {
      g.beginPath(); g.arc(0,0,22,PI*1.06,PI*1.94);
      g.lineWidth=shield>0 ? 3 : 1; g.strokeStyle=shield>0 ? white : mint; g.stroke();
      if (shield>0) { g.fillStyle='#33ffed66'; g.fill(); }
    }
    g.restore();
  }

  globalThis.HarbourOrbit = ({sound, reduced}) => {
    let bg, t=0, x=160, vx=0, life=4, invincible=0, shield=0, charge=0, fire=0;
    let score=0, wave=0, clock=0, incoming=0, next=0, reflected=0, perfect=0, bonus=0, end=null;
    let enemies=[], shots=[], sparks=[];
    function spawn() {
      wave++; clock=0; incoming=1.4; next=0; shots=[];
      const count=[0,5,8,10,1][wave];
      enemies=Array.from({length:count}, (_,i)=>({
        slot:i, boss:wave===4, hp:wave===4 ? 48 : 3+wave, flash:0, warn:false,
        baseX:160+(i%5-(min(count,5)-1)/2)*49, baseY:wave===4 ? 56 : 36+Math.floor(i/5)*36
      }));
      position();
    }
    function position() {
      for(const d of enemies) {
        d.x=d.baseX+(d.boss ? 100*sin(clock*1.3) : 26*sin(clock*(.65+wave*.25)+d.slot*.46));
        d.y=d.baseY+(d.boss ? 18*sin(clock*2) : 11*sin(clock*2+d.slot*.72));
        d.warn=incoming<.4 && d===enemies[next%enemies.length];
      }
    }
    function burst(px,py,color) {
      if(reduced) return;
      for(let i=0;i<10;i++) sparks.push({x:px,y:py,dx:cos(i*2.4)*(30+i*4),dy:sin(i*2.4)*(30+i*4),life:.36,color});
    }
    function shoot(d) {
      const speed=d.boss ? 127 : 74+wave*13;
      const angle=Math.atan2(x-d.x,208-d.y);
      for (const offset of d.boss ? [-.32,0,.32] : [0]) {
        shots.push({enemy:true,x:d.x,y:d.y,dx:sin(angle+offset)*speed,dy:cos(angle+offset)*speed});
      }
    }
    function step(dt,held,pressed) {
      if(end) return;
      t+=dt; clock+=dt; bonus-=dt; invincible-=dt; shield-=dt; charge-=dt; incoming-=dt; fire-=dt;
      const dir=(held.right?1:0)-(held.left?1:0);
      vx+=(dir*198-vx)*.27;
      x=max(16,min(304,x+vx*dt));
      if(pressed.a && charge<=0) { shield=.68; charge=2.4; sound('boost'); }
      position();
      if(fire<=0) {
        shots.push({x,y:192,dx:0,dy:-330});
        fire=.13;
      }
      if(incoming<=0) {
        shoot(enemies[next%enemies.length]);
        next+=enemies.length%3===0 ? 1 : 3;
        incoming=wave===4 ? .64 : 1.17-wave*.17;
      }
      for(const b of shots) {
        b.x+=b.dx*dt; b.y+=b.dy*dt;
        if(b.enemy) {
          const dist=hypot(x-b.x,208-b.y);
          if(shield>0 && dist<26) {
            const target=enemies.reduce((a,d)=>abs(d.x-x)<abs(a.x-x)?d:a);
            b.enemy=false; b.returned=true; b.dy=-360; b.dx=(target.x-b.x)*360/(b.y-target.y);
            // The first 150ms of a parry earns a precision bonus, even on a triple volley.
            if(shield>.53) { perfect++; score+=125; bonus=.65; }
            score+=75; reflected++; sound('pick'); burst(b.x,b.y,mint);
          } else if(invincible<=0 && dist<11) {
            b.dead=true; invincible=1.3; life--; sound('hit'); burst(x,208,pink);
            if(!life) { end='loss'; return; }
          }
        } else {
          for(const d of enemies) {
            if(d.hp<=0 || abs(b.x-d.x)>(d.boss?24:12) || abs(b.y-d.y)>(d.boss?18:9)) continue;
            b.dead=true; d.flash=.06; d.hp-=b.returned?12:1; score+=10;
            if(d.hp<=0) { score+=150; burst(d.x,d.y,gold); sound('shot'); }
            break;
          }
        }
      }
      for (const d of enemies) d.flash-=dt;
      for (const p of sparks) { p.life-=dt; p.x+=p.dx*dt; p.y+=p.dy*dt; }
      shots=shots.filter(b=>!b.dead && b.x>-6 && b.x<326 && b.y>-5 && b.y<246);
      sparks=sparks.filter(p=>p.life>0);
      enemies=enemies.filter(d=>d.hp>0);
      if(!enemies.length) {
        if(wave===4) { end='win'; shots=[]; sparks=[]; score+=life*250; sound('clear'); }
        else { spawn(); charge=0; sound('pick'); }
      }
    }
    function draw(g) {
      bg ||= night();
      g.drawImage(bg,0,0);
      if(!reduced) for(let i=0; i<36; i++) {
        g.fillStyle=i%3 ? '#bfa7f8' : white;
        g.fillRect(i*127%320,round((i*67+t*(19+i))%240),1,1+i%3);
      }
      for(const d of enemies) {
        drone(g,d,reduced?0:t,wave);
        if(d.boss) {
          g.fillStyle=ink; g.fillRect(110,6,100,7);
          g.fillStyle=pink; g.fillRect(112,8,d.hp*2,3);
        }
      }
      if(end==='win') transmission(g);
      else if(bonus>0) {
        g.fillStyle=ink; g.fillRect(max(1,min(230,round(x)-44)),159,89,14);
        g.fillStyle=mint; g.font='bold 11px monospace'; g.textAlign='center';
        g.fillText('PERFECT +125',max(45,min(274,round(x))),170);
      }
      for(const b of shots) {
        if(b.enemy) {
          disc(g,b.x,b.y,5,ink); disc(g,b.x,b.y,4,'#ff5724'); disc(g,b.x,b.y,2,'#fff691');
        } else {
          g.fillStyle=mint; g.fillRect(round(b.x)-1,round(b.y),3,9);
          g.fillStyle=white; g.fillRect(round(b.x),round(b.y),1,7);
          if(b.returned) disc(g,b.x,b.y,5,mint);
        }
      }
      for(const p of sparks) { g.fillStyle=p.color; g.fillRect(round(p.x),round(p.y),2,2); }
      g.globalAlpha=invincible>0?.6:1;
      fighter(g,x,reduced ? 0 : vx/198,shield,charge<=0,reduced?0:t);
      g.globalAlpha=1;
      g.fillStyle=ink; g.fillRect(x-15,231,30,5);
      g.fillStyle=mint; g.fillRect(x-14,232,28*(1-max(0,charge)/2.4),3);
    }
    spawn();
    return {step,draw,stats:()=>({
      score,end,beat:wave-1,perfect,status:(wave===4?'Boss':'Wave '+wave+'/4')+' · Hull '+life+'/4',
      message: reflected+' reflected. '+(end==='win'?'Finch is back on the radio!':'Reflect when the mint arc lights up.')
    })};
  };
})();
