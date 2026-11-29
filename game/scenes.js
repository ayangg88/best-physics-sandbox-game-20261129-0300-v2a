import {box,circle,wedge,mulberry32} from './physics.js';
export class Yard {
  constructor(world){this.world=world;this.rng=mulberry32(1);this.particles=[];this.blasts=[];this.shake=0;this.demolished=0;this.name='Skyscraper';this.goal='Bring the orange penthouse to ground level';this.onBoom=()=>{};}
  add(b){return this.world.add(b);}
  crate(x,y,size=28,o={}){return this.add(box(x,y,size,size,{material:'crate',...o}));}
  plank(x,y,w=100,h=10,o={}){return this.add(box(x,y,w,h,{material:'wood',...o}));}
  ball(x,y,r=16,o={}){return this.add(circle(x,y,r,{material:'steel',mass:r*r/100,...o}));}
  tnt(x,y,o={}){return this.add(box(x,y,25,30,{material:'tnt',...o}));}
  tower(x,levels=5,width=140){
    for(let row=0;row<levels;row++){const y=415-row*45;this.plank(x-width/2+13,y-16,14,34,{material:'concrete'});this.plank(x+width/2-13,y-16,14,34,{material:'concrete'});this.plank(x,y-38,width+14,10,{material:row===levels-1?'orange':'wood'});if(row%2===0){this.crate(x-20,y-14,25);this.crate(x+18,y-14,25);}}
    this.plank(x,415-levels*45-5,width*.6,18,{material:'orange',target:true});
  }
  crane(x=255){const b=this.ball(x+205,265,30,{material:'wrecker',mass:28});this.world.joints.push({b,x:x+100,y:132,length:174});this.craneX=x;return b;}
  car(x,y,vx=150){const b=this.add(box(x,y,78,27,{material:'car',mass:6,vx,drive:true}));return b;}
  base(seed=1){this.world.clear();this.rng=mulberry32(seed);this.particles=[];this.blasts=[];this.demolished=0;this.craneX=null;this.world.gravity=650;this.add(box(640,449,1600,58,{static:true,material:'ground'}));this.add(box(-25,250,40,500,{static:true}));this.add(box(1305,250,40,500,{static:true}));}
  load(name,seed=1){this.base(seed);this.name=name;
    if(name==='Skyscraper'){this.goal='Drop the rooftop below the yellow safety line';this.tower(835,5,156);this.tower(1080,3,105);this.crane(280);for(let i=0;i<5;i++)this.crate(610+i*31,404,28);this.tnt(835,400);}
    if(name==='Ramp Jump'){this.goal='Launch the coupe across the gap • land beyond 900 m';this.add(wedge(490,375,220,90,{static:true,material:'ramp'}));this.car(270,393,210);for(let i=0;i<13;i++)this.plank(780+i*18,385,12,62,{material:i%4===0?'orange':'wood'});this.plank(1040,298,175,13,{static:true,material:'ramp'});this.crate(1085,276,30);this.crate(1120,276,30);}
    if(name==='Domino Run'){this.goal='One nudge. Thirty links. No second chances.';for(let i=0;i<30;i++)this.plank(260+i*28,386,12,65,{material:i%5===0?'orange':'wood'});this.ball(195,370,24,{vx:130,mass:8});}
    if(name==='Demolition Row'){this.goal='Clear three structures with a single chain reaction';for(let i=0;i<3;i++){this.tower(490+i*260,3+i%2,140);this.tnt(435+i*260,400);this.tnt(510+i*260,400);}for(let i=0;i<8;i++)this.tnt(350+i*108,402);this.crane(80);}
    if(name==='Cannon Alley'){this.goal='Fire a heavy ball through the stacked cargo';this.tower(1020,5,145);this.tower(790,3,120);this.plank(250,380,150,32,{static:true,a:-.35,material:'steel'});this.ball(300,340,24,{vx:510,vy:-210,mass:18});for(let i=0;i<4;i++)this.tnt(650+i*65,400);}
  }
  spawn(tool,x,y,size=1){
    if(tool==='Ball')return this.ball(x,y,17*size);
    if(tool==='Superball')return this.ball(x,y,19*size,{material:'super',restitution:.92,friction:.25});
    if(tool==='Crate')return this.crate(x,y,30*size);
    if(tool==='Plank')return this.plank(x,y,100*size,12*size);
    if(tool==='Wedge')return this.add(wedge(x,y,100*size,55*size,{material:'ramp'}));
    if(tool==='Wrecker'){this.craneX=x-100;const b=this.ball(x+80,y+110,30*size,{material:'wrecker',mass:28});this.world.joints.push({b,x,y:Math.max(132,y-50),length:180});return b;}
    if(tool==='Car')return this.car(x,y);
    if(tool==='TNT')return this.tnt(x,y);
    if(tool==='Bomb')return this.ball(x,y,19*size,{material:'bomb',fuse:1.5});
    if(tool==='Balloon')return this.ball(x,y,22*size,{material:'balloon',mass:.3,restitution:.4});
  }
  dust(x,y,n=10,speed=90,color='dust'){for(let i=0;i<n;i++){const a=this.rng()*Math.PI*2,v=(.3+this.rng())*speed;this.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-30,life:.5+this.rng()*.8,max:1.3,r:2+this.rng()*8,color});}if(this.particles.length>950)this.particles.splice(0,this.particles.length-950);}
  explode(b,power=1){if(!this.world.bodies.includes(b))return;this.world.remove(b);this.demolished++;const radius=190*power;this.blasts.push({x:b.x,y:b.y,life:.65,radius});this.shake=14*power;this.onBoom(power);this.dust(b.x,b.y,95,230*power,'fire');
    for(const other of this.world.bodies){if(!other.im)continue;const dx=other.x-b.x,dy=other.y-b.y,d=Math.hypot(dx,dy)||1;if(d>radius)continue;other.wake();const force=(1-d/radius)*650*power;other.vx+=dx/d*force;other.vy+=dy/d*force-140;other.w+=(this.rng()-.5)*15;if(other.material==='tnt')other.fuse=Math.min(other.fuse??Infinity,.07+d/1700);}
    for(let i=0;i<9;i++){const d=this.add(box(b.x,b.y,5+this.rng()*8,5+this.rng()*8,{material:'debris',vx:(this.rng()-.5)*600,vy:-100-this.rng()*370,w:this.rng()*15,ttl:4}));d.restitution=.3;}
  }
  update(dt){
    for(const b of [...this.world.bodies]){if(b.drive&&b.im&&!b.asleep){const contact=this.world.contacts.some(c=>c.a===b||c.b===b);if(contact&&Math.abs(b.a)<.6)b.vx=Math.min(300,b.vx+100*dt);}
      if(b.fuse!==undefined){b.fuse-=dt;if(b.fuse<=0)this.explode(b,b.material==='bomb'?1.3:1);}
      if(b.ttl!==undefined){b.ttl-=dt;if(b.ttl<=0)this.world.remove(b);}
      if(b.im&&Math.hypot(b.vx,b.vy)>100){b.trail.unshift({x:b.x,y:b.y});if(b.trail.length>12)b.trail.pop();}else b.trail.pop();
      if(b.y< -900||b.y>1300)this.world.remove(b);
    }
    for(const p of this.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.985;p.vy+=120*dt;p.r+=8*dt;}this.particles=this.particles.filter(p=>p.life>0);
    for(const b of this.blasts)b.life-=dt;this.blasts=this.blasts.filter(b=>b.life>0);this.shake*=.9;
  }
  shot(kind,seed=1){
    this.load(kind==='play'?'Ramp Jump':kind==='chaos'?'Demolition Row':'Skyscraper',seed);
    // These are live seeded scenarios; impulses are applied to the same editable bodies.
    if(kind==='start'){const ball=this.world.joints[0].b;ball.x=535;ball.y=200;ball.vx=130;ball.vy=70;this.dust(530,260,8,45);}
    if(kind==='play'){const car=this.world.bodies.find(b=>b.material==='car');car.x=510;car.y=245;car.vx=230;car.vy=-175;car.a=-.24;car.w=.48;const dominoes=this.world.bodies.filter(b=>b.material==='wood'&&!b.static&&b.x>770);for(const b of dominoes){b.a=0;b.vx=b.vy=b.w=0;}for(let i=0;i<Math.min(6,dominoes.length);i++){dominoes[i].a=[-.92,-.62,-.33,.18,.43,.12][i];dominoes[i].vx=[-62,-34,-8,18,38,7][i];dominoes[i].w=[1.15,.78,.38,-.24,-.56,-.2][i];}this.dust(475,373,28,100);}
    if(kind==='end'){for(const b of this.world.bodies){if(b.im&&b.x>730&&b.x<930){b.wake();b.vx=(b.x-790)*2.3;b.vy=-130-this.rng()*100;b.w=(this.rng()-.5)*7;}}this.dust(835,350,85,170);}
    if(kind==='chaos'){const b=this.world.bodies.find(b=>b.material==='tnt'&&b.x>650);this.explode(b,1.35);for(const q of this.world.bodies.filter(b=>b.im&&b.x>700)){q.vy-=170;q.vx+=(this.rng()-.5)*180;q.w=(this.rng()-.5)*6;}this.plank(958,383,112,14,{static:true,material:'steel'});this.crate(930,359,28);this.crate(962,359,28,{a:.08});this.crate(994,359,28);this.plank(962,333,105,10,{static:true,material:'orange'});}
  }
}
