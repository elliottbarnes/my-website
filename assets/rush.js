// Ki Rush 64. Sora flies a three-lane course. Heights, banking and bends are
// projected from the same distance as the next target, even during a dash.
(() => {
  'use strict';
  const {abs, cos, floor, max, min, PI, round, sin} = Math;
  const ink='#132047', cream='#fffada', white='#fff', gold='#ffd629', fire='#f85c19', mint='#64ffff';
  const rows = [
    '.o.', '..o', '.o.', 'o..', 'ox.', 'x.o', 'oxx',
    '.o.', 'xo.', '.xo', 'o.x', '.ox', 'x.o', 'xxo',
    'o.x', '.ox', '..o', 'ox.', '.xo', 'xo.', 'oxx'
  ];
  const starColours=['#ff5c5c','#ff982c','#ffe844','#65ed75','#2de4ff','#8176ff','#ff7bc9'];
  const palettes = [
    ['#056cca','#0ec5ff','#c5feff','#72c6ed','#2399cd','#568b98','#376b8a','#99ee58','#169c61'],
    ['#6440c7','#ff8b6c','#fff2ad','#f0bdac','#cf7588','#a45972','#643b75','#f2ef72','#d7583e'],
    ['#2c186c','#7f45cc','#ff9165','#ca7eca','#824ba1','#6f3e8f','#432375','#ff7464','#bc334f'],
    ['#0062c1','#0ecfff','#fffeb0','#88ecff','#32abca','#589cb0','#225e95','#c8ff4d','#21c077']
  ];
  const clamp=(v,lo,hi)=>max(lo,min(hi,v));
  function poly(c,colour,x,y,...points) {
    c.fillStyle=colour; c.beginPath(); c.moveTo(x,y);
    for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath(); c.fill();
  }
  function dot(c,colour,x,y,r,h=r) {
    c.fillStyle=colour; c.beginPath(); c.ellipse(x,y,r,h,0,0,2*PI); c.fill();
  }
  function circle(c,colour,r,width) {
    c.strokeStyle=colour; c.lineWidth=width;
    c.beginPath(); c.arc(0,0,r,0,2*PI); c.stroke();
  }
  function cross(c,x,y,r) {
    poly(c,white,x-r,y,x-1,y-1,x,y-1.4*r,x+1,y-1,x+r,y,x+1,y+1,x,y+1.4*r,x-1,y+1);
  }

  function cloud(c,x,y,k,shadow) {
    dot(c,shadow,x,y+3*k,42*k,8*k);
    dot(c,white,x-14*k,y-4*k,17*k,10*k);
    dot(c,white,x+7*k,y-7*k,14*k,15*k);
    dot(c,white,x+22*k,y-2*k,10*k,9*k);
    dot(c,white,x,y,43*k,6*k);
  }

  // A small cached panoramic layer leaves only nearby crags, rings, and
  // characters to draw each frame.
  function panorama(stage) {
    const layer=document.createElement('canvas');
    layer.width=386; layer.height=298;
    const c=layer.getContext('2d'), p=palettes[stage];
    const sky=c.createLinearGradient(0,0,0,285);
    sky.addColorStop(0,p[0]); sky.addColorStop(.26,p[1]); sky.addColorStop(.54,p[2]);
    sky.addColorStop(.72,p[3]); sky.addColorStop(1,p[4]);
    c.fillStyle=sky; c.fillRect(0,0,386,298);
    const sx=stage%2 ? 104 : 278;
    dot(c,'#fffdd639',sx,65,43); dot(c,'#fffdd65a',sx,65,31); dot(c,cream,sx,65,24);
    for (let i=0;i<12;i++) {
      const x=i*67%404, y=17+i*29%93;
      poly(c,'#fffde1b2',x-68,y+2,x-14,y-1,x,y-3,x+32,y-3,x-8,y+1);
    }
    for (let i=0;i<18;i++) {
      const x=i*107%411, y=140-abs(x-191)*.28+sin(i*57)*21;
      poly(c,p[3],x-44,177,x-14,y+12,x,y,x+13,y+7,x+21,y+26,x+33,y+27,x+59,177);
      poly(c,p[4],x,157,x+4,y+6,x+14,y+10,x+14,y+28,x+35,157);
    }
    for (let i=0;i<13;i++) cloud(c,i*71%407,153+i*19%37,.9+i%3*.38,p[3]);
    for (let i=0;i<33;i++) {
      const x=i*67%405, y=202+i*29%88;
      dot(c,p[3],x,y,34+i%6,2);
      dot(c,white,x-5,y-3,28,1);
    }
    return layer;
  }

  function lookout(c) {
    poly(c,ink,-40,0,40,0,30,12,9,20,0,35,-9,20,-30,12);
    poly(c,cream,-35,2,36,2,28,10,0,20,-25,12);
    poly(c,'#b76e42',0,19,14,2,35,2,27,11);
    dot(c,gold,0,0,44,5); dot(c,cream,0,-2,43,4);
    dot(c,ink,0,-26,21,19); dot(c,'#0ba9b7',0,-27,19,17);
    dot(c,'#74eade',-8,-32,7,8);
    c.fillStyle=ink; c.fillRect(-26,-27,52,6); c.fillRect(-1,-50,2,10);
    c.fillStyle=gold; c.fillRect(-25,-26,50,4); dot(c,gold,0,-46,3);
    c.fillStyle=ink; c.fillRect(-18,-21,36,17);
    c.fillStyle='#0c709f'; c.fillRect(-17,-20,34,16);
    for (let x=-18;x<=18;x+=12) {
      c.fillStyle=ink; c.fillRect(x-3,-22,6,21);
      c.fillStyle=cream; c.fillRect(x-2,-22,4,20);
      c.fillStyle=gold; c.fillRect(x-3,-6,7,4);
    }
    for (const x of [-35,35]) {
      c.fillStyle=ink; c.fillRect(x-1,-13,2,11); dot(c,gold,x,-14,3);
    }
  }

  function pillar(c,x,y,k,side,p) {
    c.save(); c.translate(x,y); c.scale(k*side,k);
    poly(c,p[6],-42,0,36,-7,55,23,79,123,34,168,28,291,-19,291,-39,107,-57,91);
    poly(c,p[5],-41,3,22,0,7,120,-14,149,-5,72,-37,96);
    poly(c,'#fff39d93',-41,0,-20,0,-22,46,-29,28,-37,85,-48,84);
    poly(c,p[6],1,4,3,54,-9,98,-8,42);
    poly(c,p[8],-56,3,-26,-17,4,-20,49,-4,55,9,29,4,19,20,-5,8,-13,19,-25,8,-43,16,-39,5);
    poly(c,p[7],-56,3,-35,-14,-8,-18,29,-15,42,-7,11,-3,1,3,-7,-3,-30,4,-34,-2);
    c.fillStyle=ink;c.fillRect(7,-40,4,23);
    dot(c,p[8],9,-41,22,10); dot(c,p[7],4,-45,19,8);
    c.restore();
  }

  function ring(c,angle) {
    circle(c,'#ffb02052',46,14); circle(c,ink,43,10);
    circle(c,'#f88817',43,7); circle(c,gold,43,5); circle(c,cream,45,1.4);
    dot(c,'#fffcd4a0',0,0,18); dot(c,ink,0,0,13);
    dot(c,'#ed5518',0,0,11); dot(c,'#ffab0b',-1,-2,10);
    dot(c,cream,-5,-6,3);
    poly(c,'#ca2917',0,-6,2,-1,8,-1,3,2,5,7,0,4,-5,7,-3,2,-8,-1,-2,-1);
    for (let i=0;i<3;i++) {
      const a=angle+i*PI*2/3;
      cross(c,43*cos(a),43*sin(a),6);
    }
  }

  function meteor(c,angle) {
    for(let i=0;i<9;i++) {
      const a=i*PI*2/9;
      const r=43+sin(angle*6+i*17)*7;
      poly(c,'#ff7121',32*cos(a-.4),32*sin(a-.4),r*cos(a),r*sin(a),32*cos(a+.4),32*sin(a+.4),0,0);
    }
    dot(c,gold,0,0,34);
    c.rotate(angle);
    poly(c,ink,-31,5,-27,-18,-13,-30,11,-31,28,-16,31,8,16,30,-14,27);
    poly(c,'#5e4569',-27,4,-23,-16,-11,-27,9,-26,25,-13,16,11,-11,14);
    poly(c,'#bd6964',-25,-15,-10,-27,8,-25,1,-18,-14,-14,-21,-2);
    poly(c,'#b23752',15,12,26,-12,27,8,14,24,-12,24);
    poly(c,fire,-21,24,-5,6,-26,-10,-3,-5,12,-29,9,-6,26,14,5,10);
    poly(c,gold,-14,20,-1,4,-19,-7,-3,-1,9,-21,5,-4,19,11,4,6);
    dot(c,cream,0,0,6);
  }

  // Behind Sora. The far arm leads in flight and the near leg bends at
  // the knee. The sash and boot trail lag a change of direction.
  function sora(c,t,stamp,power,punch,lean) {
    const shade=power?'#fb8214':'#9d143d', hair=power?'#ffe73c':'#f63824';
    const tan='#eb8755', skin='#ffc483', navy='#182d7b', blue='#3066ed';
    const sway=sin(t*14)*4;
    poly(c,ink,5,-16,16,-27,12,-37,18,-43,26,-40,29,-30,26,-13,17,-3);
    poly(c,skin,7,-15,19,-26,15,-36,20,-40,24,-38,27,-30,24,-14,17,-6);
    poly(c,hair,16,-25,27,-27,27,-34,15,-32);
    poly(c,tan,20,-21,24,-23,20,-14,22,-14,18,-8);
    poly(c,ink,-15,-13,-25,-12,-36,3,-33,10,-27,13,-20,11,-12,0);
    poly(c,tan,-15,-11,-24,-10,-34,3,-30,9,-22,8,-13,2);
    poly(c,skin,-19,-11,-24,-10,-34,3,-30,8,-29,2,-21,-3);
    poly(c,'#db2940',-31,-2,-23,5,-27,9,-34,3);
    poly(c,ink,-10,-21,-19,-16,-22,-7,-16,-10,-13,9,13,9,15,-7,20,-6,17,-16,11,-22);
    poly(c,'#869ce3',-10,-19,-17,-15,-19,-10,-15,-13,-12,6,11,6,14,-12,17,-10,15,-16);
    poly(c,white,-11,-19,-17,-14,-14,-15,-11,-8,-12,1,1,5,-6,-1,9,5,12,-10,15,-14);
    dot(c,ink,0,-6,7);
    if (stamp) {
      c.fillStyle=cream;
      for(let i=0;i<8;i++) for(let j=0;j<8;j++) if(stamp[i]&(128>>j)) c.fillRect(j-4,i-10,1,1);
    } else poly(c,cream,1,-12,-4,-5,0,-5,-1,0,5,-8,1,-8);
    poly(c,ink,-14,3,13,5,16,12,27,19,26,27,18,33,5,29,-4,16,-12,28,-25,27,-26,16);
    poly(c,navy,-13,5,12,7,14,14,25,20,24,26,17,30,7,28,-2,12,-13,25,-23,24,-24,18);
    poly(c,blue,-12,7,11,9,21,21,13,19,14,25,5,16,4,11,-13,18,-7,12,-20,17);
    poly(c,ink,-13,2,14,4,12,11,-15,8);
    poly(c,'#50a4ff',-13,4,12,5,11,8,-13,6);
    poly(c,blue,-11,6,-27,13,-36,22+sway,-46,19+sway,-29,8);
    const boot=(x,y,direction)=>{
      c.save(); c.translate(x,y); c.rotate(direction);
      poly(c,ink,-9,-10,7,-11,10,-4,9,9,3,12,-7,11,-11,2);
      poly(c,white,-7,-8,6,-9,9,-4,7,8,2,10,-5,9,-9,2);
      poly(c,navy,-6,-6,5,-7,7,0,5,7,-4,7,-7,1);
      c.fillStyle=gold; c.fillRect(-6,-3,12,3);
      c.restore();
    };
    boot(-19,22+sway*.5,-.45+lean*.3); boot(16,31-sway*.35,.35);
    c.translate(0,punch?-3:0);
    poly(c,ink,-13,-16,-24,-29,-17,-29,-23,-43,-12,-38,-13,-52,-1,-42,6,-54,10,-40,22,-47,17,-31,24,-34,17,-22,20,-21,7,-14,-2,-11);
    poly(c,shade,-12,-18,-20,-27,-13,-26,-18,-38,-9,-34,-10,-46,0,-36,5,-48,8,-36,18,-42,13,-28,20,-31,13,-21,16,-21,5,-16,-2,-14);
    poly(c,hair,-14,-22,-17,-26,-9,-23,-17,-37,-7,-32,-10,-45,0,-36,5,-47,7,-32,17,-41,9,-23,14,-25,7,-19,3,-25,0,-17,-4,-27,-6,-20);
    poly(c,power?white:'#ff9143',-7,-39,1,-33,5,-43,2,-30,-2,-29);
  }

  globalThis.CapsuleRush=({sound,reduced,stamp})=>{
    let z=.2, lane=0, lean=0, next=0, dash=0, reload=0, queued=0;
    let bankTime=0, course=0, halo=0, haloX=0;
    let t=0, freeze=0, power=0, hurt=0, near=false, scatter=0, fragmentX=0;
    let score=0, chain=0, best=0, orbs=0, hearts=4, end=null, message='';
    const starfall=()=>best>=12;
    let note='', fade=0, sky, scene=-1, finale=0, lastStrike=false;
    const beat=()=>floor(next/7);
    const danger=()=>rows[next]?.[round(lane)+1]==='x';
    function notice(text,value=0) {
      score+=value;
      note=text+(value ? ' +'+value : '');
      fade=.71;
    }
    function crossGate() {
      const tile=rows[next][round(lane)+1];
      next++;
      if(tile==='o'||(tile==='x' && (dash>0 || power>0))) {
        const smash=tile==='x', perfect=smash && dash>.42;
        chain++; best=max(chain,best);
        orbs=min(7,orbs+1);
        reload=0;
        if(!smash) {
          halo=.24; haloX=round(lane)*96;
        } else {
          scatter=.34; fragmentX=lane*96;
          freeze=.055;
        }
        const points=(perfect?300:smash?200:100)*min(5,chain);
        if (chain%4===0) {
          power=2.7; notice(chain===12?'STARFALL!':'GOLD RUSH!',points); sound('beam');
        } else {
          notice(perfect?'PERFECT!':smash?'SMASH!':'RING ×'+chain,points);
          sound(smash?'punch':'pick');
        }
      } else if(tile==='x') {
        chain=0; hearts--; hurt=.48; freeze=.08;
        notice('HIT!'); sound('hit');
        if(!hearts) {
          end='loss'; message='Dash as a rock reaches you, or switch lanes to dodge.';
        }
      } else if(near) {
        notice('GRAZE!',75); reload=0; sound('vanish');
      } else chain=0;
      near=false;
      if(next===rows.length && !end) {
        power=0; dash=0; reload=0;
        if(orbs===7) { notice('FINAL STRIKE!'); sound('boost'); }
      }
    }

    function step(dt,held,pressed) {
      if(end) return;
      if(pressed.a) queued=.17;
      if(freeze>0) { freeze-=dt; return; }
      t+=dt;
      halo=max(0,halo-dt); fade=max(0,fade-dt); scatter=max(0,scatter-dt); hurt=max(0,hurt-dt);
      power=max(0,power-dt); dash=max(0,dash-dt); reload=max(0,reload-dt);
      if(next===rows.length) {
        lane*=.85; lean*=.8;
        const before=finale;
        finale+=dt;
        if(orbs===7 && queued>0 && !lastStrike && finale<1) {
          lastStrike=true; notice('OVERDRIVE!',1000); sound('punch');
        }
        queued=0;
        if(before<1 && finale>=1) {
          if(orbs===7) { sound('beam'); scatter=.72; fragmentX=0; }
          else { sound('hit'); end='loss'; message=orbs+'/7 orbs. Smash rocks for extra orbs.'; }
        }
        if(finale>1.85) {
          score+=hearts*250+(starfall()?3000:0);
          end='win'; sound('clear');
          message=(starfall()?'Starfall +3000!':'Comet shattered!')+' Best chain ×'+best+'.';
        }
        return;
      }
      // A short phone tap still reaches its lane, then returns to centre.
      if(pressed.left || pressed.right) bankTime=.28;
      bankTime=max(0,bankTime-dt);
      if(held.left || held.right || pressed.left || pressed.right || !bankTime) {
        course=Number(!!(held.right||pressed.right))-Number(!!(held.left||pressed.left));
      }
      const shift=clamp(course-lane,-dt*8,dt*8);
      lean+=(shift/(dt*8)-lean)*dt*13;
      lane+=shift;
      if(queued>0 && !reload) {
        dash=.68; reload=1.28; queued=0; sound('boost');
      }
      queued=max(0,queued-dt);
      z+=dt*([.66,.82,.99][beat()]+(dash ? .4 : 0)+(power ? .19 : 0));
      if(next+1-z<.28 && danger()) near=true;
      if(z>=next+1) crossGate();
    }

    function draw(c) {
      const win=finale>=1 && orbs===7, stage=win?3:min(2,beat());
      if(scene!==stage) { scene=stage; sky=panorama(stage); }
      const a=reduced ? 0 : t, bank=reduced?0:lean;
      const horizon=82+sin(z*.9)*10;
      const bend=sin(z*.74)*25;
      const x=160+lane*96, y=168+sin(a*8)*2;
      const superMode=power>0 || (orbs===7 && finale>0);
      const rush=dash>0 || superMode;
      const aura=superMode ? gold : mint;
      c.save();
      if(!reduced) {
        const shake=hurt*6+scatter*3;
        c.translate(160+sin(t*76)*shake,120+cos(t*57)*shake);
        c.rotate(-bank*.048); c.translate(-160,-120);
      }
      c.drawImage(sky,round(-33+bend*.56-lane*9),round(-29+horizon-82));
      // The lookout sits above the sloping cloud layer and returns at dawn.
      const home=win ? 1.45 : .45+.05*sin(z*.26);
      c.save(); c.translate(win?160:90+bend*1.25,win?83:horizon-23);
      c.scale(home,home); lookout(c); c.restore();
      const project=d=>{
        const k=1/(1+d*1.55);
        return {k,cx:160+bend*(1-k)**2,cy:horizon+(168-horizon)*k};
      };
      if(!win) {
        for(let i=floor(z)+4;i>=floor(z)-1;i--) {
          const d=i+.6-z;
          if(d<=-.29) continue;
          const {k,cx,cy}=project(d);
          const side=i%2?1:-1;
          pillar(c,cx+side*207*k,cy-k*(125+sin(i*3)*48),k,side,palettes[stage]);
          cloud(c,cx-side*186*k,cy+k*72,k*1.85,palettes[stage][3]);
        }
        // Narrow ribbons mark the path without enclosing open sky in a road.
        for(const side of [-1,1]) {
          const width=side*54;
          for(let i=0;i<12;i++) {
            const d=(i/4+3-z%3)%3, p=project(d), q=project(d+.11);
            poly(c,'#fffde3a6',p.cx+width*p.k,p.cy+36*p.k,p.cx+(width+3)*p.k,p.cy+36*p.k,q.cx+width*q.k,q.cy+36*q.k);
          }
        }
      }
      if(!reduced && !win) {
        for(let i=0;i<(rush?34:13);i++) {
          const angle=i*2.4, q=(z*2.2+i*.383)%1;
          const r=84+q*155, tail=r*(rush ? .52 : .81);
          const dx=cos(angle), dy=sin(angle)*.75;
          poly(c,rush?'#ffffe3bd':'#ffffff80',160+r*dx,horizon+r*dy,160+tail*dx,horizon+tail*dy,161+r*dx,horizon+r*dy+2);
        }
      }
      if(next>=18 && !win) {
        const k=.38+(next-18)*.15+finale*.82;
        c.save(); c.translate(160,horizon-49+finale*43); c.scale(k,k);
        meteor(c,a*.7); c.restore();
      }
      for(let i=min(rows.length-1,next+2);i>=next;i--) {
        const {k,cx,cy}=project(max(0,i+1-z));
        for(let j=0;j<3;j++) {
          const token=rows[i][j];
          if(token==='.') continue;
          c.save(); c.translate(cx+96*k*(j-1),cy); c.scale(k,k);
          c.globalAlpha=clamp(1.95-i+z,.28,1);
          if(token==='o') ring(c,a*2); else meteor(c,a*1.4+i);
          c.restore();
        }
      }
      if(halo && !reduced) {
        c.save();
        const r=1+(.24-halo)*11;
        c.translate(160+haloX*r,168+(r-1)*41);
        c.globalAlpha=halo/.24;
        circle(c,gold,42*r,8*r); circle(c,cream,42*r,3*r);
        c.restore();
      }
      if(win) {
        for(let i=0;i<7;i++) {
          const q=i*PI*2/7-.53;
          const ox=160+90*cos(q), oy=85+62*sin(q);
          if(starfall()) {
            poly(c,starColours[i],ox-4,oy,ox+4,oy,180+153*cos(q),-30);
            dot(c,starColours[i],ox,oy,10);
            cross(c,ox,oy,11);
          } else {
            dot(c,gold,ox,oy,6); cross(c,ox,oy,5);
          }
        }
      }
      if(scatter && !reduced) {
        const age=(win ? .72 : .34)-scatter;
        for(let i=0;i<16;i++) {
          const angle=i*2.4, dist=(age*340+32)*(1+i%4*.12);
          const px=160+fragmentX+cos(angle)*dist, py=(win?89:168)+sin(angle)*dist*.67;
          poly(c,i%2?gold:ink,px-5,py+3,px+6,py-5,px+3,py+4);
        }
      }
      if(finale>0 && !win) {
        for(let i=0;i<orbs;i++) {
          const q=i*PI*2/7+a*5;
          dot(c,fire,x+66*cos(q),y+41*sin(q),7);
          cross(c,x+66*cos(q),y+41*sin(q),5);
        }
      }
      c.save(); c.translate(x,y); c.rotate(bank*.32);
      if(win && starfall()) {
        for(const side of [-1,1]) {
          c.save(); c.scale(side,1);
          for(let i=0;i<7;i++) {
            const span=127-10*i, rise=13*i-38;
            poly(c,starColours[i],17,-11,53,rise+2,span,rise-12,span-20,rise+3,53,rise+14,24,24);
            poly(c,white,42,rise+7,span-10,rise-7,span-31,rise+3);
          }
          c.restore();
        }
      }
      if(rush) {
        const flicker=sin(a*32)*9;
        poly(c,superMode?'#ffda2588':'#6affff88',-39,74,-48,19,-35,-23,-22,-48,0,-65,28,-44,47,-4,46,73,22,29,9,90,-17,38);
        for(const side of [-1,1]) {
          poly(c,aura,0,-65,side*42,-26,side*(48+flicker),40,side*30,-26);
          poly(c,white,side*40,-25,side*43,64,side*31,13);
        }
      }
      for(let i=-1;i<=1;i+=2) {
        poly(c,aura,14*i,5,(29+sin(a*10)*4)*i,86,10*i,84,0,26);
        poly(c,white,17*i,10,19*i,86,14*i,86);
      }
      if(win && finale<1.5) {
        if(!reduced) {
          const pulse=1-(finale-1)*2;
          c.save(); c.translate(0,-79); c.globalAlpha=pulse;
          circle(c,gold,128-pulse*92,7); cross(c,0,0,84*pulse); c.restore();
        }
        const size=lastStrike?39:21;
        poly(c,aura,-9,9,-size,-76,0,-94,size,-76,8,12);
        poly(c,white,-6,0,-size*.65,-80,size*.65,-80,6,0);
      }
      c.scale(.84,.84); sora(c,a,stamp,superMode,dash>0,bank); c.restore();
      c.restore();

      // Stable HUD. Movement and transformation effects never move the meters.
      c.save();
      poly(c,ink,0,0,97,0,87,24,0,24);
      for(let i=0;i<7;i++) {
        dot(c,i<orbs?fire:'#495981',10+i*12,12,5);
        if (i<orbs) dot(c,gold,9+i*12,11,3);
      }
      poly(c,ink,242,0,320,0,320,24,252,24);
      for(let i=0;i<4;i++) {
        const hx=261+i*15;
        poly(c,i<hearts?'#ff5b63':'#445178',hx,19,hx-6,12,hx-6,8,hx-3,6,hx,9,hx+3,6,hx+6,8,hx+6,12);
      }
      c.font='bold 11px monospace'; c.textAlign='center';
      const warning=!end && !dash && !power && danger() && next+1-z<.77;
      if((warning || (fade && !end)) && !win) {
        const label=warning?(reload>.17?'DODGE!':'DASH!'):note;
        const w=label.length*3.5+10;
        poly(c,ink,164-w,5,164+w,5,156+w,23,156-w,23);
        c.fillStyle=warning?cream:gold; c.fillText(label,160,18);
      }
      if(!end && !finale) {
        poly(c,ink,0,215,65,215,55,240,0,240);
        c.fillStyle=reload?cream:aura; c.fillText('DASH',28,228);
        c.fillRect(7,232,42*(1-reload/1.28),3);
      }
      if(hurt) {
        c.strokeStyle='#ff573f'; c.lineWidth=5; c.strokeRect(0,0,320,240);
      }
      c.restore();
    }

    function stats() {
      const hint=end?'':next===rows.length ? (orbs===7?'Dash now for a final blow!':'')
        : starfall()?'Starfall unlocked! Stay alive for 3,000 bonus points.'
        : power?'Gold rush! Smash through anything.'
        : orbs===7?'Link 12 rings or smashes to unlock Starfall.'
        : ['Hold left or right. Release to fly down the middle.',
          'Dash through rocks to earn orbs and reload.',
          'Wait for the rock to get close for a perfect hit.'][beat()];
      return {score,status:orbs+'/7 orbs · Chain ×'+chain,beat:beat(),end,message,hint};
    }
    return {step,draw,stats};
  };
})();
