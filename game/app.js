import {World,box,circle,DT} from './physics.js';
import {Yard} from './scenes.js';
const canvas=document.querySelector('#yard'),ctx=canvas.getContext('2d',{alpha:false}),world=new World(),yard=new Yard(world);
const tools=[['Ball','◉'],['Superball','✦'],['Crate','▧'],['Plank','▰'],['Wedge','◢'],['Wrecker','⛓'],['Car','▰'],['TNT','▣'],['Bomb','●'],['Balloon','○'],['Grab','✥'],['Erase','⌫']];
let active='Ball',size=1,paused=false,flip=false,last=performance.now(),acc=0,fps=60,energy=0,drag=null,grabbed=null,aim=null,sound=false,audio=null,mutedUntil=0,simTime=0,timeScale=1;
const keys=new Map(tools.slice(0,10).map(([n],i)=>[String((i+1)%10),n]));keys.set('q','Grab');keys.set('e','Erase');
const palette={ground:'#434d4b',wood:'#9b7752',crate:'#b88048',concrete:'#737d79',orange:'#e78239',steel:'#667984',wrecker:'#464f51',ramp:'#957e5e',car:'#d3743f',tnt:'#d85838',bomb:'#433d43',balloon:'#c580a2',super:'#62baa9',debris:'#c58454'};
const sceneName=document.querySelector('#scene-name'),objective=document.querySelector('#objective'),status=document.querySelector('#task-status'),sceneNumber=document.querySelector('#scene-number');
const presetButtons=[...document.querySelectorAll('[data-scene]')];
const cam={scale:1,ox:0,oy:0,dpr:1};
function resize(){const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);cam.dpr=dpr;cam.scale=Math.min(rect.width/1280,rect.height/480);cam.ox=(rect.width-1280*cam.scale)/2;cam.oy=(rect.height-480*cam.scale)/2;}
new ResizeObserver(resize).observe(canvas);resize();
function pointer(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left-cam.ox)/cam.scale,y:(e.clientY-r.top-cam.oy)/cam.scale};}
function setTool(name){active=name;document.querySelectorAll('#tools button').forEach(b=>b.classList.toggle('active',b.dataset.tool===name));}
document.querySelector('#tools').innerHTML=tools.map(([name,icon],i)=>`<button data-tool="${name}" title="${name} (${keys.get(String((i+1)%10))||''})"><span class="icon">${icon}</span>${name}<kbd>${i<10?(i+1)%10:'Q/E'}</kbd></button>`).join('');
document.querySelectorAll('#tools button').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
function loadScene(name,seed=1){yard.load(name,seed);sceneName.textContent=name;objective.textContent=yard.goal;sceneNumber.textContent=String(presetButtons.findIndex(b=>b.dataset.scene===name)+1).padStart(2,'0');presetButtons.forEach(b=>b.classList.toggle('selected',b.dataset.scene===name));paused=false;document.querySelector('#pause').textContent='Ⅱ Pause';document.querySelector('#state').textContent='SIMULATION LIVE';}
presetButtons.forEach(b=>b.addEventListener('click',()=>loadScene(b.dataset.scene,seedFromUrl())));
function seedFromUrl(){const n=Number(new URLSearchParams(location.search).get('seed'))||1;return n>>>0;}
function setShot(){const kind=new URLSearchParams(location.search).get('shot');if(!kind)return;timeScale=kind==='play'?.35:1;yard.shot(kind,seedFromUrl());sceneName.textContent=kind==='start'?'Skyscraper':kind==='play'?'Ramp Jump':kind==='end'?'Skyscraper':'Demolition Row';objective.textContent=yard.goal;presetButtons.forEach(b=>b.classList.toggle('selected',b.dataset.scene===yard.name));sceneNumber.textContent=kind==='chaos'?'04':kind==='play'?'02':'01';}
loadScene('Skyscraper',seedFromUrl());setShot();
function worldPoint(e){return pointer(e);}
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=worldPoint(e);canvas.setPointerCapture(e.pointerId);drag={start:p,last:p,tool:active,time:performance.now()};
 if(active==='Erase'){const b=world.pick(p.x,p.y,true);if(b){world.remove(b);yard.dust(b.x,b.y,10,40);}return;}
 if(active==='Grab'){const b=world.pick(p.x,p.y);if(b){if(b.material==='tnt'){b.fuse=.02;return;}grabbed=b;world.joints.push({b,x:p.x,y:p.y,spring:true});b.wake();}return;}
 if(active==='Wrecker'){let b=world.bodies.find(x=>x.material==='wrecker'&&Math.hypot(x.x-p.x,x.y-p.y)<100);if(!b){const anchorX=Math.max(75,p.x-130),anchorY=142;b=yard.spawn('Wrecker',anchorX,anchorY,size);const j=world.joints.at(-1);j.x=anchorX;j.y=anchorY;j.length=130; }const joint=world.joints.find(j=>j.b===b);grabbed=b;aim={x:p.x,y:p.y,anchor:joint};b.x=p.x;b.y=p.y;b.vx=b.vy=b.w=0;return;}
 if(active!=='Ball'&&active!=='Superball'&&active!=='Crate'&&active!=='Plank'&&active!=='Wedge'&&active!=='Car'&&active!=='TNT'&&active!=='Bomb'&&active!=='Balloon')return;
 if(p.y<115||p.y>480)return;const b=yard.spawn(active,p.x,p.y,size);if(b){b.vx=0;b.vy=0;}
});
canvas.addEventListener('pointermove',e=>{const p=worldPoint(e);if(drag)drag.last=p;if(grabbed){const j=world.joints.find(j=>j.b===grabbed);if(j?.spring){j.x=p.x;j.y=p.y;}else if(aim){aim.x=p.x;aim.y=p.y;grabbed.x=p.x;grabbed.y=p.y;grabbed.vx=grabbed.vy=grabbed.w=0;}}});
canvas.addEventListener('pointerup',e=>{if(!drag)return;const p=worldPoint(e);if(grabbed){const j=world.joints.find(j=>j.b===grabbed);if(j?.spring){world.joints=world.joints.filter(x=>x!==j);grabbed.vx=(p.x-drag.start.x)*5;grabbed.vy=(p.y-drag.start.y)*5;grabbed.wake();}else if(aim){const joint=aim.anchor;if(joint){const dx=p.x-joint.x,dy=p.y-joint.y,d=Math.hypot(dx,dy)||1;joint.length=Math.max(70,d);grabbed.x=joint.x+dx/d*joint.length;grabbed.y=joint.y+dy/d*joint.length;grabbed.vx=dx/d*390;grabbed.vy=dy/d*390;grabbed.w=0;grabbed.wake();}yard.dust(grabbed.x,grabbed.y,15,90);}grabbed=null;aim=null;}drag=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();size=Math.max(.4,Math.min(2.5,size+(e.deltaY<0?.1:-.1)));document.querySelector('#size').textContent=size.toFixed(1)+'×';},{passive:false});
function togglePause(){paused=!paused;document.querySelector('#pause').textContent=paused?'▶ Resume':'Ⅱ Pause';document.querySelector('#state').textContent=paused?'SIMULATION PAUSED':'SIMULATION LIVE';}
document.querySelector('#pause').onclick=togglePause;document.querySelector('#clear').onclick=()=>{yard.base(seedFromUrl());sceneName.textContent='Empty Yard';objective.textContent='A blank canvas and a suspicious amount of TNT.';};document.querySelector('#flip').onclick=()=>{world.gravity=-world.gravity;flip=!flip;yard.shake=5;};document.querySelector('#shake').onclick=()=>{for(const b of world.bodies)if(b.im){b.wake();b.vx+=(Math.random()-.5)*500;b.vy-=100+Math.random()*240;b.w+=(Math.random()-.5)*8;}yard.shake=12;};
document.querySelector('#gravity').oninput=e=>{const v=Number(e.target.value);world.gravity=(flip?-1:1)*650*v;document.querySelector('#gravity-value').textContent=v.toFixed(1)+'×';};
document.querySelector('#help').onclick=()=>document.querySelector('#help-modal').hidden=false;document.querySelector('#close-help').onclick=()=>document.querySelector('#help-modal').hidden=true;document.querySelector('#begin').onclick=()=>document.querySelector('#help-modal').hidden=true;document.querySelector('#sound').onclick=()=>{sound=!sound;document.querySelector('#sound').textContent=sound?'♫ Sound on':'♫ Sound off';if(sound)audio=new AudioContext();};
window.addEventListener('keydown',e=>{if(e.repeat)return;if(keys.has(e.key.toLowerCase()))setTool(keys.get(e.key.toLowerCase()));else if(e.code==='Space'){e.preventDefault();togglePause();}else if(e.key.toLowerCase()==='c')document.querySelector('#clear').click();else if(e.key.toLowerCase()==='g')document.querySelector('#flip').click();else if(e.key==='Escape'){const m=document.querySelector('#help-modal');m.hidden=!m.hidden;}});
yard.onBoom=power=>tone(55,.48,'sawtooth',power);world.onImpact=(a,b,p,speed)=>{if(speed>220&&sound&&performance.now()>mutedUntil)tone(95+Math.random()*35,.075,'triangle',Math.min(1,speed/500));yard.dust(p.x,p.y,speed>350?8:3,speed*.09,'dust');};
function tone(freq,duration,type='sine',gain=.5){if(!sound||!audio)return;const o=audio.createOscillator(),g=audio.createGain(),now=audio.currentTime;o.type=type;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(Math.max(25,freq*.4),now+duration);g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(.08*gain,now+.012);g.gain.exponentialRampToValueAtTime(.001,now+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(now+duration+.02);}
function drawSky(){const g=ctx.createLinearGradient(0,0,0,480);g.addColorStop(0,'#222c3a');g.addColorStop(.49,'#586069');g.addColorStop(.77,'#c07b57');g.addColorStop(1,'#27343a');ctx.fillStyle=g;ctx.fillRect(0,0,1280,480);
 const glow=ctx.createRadialGradient(750,220,10,750,220,380);glow.addColorStop(0,'#e99a6248');glow.addColorStop(1,'#e99a6000');ctx.fillStyle=glow;ctx.fillRect(380,0,700,450);
 for(let i=0;i<70;i++){const x=(i*173+59)%1280,y=(i*79+31)%190;ctx.fillStyle=`rgba(255,224,179,${.14+(i%5)*.04})`;ctx.fillRect(x,y,i%9===0?2:1,1);}
 ctx.fillStyle='#f4c88a';ctx.beginPath();ctx.arc(1020,113,28,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f0be87';ctx.globalAlpha=.13;ctx.beginPath();ctx.arc(1020,113,43,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
 ctx.fillStyle='#344149';for(let i=0;i<14;i++){const x=i*104-15,w=45+(i*37%50),h=54+(i*71%110);ctx.fillRect(x,343-h,w,h);ctx.fillStyle='#e4a25e35';for(let y=350-h;y<340;y+=13)for(let xx=x+8;xx<x+w-4;xx+=12)ctx.fillRect(xx,y,4,5);ctx.fillStyle='#344149';}
 ctx.fillStyle='#49514d';ctx.fillRect(0,403,1280,77);ctx.fillStyle='#c89a65';ctx.fillRect(0,402,1280,2);
 // Crane silhouette and cables frame the yard.
 ctx.strokeStyle='#344047';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(145,402);ctx.lineTo(165,137);ctx.lineTo(460,137);ctx.lineTo(486,402);ctx.moveTo(150,255);ctx.lineTo(470,255);ctx.moveTo(161,194);ctx.lineTo(472,194);ctx.stroke();ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(157,160);ctx.lineTo(457,396);ctx.moveTo(464,165);ctx.lineTo(161,398);ctx.stroke();ctx.fillStyle='#dd9457';ctx.fillRect(144,125,23,13);ctx.fillRect(455,125,28,13);
 ctx.strokeStyle='#d0a26e55';ctx.lineWidth=1;for(let x=20;x<1280;x+=64){ctx.beginPath();ctx.moveTo(x,422);ctx.lineTo(x+30,422);ctx.stroke();}
}
function drawBody(b){const color=palette[b.material]||'#ad8762',alpha=b.asleep?.91:1;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.a);ctx.globalAlpha=alpha;ctx.shadowColor='#121b20';ctx.shadowBlur=b.static?0:5;ctx.shadowOffsetY=b.static?0:3;
 if(b.r){ctx.fillStyle=color;ctx.strokeStyle=b.material==='balloon'?'#f2b5d1':'#e4d1ad';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(0,0,b.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.shadowBlur=0;
   if(['steel','wrecker','super'].includes(b.material)){ctx.strokeStyle='#fff4';ctx.lineWidth=2;ctx.beginPath();ctx.arc(-b.r*.17,-b.r*.16,b.r*.62,-2.4,-.7);ctx.stroke();ctx.strokeStyle='#1d2930a0';ctx.beginPath();ctx.arc(0,0,b.r*.45,.4,2.8);ctx.stroke();}
   if(b.material==='balloon'){ctx.strokeStyle='#dca9b2';ctx.beginPath();ctx.moveTo(0,b.r);ctx.lineTo(0,b.r+15);ctx.stroke();}
 }else{const verts=b.vertices;ctx.beginPath();ctx.moveTo(verts[0].x,verts[0].y);for(let i=1;i<verts.length;i++)ctx.lineTo(verts[i].x,verts[i].y);ctx.closePath();ctx.fillStyle=color;ctx.strokeStyle='#d5c4a1';ctx.lineWidth=b.material==='ground'?0:1.2;ctx.fill();ctx.stroke();ctx.shadowBlur=0;
  const bb=b.bounds();if(b.material==='crate'){ctx.strokeStyle='#573f31';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-b.r||-14,-14);ctx.lineTo(14,14);ctx.moveTo(14,-14);ctx.lineTo(-14,14);ctx.stroke();ctx.strokeStyle='#dcb27b';ctx.strokeRect(-14,-14,28,28);}
  if(['wood','concrete','orange','steel','tnt','ramp'].includes(b.material)){ctx.strokeStyle=b.material==='concrete'?'#d1d4ca55':'#f3d3a355';ctx.lineWidth=1;for(let x=-45;x<50;x+=24){ctx.beginPath();ctx.moveTo(x,-7);ctx.lineTo(x,7);ctx.stroke();}}
  if(b.material==='car'){ctx.fillStyle='#303b3e';ctx.fillRect(-20,-14,37,9);ctx.fillStyle='#e7b878';ctx.fillRect(22,-5,7,4);ctx.fillStyle='#283239';ctx.beginPath();ctx.arc(-22,12,8,0,7);ctx.arc(23,12,8,0,7);ctx.fill();ctx.fillStyle='#b8b9a3';ctx.beginPath();ctx.arc(-22,12,3,0,7);ctx.arc(23,12,3,0,7);ctx.fill();}
  if(b.material==='tnt'||b.material==='bomb'){ctx.fillStyle='#f2d3a7';ctx.font='bold 9px monospace';ctx.textAlign='center';ctx.fillText('TNT',0,4);}
  if(b.material==='ground'){ctx.fillStyle='#343f3d';for(let x=-780;x<800;x+=37){ctx.fillRect(x,-22,17,3);}}
 }
 ctx.restore();
}
function draw(){const w=canvas.width/cam.dpr,h=canvas.height/cam.dpr;ctx.setTransform(cam.dpr,0,0,cam.dpr,0,0);ctx.fillStyle='#171e27';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(cam.ox,cam.oy);ctx.scale(cam.scale,cam.scale);
 if(yard.shake>.2)ctx.translate((Math.random()-.5)*yard.shake,(Math.random()-.5)*yard.shake);drawSky();
 // chain lines from crane/cable anchor to pendulum balls
 ctx.strokeStyle='#c8baa1';ctx.lineWidth=2;for(const j of world.joints)if(!j.spring){ctx.beginPath();ctx.moveTo(j.x,j.y);const n=Math.max(3,Math.ceil(Math.hypot(j.b.x-j.x,j.b.y-j.y)/12));for(let i=1;i<=n;i++){const f=i/n;ctx.lineTo(j.x+(j.b.x-j.x)*f+(i<n&&i%2?1.4:-1.4),j.y+(j.b.y-j.y)*f);}ctx.stroke();ctx.fillStyle='#e3a05c';ctx.beginPath();ctx.arc(j.x,j.y,4,0,7);ctx.fill();}
 // flight trails
 for(const b of world.bodies)for(let i=b.trail.length-1;i>=0;i--){const p=b.trail[i],f=1-i/b.trail.length;ctx.globalAlpha=f*.18;ctx.fillStyle=palette[b.material]||'#fff';ctx.beginPath();ctx.arc(p.x,p.y,Math.max(2,(b.r||12)*f*.45),0,7);ctx.fill();}ctx.globalAlpha=1;
 for(const blast of yard.blasts){const f=blast.life/.65,r=blast.radius*(1-f);const g=ctx.createRadialGradient(blast.x,blast.y,2,blast.x,blast.y,r);g.addColorStop(0,`rgba(255,230,157,${f*.92})`);g.addColorStop(.25,`rgba(255,133,50,${f*.76})`);g.addColorStop(.7,`rgba(198,59,35,${f*.32})`);g.addColorStop(1,'rgba(198,59,35,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(blast.x,blast.y,r,0,7);ctx.fill();}
 for(const b of world.bodies)drawBody(b);
 for(const p of yard.particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color==='fire'?(p.life>.35?'#ffc56d':'#e85b38'):'#c4aa85';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill();}ctx.globalAlpha=1;
 if(aim){ctx.strokeStyle='#ffd08a';ctx.setLineDash([5,5]);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(aim.anchor?.x??aim.x,aim.anchor?.y??aim.y);ctx.lineTo(aim.x,aim.y);ctx.stroke();ctx.setLineDash([]);}
 if(drag&&active!=='Grab'&&active!=='Wrecker'){const p=drag.last;ctx.globalAlpha=.4;ctx.fillStyle=palette[active==='Plank'?'wood':active.toLowerCase()]||'#f2ba80';ctx.strokeStyle='#ffe1ad';ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc(p.x,p.y,(active==='Ball'||active==='Superball'?17:14)*size,0,7);ctx.fill();ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;}
 ctx.restore();}
function updateStats(dt){const fpsNow=1/Math.max(.001,dt);fps=fps*.9+fpsNow*.1;energy=0;for(const b of world.bodies)if(b.im)energy+=.5*(1/b.im)*(b.vx*b.vx+b.vy*b.vy);const percent=Math.min(100,Math.round(Math.log1p(energy/130000)*19));document.querySelector('#stats').textContent=`${world.bodies.length} BODIES · ${Math.round(fps)} FPS`;document.querySelector('#chaos-fill').style.width=percent+'%';document.querySelector('#chaos-value').textContent=percent+'%';status.textContent=yard.demolished?`${yard.demolished} PARTS DEMOLISHED · KEEP GOING`:'BUILD IT. BREAK IT. TRY AGAIN.';}
function frame(now){const dt=Math.min(.05,(now-last)/1000||0);last=now;simTime+=dt;if(!paused){acc+=dt*timeScale;while(acc>=1/60){for(let i=0;i<4;i++){world.step(DT);yard.update(DT);}acc-=1/60;}}else acc=0;updateStats(dt||1/60);draw();requestAnimationFrame(frame);}requestAnimationFrame(frame);
setTool(active);
