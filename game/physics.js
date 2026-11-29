// Wreckyard's rigid-body solver. Positions are pixels, time is seconds.
export const DT = 1 / 240;
export function mulberry32(seed) {
  return () => { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const cross = (a,b) => a.x*b.y-a.y*b.x;
const dot = (a,b) => a.x*b.x+a.y*b.y;
const sub = (a,b) => ({x:a.x-b.x,y:a.y-b.y});
let nextId = 1;
export class Body {
  constructor(x,y,options={}) {
    Object.assign(this,{id:nextId++,x,y,vx:0,vy:0,a:0,w:0,r:0,vertices:null,static:false,material:'wood',restitution:.08,friction:.65,sleep:0,asleep:false,trail:[],...options});
    const mass = this.static ? Infinity : (options.mass || (this.r ? Math.PI*this.r*this.r : Math.abs(this.vertices.reduce((s,p,i)=>s+cross(p,this.vertices[(i+1)%this.vertices.length]),0))/2) / 450);
    this.im = 1 / mass;
    const radius2 = this.r ? this.r*this.r/2 : this.vertices.reduce((s,p)=>s+dot(p,p),0)/this.vertices.length/1.5;
    this.ii = this.static ? 0 : 1/(mass*radius2);
  }
  wake() { this.asleep=false; this.sleep=0; }
  world() { const c=Math.cos(this.a),s=Math.sin(this.a); return this.vertices?.map(p=>({x:this.x+p.x*c-p.y*s,y:this.y+p.x*s+p.y*c})); }
  bounds() { if(this.r) return {l:this.x-this.r,r:this.x+this.r,t:this.y-this.r,b:this.y+this.r}; const p=this.world(); return {l:Math.min(...p.map(v=>v.x)),r:Math.max(...p.map(v=>v.x)),t:Math.min(...p.map(v=>v.y)),b:Math.max(...p.map(v=>v.y))}; }
  contains(x,y) { if(this.r) return Math.hypot(x-this.x,y-this.y)<=this.r; return inside({x,y},this.world()); }
}
export function box(x,y,w,h,o={}) { return new Body(x,y,{vertices:[{x:-w/2,y:-h/2},{x:w/2,y:-h/2},{x:w/2,y:h/2},{x:-w/2,y:h/2}],...o}); }
export function circle(x,y,r,o={}) { return new Body(x,y,{r,...o}); }
export function wedge(x,y,w,h,o={}) { return new Body(x,y,{vertices:[{x:-w/2,y:h/2},{x:w/2,y:-h/2},{x:w/2,y:h/2}],...o}); }
function inside(p,vs) { let sign=0; for(let i=0;i<vs.length;i++){const c=cross(sub(vs[(i+1)%vs.length],vs[i]),sub(p,vs[i])); if(Math.abs(c)<.001)continue; if(sign && c*sign<0)return false; sign=c;} return true; }
function intersect(a,b,c,d) { const u=sub(b,a),v=sub(d,c),z=cross(u,v); if(Math.abs(z)<1e-8)return null; const t=cross(sub(c,a),v)/z,q=cross(sub(c,a),u)/z; return t>=0&&t<=1&&q>=0&&q<=1?{x:a.x+u.x*t,y:a.y+u.y*t}:null; }
function project(b,vs,n) { if(b.r){const c=dot(b,n);return [c-b.r,c+b.r];} const ps=vs.map(v=>dot(v,n));return [Math.min(...ps),Math.max(...ps)]; }
export function collide(a,b) {
  const av=a.world(),bv=b.world(),axes=[];
  for(const vs of [av,bv]) if(vs)for(let i=0;i<vs.length;i++){const e=sub(vs[(i+1)%vs.length],vs[i]),l=Math.hypot(e.x,e.y);axes.push({x:-e.y/l,y:e.x/l});}
  if(a.r&&b.r){const d=sub(b,a),l=Math.hypot(d.x,d.y)||1;axes.push({x:d.x/l,y:d.y/l});}
  else if(a.r||b.r){const c=a.r?a:b,vs=av||bv;let closest=vs[0];for(const p of vs)if(Math.hypot(p.x-c.x,p.y-c.y)<Math.hypot(closest.x-c.x,closest.y-c.y))closest=p;const d=sub(closest,c),l=Math.hypot(d.x,d.y)||1;axes.push({x:d.x/l,y:d.y/l});}
  let depth=Infinity,n;
  for(const axis of axes){const pa=project(a,av,axis),pb=project(b,bv,axis),d=Math.min(pa[1],pb[1])-Math.max(pa[0],pb[0]);if(d<=0)return null;if(d<depth){depth=d;n=axis;}}
  if(dot(sub(b,a),n)<0)n={x:-n.x,y:-n.y};
  let points=[];
  if(a.r) points=[{x:a.x+n.x*(a.r-depth/2),y:a.y+n.y*(a.r-depth/2)}];
  else if(b.r) points=[{x:b.x-n.x*(b.r-depth/2),y:b.y-n.y*(b.r-depth/2)}];
  else {
    points.push(...av.filter(p=>inside(p,bv)),...bv.filter(p=>inside(p,av)));
    for(let i=0;i<av.length;i++)for(let j=0;j<bv.length;j++){const p=intersect(av[i],av[(i+1)%av.length],bv[j],bv[(j+1)%bv.length]);if(p)points.push(p);}
    if(!points.length)return null;
    const t={x:-n.y,y:n.x};points.sort((p,q)=>dot(p,t)-dot(q,t));
    const low=points[0],high=points[points.length-1];points= Math.hypot(low.x-high.x,low.y-high.y)>2?[low,high]:[low];
  }
  return {a,b,n,depth,points:points.map(p=>({...p,jn:0,jt:0}))};
}
function impulse(b,j,x,y) { if(!b.im)return; b.vx+=j.x*b.im;b.vy+=j.y*b.im;b.w+=(x*j.y-y*j.x)*b.ii; }
export class World {
  constructor(){this.bodies=[];this.gravity=650;this.joints=[];this.contacts=[];this.time=0;this.onImpact=()=>{};}
  add(b){this.bodies.push(b);return b;}
  remove(b){this.bodies=this.bodies.filter(x=>x!==b);this.joints=this.joints.filter(j=>j.b!==b);}
  clear(){this.bodies=[];this.joints=[];this.contacts=[];this.time=0;}
  pick(x,y,includeStatic=false){return [...this.bodies].reverse().find(b=>(includeStatic||!b.static)&&b.contains(x,y));}
  step(dt=DT){
    this.time+=dt;
    for(const b of this.bodies){if(!b.im||b.asleep)continue;b.vy+=this.gravity*(b.material==='balloon'?-.55:1)*dt;b.vx*=.9998;b.vy*=.9998;b.w*=.999;b.x+=b.vx*dt;b.y+=b.vy*dt;b.a+=b.w*dt;}
    for(const j of this.joints){const b=j.b;if(!this.bodies.includes(b))continue;const dx=b.x-j.x,dy=b.y-j.y,d=Math.hypot(dx,dy)||1;if(j.spring){b.wake();b.vx+=(-dx*45-b.vx*5)*dt;b.vy+=(-dy*45-b.vy*5)*dt;}else if(d>j.length){b.wake();const nx=dx/d,ny=dy/d,rv=b.vx*nx+b.vy*ny;b.x-=nx*(d-j.length);b.y-=ny*(d-j.length);if(rv>0){b.vx-=nx*rv;b.vy-=ny*rv;}}}
    const bounds=new Map(this.bodies.map(b=>[b,b.bounds()]));const sorted=[...this.bodies].sort((a,b)=>bounds.get(a).l-bounds.get(b).l),cs=[];
    for(let i=0;i<sorted.length;i++){const a=sorted[i],aa=bounds.get(a);for(let j=i+1;j<sorted.length;j++){const b=sorted[j],bb=bounds.get(b);if(bb.l>aa.r)break;if((!a.im&&!b.im)||(a.asleep&&b.asleep)||aa.b<bb.t||bb.b<aa.t)continue;const c=collide(a,b);if(c){if(a.asleep&&!b.asleep&&b.im&&Math.hypot(b.vx,b.vy)>12)a.wake();if(b.asleep&&!a.asleep&&a.im&&Math.hypot(a.vx,a.vy)>12)b.wake();if((a.asleep||!a.im)&&(b.asleep||!b.im))continue;cs.push(c);for(const p of c.points){const ra=sub(p,a),rb=sub(p,b);const vn=(b.vx-b.w*rb.y-a.vx+a.w*ra.y)*c.n.x+(b.vy+b.w*rb.x-a.vy-a.w*ra.x)*c.n.y;p.bounce=vn< -55?-Math.max(a.restitution,b.restitution)*vn:0;if(vn< -95)this.onImpact(a,b,p,-vn);}}}}
    for(let k=0;k<16;k++)for(const c of cs){const {a,b,n}=c,t={x:-n.y,y:n.x};for(const p of c.points){const ra=sub(p,a),rb=sub(p,b);let rv={x:b.vx-b.w*rb.y-a.vx+a.w*ra.y,y:b.vy+b.w*rb.x-a.vy-a.w*ra.x};const rnA=cross(ra,n),rnB=cross(rb,n),mass=a.im+b.im+rnA*rnA*a.ii+rnB*rnB*b.ii;const j=(p.bounce-dot(rv,n))/mass,old=p.jn;p.jn=Math.max(0,old+j);let d=p.jn-old;impulse(a,{x:-n.x*d,y:-n.y*d},ra.x,ra.y);impulse(b,{x:n.x*d,y:n.y*d},rb.x,rb.y);
      rv={x:b.vx-b.w*rb.y-a.vx+a.w*ra.y,y:b.vy+b.w*rb.x-a.vy-a.w*ra.x};const rtA=cross(ra,t),rtB=cross(rb,t),mt=a.im+b.im+rtA*rtA*a.ii+rtB*rtB*b.ii;const max=Math.sqrt(a.friction*b.friction)*p.jn,ot=p.jt;p.jt=Math.max(-max,Math.min(max,ot-dot(rv,t)/mt));d=p.jt-ot;impulse(a,{x:-t.x*d,y:-t.y*d},ra.x,ra.y);impulse(b,{x:t.x*d,y:t.y*d},rb.x,rb.y);
    }}
    for(const {a,b,n,depth} of cs){const correction=Math.max(0,depth-.08)*.45/(a.im+b.im);if(a.im&&!a.asleep){a.x-=n.x*correction*a.im;a.y-=n.y*correction*a.im;}if(b.im&&!b.asleep){b.x+=n.x*correction*b.im;b.y+=n.y*correction*b.im;}}
    for(const b of this.bodies){if(!b.im||b.asleep)continue;if(Math.hypot(b.vx,b.vy)<3&&Math.abs(b.w)<.06){b.sleep+=dt;if(b.sleep>.65){b.asleep=true;b.vx=b.vy=b.w=0;}}else b.sleep=0;}
    this.contacts=cs;
  }
}
