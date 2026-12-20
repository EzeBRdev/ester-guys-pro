import * as THREE from 'three';
import { makeSky, makeCloudsAndIslands, makeLights, glossyMat,
  ParticlePool, makeParticlePoints, CONFETTI_COLORS,
  createAdaptiveQuality, podiumHTML } from './visual.js';
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
// ---------- estado salvo ----------
const save=JSON.parse(localStorage.getItem('esterGuysPro')||'{}');
const cfg=Object.assign({name:'',color:'#ff5d8f',acc:'coroa',map:'corrida',mode:'corrida',volume:70,mute:false,quality:'leve',sens:100,showFps:true,records:{}},save);
function persist(){localStorage.setItem('esterGuysPro',JSON.stringify(cfg));}
// ---------- áudio WebAudio gerado ----------
let AC=null,master=null;
function audioInit(){ if(AC) {AC.resume&&AC.resume();return;}
  try{AC=new (window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.connect(AC.destination);applyVolume();}catch(e){}
}
function applyVolume(){ if(master) master.gain.value=cfg.mute?0:cfg.volume/100*0.5; }
function tone(f,d=0.15,type='sine',vol=0.6,slide=0){ if(!AC||cfg.mute)return;
  const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(40,f+slide),AC.currentTime+d);
  g.gain.setValueAtTime(vol,AC.currentTime);g.gain.exponentialRampToValueAtTime(0.001,AC.currentTime+d);
  o.connect(g);g.connect(master);o.start();o.stop(AC.currentTime+d);
}
const sfx={
  click:()=>tone(660,.08,'triangle',.4), jump:()=>tone(320,.18,'sine',.5,380),
  bounce:()=>tone(200,.25,'sine',.7,700), hit:()=>tone(140,.15,'square',.35,-60),
  fall:()=>tone(600,.4,'sine',.4,-450), check:()=>{tone(880,.12,'triangle',.5);setTimeout(()=>tone(1174,.15,'triangle',.5),90);},
  count:()=>tone(440,.15,'square',.4), go:()=>tone(880,.35,'square',.5),
  win:()=>[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.3,'triangle',.6),i*140)),
  lose:()=>[400,340,280].forEach((f,i)=>setTimeout(()=>tone(f,.3,'triangle',.5),i*160)),
  menu:()=>[523,659,784].forEach((f,i)=>setTimeout(()=>tone(f,.2,'triangle',.3),i*110)),
};
// ---------- Three.js ----------
const canvas=$('game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:cfg.quality!=='leve',powerPreference:'high-performance'});
const qualityCap=()=>cfg.quality==='leve'?0:cfg.quality==='normal'?1:2;
let fxScale=1,curTier=null,adaptive=null;
function makeAdaptive(){
  adaptive=createAdaptiveQuality({startTier:qualityCap(),maxTier:qualityCap(),onApply(tier){
    curTier=tier;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,tier.pixelRatio));
    renderer.setSize(innerWidth,innerHeight);
    fxScale=tier.particles;
  }});
}
function applyQuality(){
  if(adaptive&&curTier){
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,curTier.pixelRatio));
    renderer.setSize(innerWidth,innerHeight);
  }else makeAdaptive();
}
applyQuality(); addEventListener('resize',applyQuality);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();toast('A placa de vídeo pausou (contexto WebGL perdido). Toque para recarregar.');canvas.onclick=()=>location.reload();});
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0x87ceeb,60,160);
scene.add(makeSky(THREE));
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.1,300);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
scene.add(makeLights(THREE));
const MAT=c=>glossyMat(THREE,c);
const BOX=new THREE.BoxGeometry(1,1,1), SPH=new THREE.SphereGeometry(1,14,12), CYL=new THREE.CylinderGeometry(1,1,1,12);
// nuvens e ilhas flutuantes decorativas (instanciadas, baratas)
const decor=makeCloudsAndIslands(THREE); scene.add(decor);
// partículas (poeira/confete) com pool reutilizável
const pool=new ParticlePool(320);
const fx=makeParticlePoints(THREE,pool); scene.add(fx.points);
// ---------- personagem ----------
const COLORS=['#ff5d8f','#ffb703','#06d6a0','#4361ee','#9b5de5','#f15bb5','#00bbf9','#fee440','#ff7b54','#7bd88f','#ffffff','#333333'];
const ACCS=[['nenhum','Nenhum'],['coroa','👑 Coroa'],['chapeu','🎩 Chapéu'],['laco','🎀 Laço'],['oculos','🕶️ Óculos'],['antena','📡 Antena'],['estrela','⭐ Estrela']];
function makeCharacter(color,acc){
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body);
  const mat=MAT(new THREE.Color(color).getHex()), dark=MAT(0x222233), white=MAT(0xffffff);
  const torso=new THREE.Mesh(SPH,mat); torso.scale.set(0.42,0.55,0.38); torso.position.y=0.62; body.add(torso);
  const belly=new THREE.Mesh(SPH,white); belly.scale.set(0.3,0.38,0.16); belly.position.set(0,0.55,0.28); body.add(belly);
  for(const sx of[-1,1]){
    const eye=new THREE.Mesh(SPH,dark); eye.scale.setScalar(0.07); eye.position.set(0.15*sx,0.92,0.34); body.add(eye);
    const shine=new THREE.Mesh(SPH,white); shine.scale.setScalar(0.025); shine.position.set(0.17*sx,0.96,0.4); body.add(shine);
    const cheek=new THREE.Mesh(SPH,MAT(0xffaabb)); cheek.scale.set(0.09,0.05,0.03); cheek.position.set(0.28*sx,0.78,0.3); body.add(cheek);
  }
  const mouth=new THREE.Mesh(SPH,dark); mouth.scale.set(0.09,0.05,0.03); mouth.position.set(0,0.76,0.37); body.add(mouth);
  const limbs={};
  for(const [name,sx,sy] of [['armL',-1,0.78],['armR',1,0.78],['legL',-1,0.28],['legR',1,0.28]]){
    const pivot=new THREE.Group(); pivot.position.set(0.42*sx*(name.startsWith('arm')?1:0.55),sy,0);
    const limb=new THREE.Mesh(CYL,mat); limb.scale.set(0.11,0.42,0.11); limb.position.y=-0.2; pivot.add(limb);
    const tip=new THREE.Mesh(SPH,name.startsWith('leg')?dark:mat); tip.scale.setScalar(0.13); tip.position.y=-0.42; pivot.add(tip);
    body.add(pivot); limbs[name]=pivot;
  }
  // acessório
  const accG=new THREE.Group(); accG.position.y=1.18; body.add(accG);
  if(acc==='coroa'){const c=new THREE.Mesh(CYL,MAT(0xffd700));c.scale.set(0.26,0.2,0.26);accG.add(c);
    for(let i=0;i<5;i++){const s=new THREE.Mesh(SPH,MAT(0xffd700));s.scale.setScalar(0.07);const a=i/5*Math.PI*2;s.position.set(Math.cos(a)*0.24,0.14,Math.sin(a)*0.24);accG.add(s);}}
  else if(acc==='chapeu'){const b=new THREE.Mesh(CYL,MAT(0x333344));b.scale.set(0.42,0.05,0.42);accG.add(b);
    const t=new THREE.Mesh(CYL,MAT(0x333344));t.scale.set(0.26,0.34,0.26);t.position.y=0.18;accG.add(t);}
  else if(acc==='laco'){for(const sx of[-1,1]){const w=new THREE.Mesh(SPH,MAT(0xff2e88));w.scale.set(0.2,0.12,0.08);w.position.x=0.18*sx;w.rotation.z=0.5*sx;accG.add(w);}
    const c=new THREE.Mesh(SPH,MAT(0xff2e88));c.scale.setScalar(0.09);accG.add(c);}
  else if(acc==='oculos'){for(const sx of[-1,1]){const l=new THREE.Mesh(BOX,dark);l.scale.set(0.24,0.16,0.05);l.position.set(0.16*sx,-0.24,0.36);accG.add(l);}}
  else if(acc==='antena'){const a=new THREE.Mesh(CYL,dark);a.scale.set(0.03,0.4,0.03);a.position.y=0.2;accG.add(a);
    const b=new THREE.Mesh(SPH,MAT(0xff3355));b.scale.setScalar(0.1);b.position.y=0.44;accG.add(b);}
  else if(acc==='estrela'){const s=new THREE.Mesh(new THREE.OctahedronGeometry(0.22),MAT(0xffe45e));s.position.y=0.15;accG.add(s);}
  // sombra blob (barata, sem shadow map)
  const blob=new THREE.Mesh(new THREE.CircleGeometry(0.45,16),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.25}));
  blob.rotation.x=-Math.PI/2; blob.position.y=0.03; g.add(blob);
  return {group:g,body,limbs,blob,phase:Math.random()*6};
}
function animateCharacter(ch,anim,speed,dt,time){
  ch.phase+=dt*(anim==='run'?11:3);
  const s=Math.sin(ch.phase), L=ch.limbs;
  if(anim==='run'){L.armL.rotation.x=s*0.9;L.armR.rotation.x=-s*0.9;L.legL.rotation.x=-s*1;L.legR.rotation.x=s*1;
    ch.body.position.y=Math.abs(Math.cos(ch.phase))*0.08;ch.body.rotation.x=0.14;}
  else if(anim==='jump'){L.armL.rotation.x=-2.6;L.armR.rotation.x=-2.6;L.legL.rotation.x=0.7;L.legR.rotation.x=-0.4;ch.body.rotation.x=-0.1;}
  else if(anim==='fall'){L.armL.rotation.z=2.4;L.armR.rotation.z=-2.4;L.armL.rotation.x=0;L.armR.rotation.x=0;L.legL.rotation.x=0.5;L.legR.rotation.x=-0.5;ch.body.rotation.x=0.25;}
  else if(anim==='celebrate'){const b=Math.abs(Math.sin(time*7));ch.body.position.y=b*0.35;
    L.armL.rotation.z=2.8;L.armR.rotation.z=-2.8;ch.body.rotation.y=Math.sin(time*7)*0.4;}
  else{L.armL.rotation.x=s*0.12;L.armR.rotation.x=-s*0.12;L.legL.rotation.x=0;L.legR.rotation.x=0;
    ch.body.position.y=Math.sin(time*2+ch.phase)*0.03;ch.body.rotation.x=0;ch.body.rotation.y=0;}
  if(anim!=='fall'&&anim!=='celebrate'){L.armL.rotation.z=0.25;L.armR.rotation.z=-0.25;}
}
function nameSprite(name){
  const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');
  x.font='bold 34px system-ui';x.textAlign='center';x.lineWidth=7;x.strokeStyle='rgba(0,0,0,.65)';
  x.strokeText(name,128,42);x.fillStyle='#fff';x.fillText(name,128,42);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));
  sp.scale.set(2.2,0.55,1);sp.position.y=1.85;return sp;
}
// ---------- mapas ----------
const MAPS={
  corrida:{name:'🏃 Corrida Insana',desc:'Pista rápida com vãos, plataformas móveis e trampolins.'},
  montanha:{name:'⛰️ Montanha Maluca',desc:'Suba degraus e rampas até o topo nevado.'},
  arena:{name:'🎡 Arena Giratória',desc:'Sobreviva às barras giratórias na arena.'},
  ponte:{name:'🌉 Ponte do Caos',desc:'Ponte estreita com pêndulos empurrando.'},
  tropical:{name:'🌴 Paraíso Tropical',desc:'Ilhas, areia e trampolins sobre o mar.'},
  extrema:{name:'💀 Sobrevivência Extrema',desc:'Arena que encolhe. Último de pé vence!'},
};
const MODES={corrida:'🏁 Corrida',sobrevivencia:'🛡️ Sobrevivência',eliminacao:'❌ Eliminação (3 vidas)',treino:'🎯 Treino (bots)'};
let world=null; // {group,platforms,obstacles,spawn,finish,killY,length,waypoints,arena}
function plat(list,x,y,z,w,d,color,opts={}){
  const p=Object.assign({x,y,z,w,d,h:opts.h||1,color,type:'solid',dx:0,dy:0,dz:0,baseX:x,baseY:y,baseZ:z},opts);
  list.push(p);return p;
}
function buildMap(mapId,seed=1){
  if(world) scene.remove(world.group);
  const group=new THREE.Group(), platforms=[], obstacles=[], waypoints=[];
  let spawn={x:0,y:2,z:4},finish=null,killY=-8,length=120,sky=0x87ceeb,arena=null;
  const rng=(()=>{let s=seed||1;return()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};})();
  const C=[0xff5d8f,0xffb703,0x06d6a0,0x4361ee,0x9b5de5,0x00bbf9];
  if(mapId==='corrida'){
    plat(platforms,0,0,6,14,14,0x06d6a0);
    let z=-4,y=0;
    for(let i=0;i<14;i++){z-=9;y=clamp(y+(rng()-0.4)*1.6,0,4);
      const w=i%4===3?5:9;
      if(i%5===4) plat(platforms,(rng()-0.5)*4,y,z,w,7,C[i%6],{type:'moving',axis:'x',range:3.2,speed:0.9,phase:rng()*6});
      else plat(platforms,(rng()-0.5)*3,y,z,w,7,C[i%6]);
      if(i%4===2) plat(platforms,0,y+0.6,z-2,2.4,2.4,0xff3355,{type:'bounce',h:0.5});
      if(i%4===0) obstacles.push({type:'bar',x:0,y:y+1,z, len:7,speed:(i%8?1:-1)*1.1,phase:rng()*6});
      waypoints.push({x:0,y:y+1,z});
    }
    finish={x:0,y:y+1,z:z-11}; plat(platforms,0,y,z-11,14,12,0xffd700); length=Math.abs(z)+16;
    plat(platforms,0,-6,-length/2,60,length+40,0x3a86ff,{h:0.5,type:'decor'}); // chão decorativo (água/chão longe)
  }
  else if(mapId==='montanha'){
    plat(platforms,0,0,6,14,14,0x7bd88f); let y=0,z=0;
    for(let i=0;i<18;i++){y+=0.85;z-=6.5;const x=Math.sin(i*0.8)*4.5;
      plat(platforms,x,y,z,i>13?6:8,6,i>13?0xffffff:C[i%6]);
      if(i%6===5) plat(platforms,x,y+0.6,z-1,2.2,2.2,0xff3355,{type:'bounce',h:0.5});
      waypoints.push({x,y:y+1,z});}
    finish={x:0,y:y+1.5,z:z-9}; plat(platforms,0,y+0.8,z-9,13,11,0xffd700); length=Math.abs(z)+16; killY=-6;
  }
  else if(mapId==='arena'||mapId==='extrema'){
    const R=mapId==='extrema'?15:17; arena={x:0,z:-30,r:R};
    plat(platforms,0,0,6,12,10,0x06d6a0); plat(platforms,0,0,-6,6,14,C[3]);
    // arena em anéis de caixas (aproxima círculo com AABBs)
    for(let ring=0;ring<3;ring++){const rr=R-ring*5;
      for(let i=0;i<16;i++){const a=i/16*Math.PI*2;
        plat(platforms,Math.cos(a)*rr*0.82,ring*0.0,-30+Math.sin(a)*rr*0.82,rr*0.62,rr*0.62,ring===1?C[1]:C[ring%6],{arenaRing:ring});}}
    plat(platforms,0,0.4,-30,7,7,0xffd700);
    obstacles.push({type:'bar',x:0,y:1,z:-30,len:R*1.5,speed:mapId==='extrema'?1.5:1.0,phase:0});
    obstacles.push({type:'bar',x:0,y:2.2,z:-30,len:R*1.1,speed:-0.8,phase:2});
    spawn={x:0,y:2,z:6}; finish={x:0,y:1.5,z:-30}; length=42; killY=-7;
    waypoints.push({x:0,y:1,z:-10},{x:0,y:1,z:-22},{x:4,y:1,z:-30},{x:-4,y:1,z:-34},{x:0,y:1,z:-26});
    plat(platforms,0,-6,-30,80,80,0xff6b35,{h:0.5,type:'decor'}); // lava decorativa
    sky=mapId==='extrema'?0xff9e7d:0x87ceeb;
  }
  else if(mapId==='ponte'){
    plat(platforms,0,0,6,13,12,0x06d6a0); let z=-2;
    for(let i=0;i<10;i++){z-=10;const w=i%3===2?3.2:5.5;
      plat(platforms,Math.sin(i*1.2)*2.5,0,z,w,10.5,0xb08968);
      if(i%2===0) obstacles.push({type:'pendulum',x:Math.sin(i*1.2)*2.5,y:6,z:z-2,len:5.2,speed:1.3,phase:i});
      if(i%4===3) plat(platforms,Math.sin(i*1.2)*2.5,0.6,z+3,2.2,2.2,0xff3355,{type:'bounce',h:0.5});
      waypoints.push({x:Math.sin(i*1.2)*2.5,y:1,z});}
    finish={x:0,y:1,z:z-11}; plat(platforms,0,0,z-11,13,11,0xffd700); length=Math.abs(z)+16;
    plat(platforms,0,-7,-length/2,70,length+30,0x3a86ff,{h:0.5,type:'decor'});
  }
  else{ // tropical
    sky=0x7fe7dc; plat(platforms,0,0,6,14,13,0xffe8a3); let z=-4;
    for(let i=0;i<13;i++){z-=9.5;const x=(rng()-0.5)*9;
      plat(platforms,x,0,z,7.5,7.5,0xffe8a3);
      plat(platforms,x,0.55,z,5,5,0x7bd88f,{h:0.3});
      if(i%3===1) plat(platforms,x,1,z-2,2.4,2.4,0xff3355,{type:'bounce',h:0.5});
      if(i%4===2) obstacles.push({type:'bar',x,y:1.6,z,len:6,speed:1.2,phase:rng()*6});
      // palmeira decorativa
      obstacles.push({type:'palm',x:x+2.6,y:0.5,z:z+2.4});
      waypoints.push({x,y:1,z});}
    finish={x:0,y:1,z:z-11}; plat(platforms,0,0,z-11,14,12,0xffd700); length=Math.abs(z)+16;
    plat(platforms,0,-2.2,-length/2,90,length+40,0x00b4d8,{h:0.5,type:'decor'});
    killY=-1.6;
  }
  // meshes
  for(const p of platforms){
    const m=new THREE.Mesh(BOX,MAT(p.color));
    m.scale.set(p.w,p.h,p.d); m.position.set(p.x,p.y-p.h/2,p.z); group.add(m); p.mesh=m;
    if(p.type==='bounce'){const top=new THREE.Mesh(CYL,MAT(0xffffff));top.scale.set(0.9,0.18,0.9);
      top.position.set(p.x,p.y+0.1,p.z);group.add(top);p.topMesh=top;}
    if(p.type!=='decor'&&p.w>=6){ // faixa quadriculada simples na chegada
      if(finish&&Math.abs(p.z-finish.z)<2) for(let i=-2;i<=2;i++){const sq=new THREE.Mesh(BOX,MAT(i%2?0x111111:0xffffff));
        sq.scale.set(1.6,0.12,1.6);sq.position.set(i*1.7,p.y+0.06,p.z+3);group.add(sq);}
    }
  }
  if(finish){ // arco de chegada
    for(const sx of[-1,1]){const post=new THREE.Mesh(CYL,MAT(0xff5d8f));post.scale.set(0.35,5,0.35);
      post.position.set(finish.x+4.2*sx,finish.y+2,finish.z);group.add(post);}
    const beam=new THREE.Mesh(BOX,MAT(0x4361ee));beam.scale.set(9.4,1.1,0.7);
    beam.position.set(finish.x,finish.y+4.6,finish.z);group.add(beam);
  }
  for(const o of obstacles){
    if(o.type==='bar'){const pivot=new THREE.Group();pivot.position.set(o.x,o.y,o.z);
      const bar=new THREE.Mesh(BOX,MAT(0xff3355));bar.scale.set(o.len,0.55,0.55);pivot.add(bar);
      const hub=new THREE.Mesh(CYL,MAT(0x333344));hub.scale.set(0.5,1.6,0.5);hub.position.y=-0.4;pivot.add(hub);
      group.add(pivot);o.mesh=pivot;}
    else if(o.type==='pendulum'){const pivot=new THREE.Group();pivot.position.set(o.x,o.y,o.z);
      const rod=new THREE.Mesh(CYL,MAT(0x666677));rod.scale.set(0.09,o.len,0.09);rod.position.y=-o.len/2;pivot.add(rod);
      const ball=new THREE.Mesh(SPH,MAT(0xff3355));ball.scale.setScalar(1.05);ball.position.y=-o.len;pivot.add(ball);
      group.add(pivot);o.mesh=pivot;o.ballLocalY=-o.len;}
    else if(o.type==='palm'){const trunk=new THREE.Mesh(CYL,MAT(0x9c6644));trunk.scale.set(0.22,3.4,0.22);
      trunk.position.set(o.x,o.y+1.7,o.z);trunk.rotation.z=0.18;group.add(trunk);
      for(let i=0;i<5;i++){const leaf=new THREE.Mesh(BOX,MAT(0x2ec4b6));leaf.scale.set(2.4,0.12,0.6);
        const a=i/5*Math.PI*2;leaf.position.set(o.x+Math.cos(a)*1.1,o.y+3.5,o.z+Math.sin(a)*1.1);leaf.rotation.y=-a;leaf.rotation.z=0.35;group.add(leaf);}}
  }
  scene.fog.color.set(sky);
  scene.add(group);
  world={group,platforms,obstacles,spawn,finish,killY,length,waypoints,arena,mapId,seed,shrink:1};
  return world;
}
function updateWorld(time){
  if(!world)return;
  for(const p of world.platforms){
    const ox=p.x,oy=p.y,oz=p.z;
    if(p.type==='moving'){const s=Math.sin(time*p.speed+p.phase)*p.range;
      if(p.axis==='x')p.x=p.baseX+s; else p.y=p.baseY+s;}
    p.dx=p.x-ox;p.dy=p.y-oy;p.dz=p.z-oz;
    if(p.mesh)p.mesh.position.set(p.x,p.y-p.h/2,p.z);
    if(p.topMesh)p.topMesh.position.set(p.x,p.y+0.1,p.z);
    if(p.arenaRing!==undefined&&world.mapId==='extrema'){
      const hide=world.shrink<1-p.arenaRing*0.34;
      p.disabled=hide; if(p.mesh)p.mesh.visible=!hide;
    }
  }
  for(const o of world.obstacles){
    if(o.type==='bar'){o.angle=time*o.speed+o.phase;o.mesh.rotation.y=o.angle;}
    if(o.type==='pendulum'){o.angle=Math.sin(time*o.speed+o.phase)*0.85;o.mesh.rotation.z=o.angle;
      o.ballX=o.x+Math.sin(o.angle)*o.len;o.ballY=o.y-Math.cos(o.angle)*o.len;o.ballZ=o.z;}
  }
}

// ---------- física ----------
const GRAV=-26, SPEED=8.2, JUMP=10.5;
function makeActor(name,color,acc,isBot=false){
  const ch=makeCharacter(color,acc); scene.add(ch.group);
  const label=nameSprite(name); ch.group.add(label);
  return {name,color,acc,isBot,ch,pos:new THREE.Vector3(0,2,4),vel:new THREE.Vector3(),
    rot:Math.PI,ground:false,coyote:0,jumpBuf:0,anim:'idle',finished:false,eliminated:false,
    place:0,progress:0,checkpoint:null,wp:0,skill:0.75+Math.random()*0.35,lives:3,respawnT:0,remote:false,target:null};
}
function physicsStep(a,dt,input,time){
  if(a.finished||a.eliminated){a.anim=a.finished?'celebrate':'fall';return;}
  // movimento relativo à câmera já convertido em input.x/z (mundo)
  const accel=a.ground?42:16;
  a.vel.x+= (input.x*SPEED-a.vel.x)*Math.min(1,accel*dt/SPEED*2.2);
  a.vel.z+= (input.z*SPEED-a.vel.z)*Math.min(1,accel*dt/SPEED*2.2);
  if(input.jump) a.jumpBuf=0.12; else a.jumpBuf=Math.max(0,a.jumpBuf-dt);
  a.coyote=a.ground?0.12:Math.max(0,a.coyote-dt);
  if(a.jumpBuf>0&&a.coyote>0){a.vel.y=JUMP;a.ground=false;a.coyote=0;a.jumpBuf=0;if(a===player){sfx.jump();pool.spawn(a.pos.x,a.pos.y+0.1,a.pos.z,{count:Math.round(10*fxScale),color:[1,1,1],speed:1.6,up:0.8,life:0.45});}}
  a.vel.y+=GRAV*dt; a.vel.y=Math.max(a.vel.y,-30);
  const prevY=a.pos.y;
  a.pos.x+=a.vel.x*dt; a.pos.z+=a.vel.z*dt; a.pos.y+=a.vel.y*dt;
  const wasGround=a.ground; a.ground=false; let standing=null;
  for(const p of world.platforms){
    if(p.type==='decor'||p.disabled) continue;
    const hw=p.w/2+0.32, hd=p.d/2+0.32;
    if(Math.abs(a.pos.x-p.x)>hw||Math.abs(a.pos.z-p.z)>hd) continue;
    const top=p.y;
    if(a.vel.y<=0.5&&prevY>=top-0.35&&a.pos.y<=top+0.02){
      a.pos.y=top;
      if(p.type==='bounce'){a.vel.y=15;a.ground=false;if(a===player){sfx.bounce();pool.spawn(a.pos.x,a.pos.y+0.1,a.pos.z,{count:Math.round(16*fxScale),color:[1,0.36,0.56],speed:2,up:3,life:0.6});}}
      else{a.vel.y=0;a.ground=true;standing=p;}
    }else if(a.pos.y<top-0.25&&a.pos.y>top-p.h-1.1&&prevY<top-0.25){
      // colisão lateral simples: empurra p/ fora pelo menor eixo
      const dx=a.pos.x-p.x,dz=a.pos.z-p.z;
      if(Math.abs(dx)/(p.w/2)>Math.abs(dz)/(p.d/2)) a.pos.x=p.x+Math.sign(dx||1)*hw;
      else a.pos.z=p.z+Math.sign(dz||1)*hd;
    }
  }
  if(!wasGround&&a.ground&&a===player)pool.spawn(a.pos.x,a.pos.y+0.1,a.pos.z,{count:Math.round(12*fxScale),color:[1,1,1],speed:1.8,up:0.7,life:0.5});
  a.standing=standing;
  if(standing){
    if(standing.w>=5&&Math.random()<0.02) a.checkpoint={x:a.pos.x,y:a.pos.y+0.2,z:a.pos.z};}
  // obstáculos que empurram
  for(const o of world.obstacles){
    if(o.type==='bar'){
      const dx=a.pos.x-o.x,dz=a.pos.z-o.z;
      const along=dx*Math.cos(o.angle||0)-dz*Math.sin(o.angle||0);
      const perp=dx*Math.sin(o.angle||0)+dz*Math.cos(o.angle||0);
      if(Math.abs(along)<o.len/2&&Math.abs(perp)<0.75&&Math.abs(a.pos.y+0.6-o.y)<1.1){
        const dir=Math.sign(o.speed)||1;
        a.vel.x+= -Math.sin(o.angle)*dir*7; a.vel.z+= -Math.cos(o.angle)*dir*7; a.vel.y=Math.max(a.vel.y,4.5);
        if(a===player)sfx.hit();
      }
    }else if(o.type==='pendulum'&&o.ballX!==undefined){
      const d=Math.hypot(a.pos.x-o.ballX,a.pos.y+0.6-o.ballY,a.pos.z-o.ballZ);
      if(d<1.45){a.vel.x+=Math.sign(Math.cos(time*o.speed+o.phase))*8;a.vel.y=Math.max(a.vel.y,5);if(a===player)sfx.hit();}
    }
  }
  const hSpeed=Math.hypot(a.vel.x,a.vel.z);
  if(hSpeed>0.6) a.rot=Math.atan2(a.vel.x,a.vel.z);
  a.anim=!a.ground?(a.vel.y>1.5?'jump':'fall'):(hSpeed>0.8?'run':'idle');
  // progresso
  if(world.finish) a.progress=clamp((world.spawn.z-a.pos.z)/(world.spawn.z-world.finish.z),0,1);
  // queda
  if(a.pos.y<world.killY) onFall(a);
}
function onFall(a){
  if(game.phase!=='playing') {respawn(a);return;}
  if(game.mode==='sobrevivencia'||(game.mode==='eliminacao'&&--a.lives<=0)){
    a.eliminated=true; a.anim='fall';
    if(a===player){sfx.fall();hudMsg('💀 Você foi eliminado!');if(net.room)netSend({type:'eliminated'});}
    else hudMsg('💀 '+a.name+' caiu!');
    checkEnd(); return;
  }
  if(a===player){sfx.fall();hudMsg(game.mode==='eliminacao'?('❤️ Vidas restantes: '+a.lives):'Ops! Voltando ao checkpoint…');}
  respawn(a);
}
function respawn(a){
  const c=a.checkpoint||world.spawn;
  a.pos.set(c.x,c.y+0.5,c.z); a.vel.set(0,0,0);
}
// ---------- jogo ----------
const game={phase:'menu',mode:cfg.mode,map:cfg.map,startTime:0,places:0,solo:true,seed:1,elapsed:0};
let player=null,actors=[],remotes=new Map();
function clearActors(){for(const a of actors)scene.remove(a.ch.group);actors=[];remotes.clear();player=null;}
function spawnGrid(i){return{x:world.spawn.x+(i%4-1.5)*1.8,y:world.spawn.y+0.5,z:world.spawn.z+Math.floor(i/4)*1.8};}
function startSolo(){
  audioInit(); game.solo=true; game.map=cfg.map; game.mode=cfg.mode; game.seed=Math.floor(Math.random()*1e6);
  buildMap(game.map,game.seed); clearActors();
  player=makeActor(cfg.name||'Você',cfg.color,cfg.acc);
  actors=[player];
  const botNames=['Bot • Luna','Bot • Theo','Bot • Mel','Bot • Bento','Bot • Nina','Bot • Otto','Bot • Ivy'];
  for(let i=0;i<7;i++){const b=makeActor(botNames[i],COLORS[(i+2)%COLORS.length],ACCS[i%ACCS.length][0],true);actors.push(b);}
  actors.forEach((a,i)=>{const s=spawnGrid(i);a.pos.set(s.x,s.y,s.z);a.checkpoint={...s};a.lives=3;});
  beginCountdown(Date.now()+3200);
}
function beginCountdown(startAt){
  game.phase='countdown'; game.startTime=startAt; game.places=0;
  showScreen(null); $('hud').classList.remove('hidden'); $('countdown').classList.remove('hidden');
  $('hud-map').textContent=MAPS[game.map].name+' • '+MODES[game.mode];
  camYaw=Math.PI; camPitch=0.32;
}
function hudMsg(t){const el=$('hud-msg');el.textContent=t;clearTimeout(el._t);el._t=setTimeout(()=>el.textContent='',2600);}
function toast(t){const el=$('toast');el.textContent=t;el.classList.remove('hidden');
  clearTimeout(el._t);el._t=setTimeout(()=>el.classList.add('hidden'),4200);}
function botInput(a,dt){
  const wps=world.waypoints;
  if(game.mode==='sobrevivencia'||game.map==='arena'||game.map==='extrema'){
    // bots fogem das barras e ficam na arena
    const t=game.elapsed+a.skill*10;
    const tx=Math.sin(t*0.7)*6, tz=-30+Math.cos(t*0.55)*6;
    const dx=tx-a.pos.x,dz=tz-a.pos.z,d=Math.hypot(dx,dz)||1;
    return{x:dx/d*a.skill,z:dz/d*a.skill,jump:Math.random()<dt*0.25};
  }
  let wp=wps[Math.min(a.wp,wps.length-1)]||world.finish;
  if(wp&&Math.hypot(wp.x-a.pos.x,wp.z-a.pos.z)<3.2&&a.wp<wps.length-1){a.wp++;wp=wps[a.wp];}
  const target=(a.wp>=wps.length-1&&world.finish)?world.finish:wp;
  if(!target)return{x:0,z:0,jump:false};
  const dx=target.x-a.pos.x,dz=target.z-a.pos.z,d=Math.hypot(dx,dz)||1;
  const needJump=a.ground&&((target.y>a.pos.y+0.7&&d<4.5)||(d>3&&Math.random()<dt*0.5));
  return{x:dx/d*a.skill,z:dz/d*a.skill,jump:needJump};
}
function checkFinish(a){
  if(game.phase!=='playing'||a.finished||a.eliminated||!world.finish)return;
  if(game.mode==='sobrevivencia')return;
  const d=Math.hypot(a.pos.x-world.finish.x,a.pos.z-world.finish.z);
  if(d<4.6&&Math.abs(a.pos.y-world.finish.y)<3){
    a.finished=true;a.place=++game.places;a.anim='celebrate';a.finishTime=game.elapsed;
    if(a===player){
      pool.spawn(a.pos.x,a.pos.y+2,a.pos.z,{count:Math.round(140*fxScale),color:CONFETTI_COLORS,speed:4.5,up:5.5,life:1.6,gravity:-7});
      sfx.win();hudMsg('🏆 Você chegou em '+a.place+'º!');
      const key=game.map+'_'+game.mode,prev=cfg.records[key];
      if(!prev||game.elapsed<prev){cfg.records[key]=+game.elapsed.toFixed(1);persist();}
      if(net.room)netSend({type:'finish'});
    }else hudMsg('🏁 '+a.name+' chegou em '+a.place+'º');
    checkEnd();
  }
}
function checkEnd(){
  if(game.phase!=='playing')return;
  const active=actors.filter(a=>!a.finished&&!a.eliminated);
  if(game.mode==='sobrevivencia'&&actors.length>1&&active.length<=1){
    if(active[0]){active[0].finished=true;active[0].place=1;}
    endGame();return;
  }
  if(active.length===0) endGame();
  else if(player&&(player.finished||player.eliminated)&&game.solo){
    // no solo, espera um pouco e encerra com classificação parcial
    setTimeout(()=>{if(game.phase==='playing')endGame();},3500);
  }
}
function ranking(){
  return actors.slice().sort((a,b)=>{
    if(a.place&&b.place)return a.place-b.place;
    if(a.place)return -1; if(b.place)return 1;
    if(a.eliminated!==b.eliminated)return a.eliminated?1:-1;
    return b.progress-a.progress;
  });
}
function endGame(){
  if(game.phase==='finished')return;
  game.phase='finished';
  const r=ranking();
  const myPlace=r.indexOf(player)+1;
  $('result-title').textContent=player&&player.eliminated?'💀 Eliminado!':myPlace===1?'🏆 VITÓRIA!':'🏁 Fim da partida — '+myPlace+'º lugar';
  $('result-podium').innerHTML=podiumHTML(r,escapeHtml);
  if(myPlace===1&&player)pool.spawn(player.pos.x,player.pos.y+2.5,player.pos.z,{count:Math.round(160*fxScale),color:CONFETTI_COLORS,speed:5,up:6,life:1.8,gravity:-7});
  $('result-list').innerHTML=r.map((a,i)=>'<li>'+(i+1)+'º — '+escapeHtml(a.name)+
    (a.finishTime?' ('+a.finishTime.toFixed(1)+'s)':a.eliminated?' (eliminado)':'')+'</li>').join('');
  if(myPlace!==1&&player&&!player.eliminated)sfx.lose();
  setTimeout(()=>{showScreen('screen-result');$('hud').classList.add('hidden');},1400);
}
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// ---------- controles ----------
const keys={}; let camYaw=Math.PI,camPitch=0.32;
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space')e.preventDefault();});
addEventListener('keyup',e=>keys[e.code]=false);
const joy={x:0,z:0,id:null}; let jumpHeld=false;
function bindJoystick(){
  const el=$('joystick'),knob=$('joy-knob');
  const move=e=>{const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    let dx=(e.clientX-cx)/(r.width/2),dy=(e.clientY-cy)/(r.height/2);
    const d=Math.hypot(dx,dy);if(d>1){dx/=d;dy/=d;}
    joy.x=dx;joy.z=dy;knob.style.transform=`translate(calc(-50% + ${dx*36}px),calc(-50% + ${dy*36}px))`;};
  el.addEventListener('pointerdown',e=>{joy.id=e.pointerId;el.setPointerCapture(e.pointerId);move(e);});
  el.addEventListener('pointermove',e=>{if(e.pointerId===joy.id)move(e);});
  const end=e=>{if(e.pointerId===joy.id){joy.id=null;joy.x=joy.z=0;knob.style.transform='translate(-50%,-50%)';}};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  const jb=$('btn-jump');
  jb.addEventListener('pointerdown',e=>{e.preventDefault();jumpHeld=true;});
  jb.addEventListener('pointerup',()=>jumpHeld=false);jb.addEventListener('pointerleave',()=>jumpHeld=false);
}
let camDrag=null;
canvas.addEventListener('pointerdown',e=>{camDrag={id:e.pointerId,x:e.clientX,y:e.clientY};});
canvas.addEventListener('pointermove',e=>{if(!camDrag||e.pointerId!==camDrag.id)return;
  camYaw-=(e.clientX-camDrag.x)*0.006*cfg.sens/100;
  camPitch=clamp(camPitch+(e.clientY-camDrag.y)*0.005*cfg.sens/100,0.05,1.1);
  camDrag.x=e.clientX;camDrag.y=e.clientY;});
canvas.addEventListener('pointerup',()=>camDrag=null);
function playerInput(){
  let ix=joy.x,iz=joy.z;
  if(keys.KeyA||keys.ArrowLeft)ix-=1; if(keys.KeyD||keys.ArrowRight)ix+=1;
  if(keys.KeyW||keys.ArrowUp)iz-=1; if(keys.KeyS||keys.ArrowDown)iz+=1;
  const d=Math.hypot(ix,iz); if(d>1){ix/=d;iz/=d;}
  // relativo à câmera: frente = -Z girado por camYaw
  const sin=Math.sin(camYaw),cos=Math.cos(camYaw);
  return{x:-ix*cos-iz*sin, z:ix*sin-iz*cos, jump:!!(keys.Space||jumpHeld)};
}
// ---------- rede ----------
const net={ws:null,room:null,myId:null,token:null,code:null,reconnectT:null,lastSent:0};
function wsUrl(){
  if(location.protocol.startsWith('http'))return (location.protocol==='https:'?'wss://':'ws://')+location.host;
  return 'ws://localhost:3000';
}
function netConnect(cb){
  if(location.hostname.endsWith('github.io')){
    $('multi-status').textContent='No GitHub Pages só dá pra jogar contra bots. Multiplayer: baixe o jogo e rode node server/server.js (mesmo Wi-Fi) — veja o README.';
    return;
  }
  if(net.ws&&net.ws.readyState===1)return cb&&cb();
  $('multi-status').textContent='Conectando ao servidor…';
  const ws=new WebSocket(wsUrl()); net.ws=ws;
  ws.onopen=()=>{$('multi-status').textContent='Conectado ✅';cb&&cb();};
  ws.onmessage=e=>netMessage(JSON.parse(e.data));
  ws.onclose=()=>{
    if(net.code&&net.token&&(game.phase==='playing'||net.room)){
      toast('Conexão caiu. Tentando reconectar…');
      clearTimeout(net.reconnectT);
      net.reconnectT=setTimeout(()=>netConnect(()=>netSend({type:'rejoin',code:net.code,playerId:net.myId,token:net.token})),1500);
    }
  };
  ws.onerror=()=>{$('multi-status').textContent='❌ Não consegui conectar. O servidor está rodando? (node server/server.js)';};
}
function netSend(o){if(net.ws&&net.ws.readyState===1)net.ws.send(JSON.stringify(o));}
function profile(){return{name:cfg.name||'Jogador',color:cfg.color,acc:cfg.acc};}
function netMessage(m){
  if(m.type==='error'){toast('⚠️ '+m.msg);$('multi-status').textContent='⚠️ '+m.msg;return;}
  if(m.type==='welcome'){net.myId=m.playerId;net.token=m.token;net.code=m.code;
    sessionStorage.setItem('egp-session',JSON.stringify({code:m.code,playerId:m.playerId,token:m.token}));
    if(m.rejoined)toast('Reconectado à sala '+m.code+' ✅');return;}
  if(m.type==='correct'&&player){player.pos.set(m.pos.x,m.pos.y,m.pos.z);player.vel.set(0,0,0);return;}
  if(m.type==='classified'){hudMsg('🏁 '+m.name+' chegou em '+m.place+'º');return;}
  if(m.type==='eliminated'){hudMsg('💀 '+m.name+' foi eliminado');return;}
  if(m.type==='result'){
    $('result-title').textContent='🏆 Classificação final';
    $('result-podium').innerHTML=podiumHTML(m.ranking,escapeHtml);
    $('result-list').innerHTML=m.ranking.map((r,i)=>'<li>'+(i+1)+'º — '+escapeHtml(r.name)+
      (r.time?' ('+(r.time/1000).toFixed(1)+'s)':r.eliminated?' (eliminado)':'')+'</li>').join('');
    game.phase='finished';showScreen('screen-result');$('hud').classList.add('hidden');return;
  }
  if(m.type==='room'){
    net.room=m; game.map=m.map; game.mode=m.mode;
    if(m.phase==='lobby'||m.phase==='finished'){
      if(game.phase!=='finished'||m.phase==='lobby'){showScreen('screen-lobby');$('hud').classList.add('hidden');game.phase='lobby';}
      $('lobby-code').textContent=m.code;
      $('lobby-map').textContent=MAPS[m.map].name+' • '+MODES[m.mode];
      $('lobby-players').innerHTML=m.players.map(p=>'<li>'+(p.id===m.hostId?'👑 ':'')+escapeHtml(p.name)+
        (p.id===net.myId?' (você)':'')+(p.connected?'':' — desconectado…')+'</li>').join('');
      const isHost=m.hostId===net.myId;
      $('btn-start').classList.toggle('hidden',!isHost);
      $('lobby-wait').classList.toggle('hidden',isHost);
    }
    if(m.phase==='countdown'&&game.phase!=='countdown'&&game.phase!=='playing'){
      game.solo=false;game.seed=m.seed;buildMap(m.map,m.seed);clearActors();
      m.players.forEach((p,i)=>{
        const a=makeActor(p.name,p.color,p.acc);a.remote=p.id!==net.myId;a.netId=p.id;
        const s=spawnGrid(i);a.pos.set(s.x,s.y,s.z);a.checkpoint={...s};a.lives=3;
        actors.push(a);if(p.id===net.myId)player=a;else remotes.set(p.id,a);
      });
      const offset=m.serverNow-Date.now();
      beginCountdown(m.startAt-offset);
    }
    syncRemotes(m.players);
    return;
  }
  if(m.type==='snapshot'){syncRemotes(m.players);return;}
}
function syncRemotes(players){
  if(!players||game.phase==='countdown')return;
  for(const p of players){
    const a=remotes.get(p.id); if(!a)continue;
    a.target={x:p.pos.x,y:p.pos.y,z:p.pos.z,rot:p.rot,anim:p.anim};
    a.progress=p.progress||0;a.finished=p.finished;a.eliminated=p.eliminated;
    if(p.place)a.place=p.place;
  }
}
// ---------- UI ----------
function showScreen(id){
  for(const s of document.querySelectorAll('.screen'))s.classList.toggle('hidden',s.id!==id);
  if(id==='screen-menu')updateMenuRecord();
}
function updateMenuRecord(){
  const key=cfg.map+'_'+cfg.mode,r=cfg.records[key];
  $('menu-record').textContent=MAPS[cfg.map].name+' • '+MODES[cfg.mode]+(r?' • 🏅 seu recorde: '+r+'s':'');
  $('multi-map-name').textContent=MAPS[cfg.map].name+' • '+MODES[cfg.mode];
}
function refreshPickers(){
  $('color-grid').innerHTML=COLORS.map(c=>'<button class="swatch'+(cfg.color===c?' sel':'')+'" data-color="'+c+'" style="background:'+c+'" aria-label="cor"></button>').join('');
  $('acc-grid').innerHTML=ACCS.map(([id,n])=>'<button data-acc="'+id+'" class="'+(cfg.acc===id?'sel':'')+'">'+n+'</button>').join('');
  $('map-list').innerHTML=Object.entries(MAPS).map(([id,m])=>'<button class="map-btn'+(cfg.map===id?' sel':'')+'" data-map="'+id+'">'+m.name+'<small>'+m.desc+'</small></button>').join('');
  $('mode-list').innerHTML=Object.entries(MODES).map(([id,n])=>'<button data-mode="'+id+'" class="'+(cfg.mode===id?'sel':'')+'">'+n+'</button>').join('');
  document.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{cfg.color=b.dataset.color;persist();refreshPickers();previewChar();sfx.click();});
  document.querySelectorAll('[data-acc]').forEach(b=>b.onclick=()=>{cfg.acc=b.dataset.acc;persist();refreshPickers();previewChar();sfx.click();});
  document.querySelectorAll('[data-map]').forEach(b=>b.onclick=()=>{cfg.map=b.dataset.map;persist();refreshPickers();updateMenuRecord();menuScene();sfx.click();});
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{cfg.mode=b.dataset.mode;persist();refreshPickers();updateMenuRecord();sfx.click();});
}
let preview=null;
function menuScene(){
  game.phase='menu';buildMap(cfg.map,7);clearActors();
  preview=makeActor(cfg.name||'Você',cfg.color,cfg.acc);
  preview.pos.set(0,world.platforms[0].y,2);player=preview;actors=[preview];
}
function previewChar(){if(preview){const pos=preview.pos.clone();scene.remove(preview.ch.group);
  preview=makeActor(cfg.name||'Você',cfg.color,cfg.acc);preview.pos.copy(pos);player=preview;actors=[preview];}}
function bindUI(){
  $('input-name').value=cfg.name;
  $('input-name').addEventListener('input',e=>{cfg.name=e.target.value.trim();persist();});
  document.body.addEventListener('pointerdown',()=>audioInit(),{once:true});
  $('btn-play').onclick=()=>{audioInit();sfx.menu();startSolo();};
  $('btn-multi').onclick=()=>{audioInit();sfx.click();updateMenuRecord();showScreen('screen-multi');};
  $('btn-chars').onclick=()=>{sfx.click();showScreen('screen-chars');};
  $('btn-maps').onclick=()=>{sfx.click();showScreen('screen-maps');};
  $('btn-config').onclick=()=>{sfx.click();showScreen('screen-config');};
  document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{sfx.click();showScreen('screen-menu');});
  $('btn-create').onclick=()=>{audioInit();netConnect(()=>netSend(Object.assign({type:'create',map:cfg.map,mode:cfg.mode},profile())));};
  $('btn-join').onclick=()=>{audioInit();const code=$('input-code').value.trim().toUpperCase();
    if(code.length!==6)return toast('Digite o código de 6 letras da sala.');
    netConnect(()=>netSend(Object.assign({type:'join',code},profile())));};
  $('btn-start').onclick=()=>{sfx.click();netSend({type:'start'});};
  $('btn-leave').onclick=()=>{netSend({type:'leave'});net.room=null;net.code=null;sessionStorage.removeItem('egp-session');menuScene();showScreen('screen-menu');};
  $('btn-again').onclick=()=>{sfx.click();
    if(!game.solo&&net.room){showScreen('screen-lobby');game.phase='lobby';}
    else startSolo();};
  $('btn-result-menu').onclick=()=>{sfx.click();if(net.room){netSend({type:'leave'});net.room=null;net.code=null;}
    menuScene();showScreen('screen-menu');};
  $('btn-pause').onclick=()=>{if(game.phase==='playing'||game.phase==='countdown'){
    if(game.solo){game.phase='paused';toast('⏸ Pausado — toque em ▶ no menu p/ voltar (Jogar reinicia).');showScreen('screen-menu');$('hud').classList.add('hidden');}
    else toast('No multiplayer não dá pra pausar 😅');}};
  // config
  $('cfg-volume').value=cfg.volume;$('cfg-mute').checked=cfg.mute;$('cfg-quality').value=cfg.quality;
  $('cfg-sens').value=cfg.sens;$('cfg-fps').checked=cfg.showFps;
  $('cfg-volume').oninput=e=>{cfg.volume=+e.target.value;persist();audioInit();applyVolume();sfx.click();};
  $('cfg-mute').onchange=e=>{cfg.mute=e.target.checked;persist();applyVolume();};
  $('cfg-quality').onchange=e=>{cfg.quality=e.target.value;persist();makeAdaptive();toast('Qualidade: '+e.target.value+' (antialias vale ao recarregar)');};
  $('cfg-sens').oninput=e=>{cfg.sens=+e.target.value;persist();};
  $('cfg-fps').onchange=e=>{cfg.showFps=e.target.checked;persist();};
}
// ---------- loop ----------
let last=performance.now(),fpsCount=0,fpsTime=0,fps=0,physAcc=0,lastCount=99;
function loop(now){
  requestAnimationFrame(loop);
  let dt=Math.min(0.05,(now-last)/1000); last=now;
  fpsCount++;fpsTime+=dt;if(fpsTime>=0.5){fps=Math.round(fpsCount/fpsTime);fpsCount=0;fpsTime=0;
    $('hud-fps').textContent='FPS '+fps;$('hud-fps').style.display=cfg.showFps?'':'none';}
  const time=now/1000;
  if(game.phase==='countdown'){
    const remain=(game.startTime-Date.now())/1000;
    const n=Math.ceil(remain);
    if(n!==lastCount&&n>0){lastCount=n;sfx.count();}
    $('countdown').textContent=remain>0?String(Math.max(1,n)):'JÁ!';
    if(remain<=0){game.phase='playing';game.elapsed=0;sfx.go();
      setTimeout(()=>$('countdown').classList.add('hidden'),600);}
    updateWorld(time);
  }
  if(game.phase==='playing'){
    game.elapsed+=dt;
    if(world.mapId==='extrema'&&game.mode==='sobrevivencia')
      world.shrink=clamp(1-Math.max(0,game.elapsed-20)/70,0.05,1);
    updateWorld(time);
    physAcc+=dt;let steps=0;
    while(physAcc>=1/60&&steps<3){
      const h=1/60;
      if(player&&!player.remote)physicsStep(player,h,playerInput(),time);
      for(const a of actors)if(a.isBot)physicsStep(a,h,botInput(a,h),time);
      physAcc-=h;steps++;
    }
    if(steps===3)physAcc=0;
    for(const a of actors)if(a.standing){a.pos.x+=a.standing.dx;a.pos.y+=a.standing.dy;a.pos.z+=a.standing.dz;}
    for(const a of actors)checkFinish(a);
    // remotos: interpolação
    for(const a of remotes.values())if(a.target){
      a.pos.x=lerp(a.pos.x,a.target.x,Math.min(1,dt*12));
      a.pos.y=lerp(a.pos.y,a.target.y,Math.min(1,dt*12));
      a.pos.z=lerp(a.pos.z,a.target.z,Math.min(1,dt*12));
      a.rot=a.target.rot;a.anim=a.target.anim;
    }
    // enviar estado 15 Hz
    if(net.room&&player&&now-net.lastSent>67){net.lastSent=now;
      netSend({type:'state',pos:{x:+player.pos.x.toFixed(2),y:+player.pos.y.toFixed(2),z:+player.pos.z.toFixed(2)},
        rot:+player.rot.toFixed(2),anim:player.anim,progress:+player.progress.toFixed(3)});}
    // HUD classificação
    const r=ranking();
    $('hud-pos').textContent=player?((r.indexOf(player)+1)+'º / '+actors.length+' • '+game.elapsed.toFixed(1)+'s'):'—';
    $('hud-ranking').innerHTML=r.slice(0,6).map((a,i)=>(i+1)+'º '+escapeHtml(a.name)+(a===player?' ⭐':'')).join('<br>');
    if(game.mode==='sobrevivencia'&&game.elapsed>90)endGame();
  }
  // sincroniza meshes
  for(const a of actors){
    a.ch.group.position.copy(a.pos);
    a.ch.group.rotation.y=a.rot;
    animateCharacter(a.ch,a.anim,0,dt,time);
  }
  decor.position.x=Math.sin(time*0.02)*4;
  pool.update(dt); fx.sync();
  if(adaptive)adaptive.step(dt*1000,now);
  // câmera
  if(player&&(game.phase!=='menu')){
    const dist=9.5,cx=player.pos.x-Math.sin(camYaw)*Math.cos(camPitch)*dist,
      cy=player.pos.y+1.6+Math.sin(camPitch)*dist,
      cz=player.pos.z-Math.cos(camYaw)*Math.cos(camPitch)*dist;
    camera.position.lerp(new THREE.Vector3(cx,Math.max(cy,player.pos.y+1.2),cz),Math.min(1,dt*7));
    camera.lookAt(player.pos.x,player.pos.y+1.4,player.pos.z);
  }else if(preview){
    const a=time*0.35;
    camera.position.set(Math.sin(a)*7,3.2,2+Math.cos(a)*7);
    camera.lookAt(0,1.2,2);
    preview.rot=a+Math.PI;preview.anim='idle';
  }
  renderer.render(scene,camera);
}
// ---------- início ----------
bindUI();bindJoystick();refreshPickers();updateMenuRecord();menuScene();showScreen('screen-menu');
requestAnimationFrame(loop);
