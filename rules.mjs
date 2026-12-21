export const WORLD = 78;
export const MAG=24, RELOAD_TIME=1.14;
const PERSON=.43;
const rings=[{at:43,r:55,x:1,z:-3},{at:79,r:39,x:-3,z:-4},{at:112,r:25,x:0,z:-5},{at:151,r:15,x:3,z:-4}];
const starts=[[1,0],[-15,5],[16,-4],[0,-24],[-28,-16],[19,24],[-8,32],[36,2],[-37,-22],[9,-44]];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function blocked(obstacles,x,z,r=0){
  return Math.abs(x)+r>WORLD||Math.abs(z)+r>WORLD||obstacles.some(o=>{
    const dx=Math.max(0,Math.abs(x-o.x)-o.w/2), dz=Math.max(0,Math.abs(z-o.z)-o.d/2);
    return dx*dx+dz*dz<=r*r;
  });
}
export function segmentBlocked(obstacles,x,z,endX,endZ){
  return obstacles.some(o=>{
    let low=0,high=1;
    for(const [p,q,c,h] of [[x,endX,o.x,o.w/2],[z,endZ,o.z,o.d/2]]){
      const d=q-p;
      if(Math.abs(d)<1e-8){if(p<c-h||p>c+h)return false;continue}
      const a=(c-h-p)/d,b=(c+h-p)/d;
      low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b));
      if(low>high)return false;
    }
    return true;
  });
}
export function createMatch(obstacles=[]){
  function safe(x,z,r){
    for(let i=0;i<240;i++){
      const a=i*2.39996,d=.55*Math.sqrt(i)*2;
      const nx=x+Math.cos(a)*d,nz=z+Math.sin(a)*d;
      if(!blocked(obstacles,nx,nz,r))return {x:nx,z:nz};
    }
    return {x,z};
  }
  return {
    player:{...safe(0,15,PERSON),health:100,ammo:MAG,reserve:120,reloading:0,cooldown:0},
    drones:starts.map(([x,z],i)=>{const start=safe(x,z,.93);return {...start,homeX:start.x,homeZ:start.z,health:100,alive:true,angle:0,attack:2.8+i*.21,stun:0}}),
    zone:{x:0,z:0,radius:73,next:rings[0].at}, phase:'playing',elapsed:0,kills:0,events:[],obstacles,ringStage:0
  };
}
function move(o,obstacles,x,z,r){
  if(!blocked(obstacles,o.x+x,o.z,r))o.x+=x;
  if(!blocked(obstacles,o.x,o.z+z,r))o.z+=z;
}
export function reload(m){
  const p=m.player;if(m.phase!=='playing'||p.reloading>0||p.ammo===MAG||p.reserve===0)return false;
  p.reloading=RELOAD_TIME;m.events.push({type:'reload',stage:'start'});return true;
}
export function fire(m,targetIndex){
  const p=m.player;if(m.phase!=='playing'||p.reloading>0||p.cooldown>0)return false;
  if(!p.ammo){p.cooldown=.25;m.events.push({type:'empty'});reload(m);return false}
  p.ammo--;p.cooldown=.17;m.events.push({type:'shot',targetIndex});
  const target=m.drones[targetIndex];if(!target?.alive)return true;
  target.health=Math.max(0,target.health-37);target.stun=.25;m.events.push({type:'hit',targetIndex});
  if(!target.health){
    target.alive=false;m.kills++;p.reserve+=10;p.health=Math.min(100,p.health+15);m.events.push({type:'kill',targetIndex});
    if(m.kills===m.drones.length){m.phase='won';m.events.push({type:'win'})}
  }
  return true;
}
export function stepMatch(m,dt,input={}){
  if(m.phase!=='playing'||dt<=0)return;
  const p=m.player,z=m.zone;
  m.elapsed+=dt;p.cooldown=Math.max(0,p.cooldown-dt);
  if(p.reloading>0){p.reloading=Math.max(0,p.reloading-dt);if(!p.reloading){const amount=Math.min(MAG-p.ammo,p.reserve);p.ammo+=amount;p.reserve-=amount;m.events.push({type:'reload',stage:'complete'})}}
  const {strafe=0,forward=0,yaw=0,sprint=false}=input, norm=Math.max(1,Math.hypot(strafe,forward));
  const speed=(sprint?8.1:5.15)*dt/norm;
  move(p,m.obstacles,(strafe*Math.cos(yaw)-forward*Math.sin(yaw))*speed,(-strafe*Math.sin(yaw)-forward*Math.cos(yaw))*speed,PERSON);
  let target=rings[m.ringStage];
  while(target&&m.elapsed>=target.at){m.ringStage++;m.events.push({type:'zone',radius:target.r});target=rings[m.ringStage]}
  const active=rings[m.ringStage-1];
  if(active){const f=Math.min(1,dt*.32);z.radius+=(active.r-z.radius)*f;z.x+=(active.x-z.x)*f;z.z+=(active.z-z.z)*f}
  z.next=target?Math.max(0,target.at-m.elapsed):null;
  function hurt(amount,source){p.health=Math.max(0,p.health-amount);m.events.push({type:'hurt',amount,source})}
  if(Math.hypot(p.x-z.x,p.z-z.z)>z.radius)hurt(dt*(5+m.ringStage), 'zone');
  for(let i=0;i<m.drones.length;i++){
    const d=m.drones[i];if(!d.alive)continue;
    d.stun=Math.max(0,d.stun-dt);d.attack=Math.max(0,d.attack-dt);
    const distance=Math.hypot(p.x-d.x,p.z-d.z), sees=distance<29&&!segmentBlocked(m.obstacles,d.x,d.z,p.x,p.z);
    if(sees&&!d.attack&&!d.stun){d.attack=2.5+i*.1;hurt(distance<6?9:6,'drone')}
    const outside=Math.hypot(d.x-z.x,d.z-z.z)>z.radius-3;
    const angle=m.elapsed*.35+i*2.399;
    const head=sees||outside;
    const gx=sees?p.x:outside?z.x+Math.sin(i*2.4)*5:d.homeX+Math.sin(angle)*(i===0?1.4:3.1);
    const gz=sees?p.z:outside?z.z+Math.cos(i*2.4)*5:d.homeZ+Math.cos(angle)*(i===0?1.4:3.1);
    const dx=gx-d.x,dz=gz-d.z,dist=Math.hypot(dx,dz), velocity=dt*(d.stun?.15:head?1.4:.9);
    if(dist>(sees?7:.15)){
      d.angle=Math.atan2(-dx,-dz);
      const lastX=d.x,lastZ=d.z;
      move(d,m.obstacles,dx/dist*velocity,dz/dist*velocity,.8);
      if(outside&&!sees&&Math.hypot(d.x-lastX,d.z-lastZ)<velocity*.25){const sign=i%2?1:-1;move(d,m.obstacles,-sign*dz/dist*velocity,sign*dx/dist*velocity,.8)}
    }
  }
  if(!p.health){m.phase='lost';m.events.push({type:'lose'})}
}
