import {buildScene} from './scene.mjs';
import {createMatch,stepMatch,fire,reload,segmentBlocked,WORLD,MAG,RELOAD_TIME} from './rules.mjs';

const $=id=>document.getElementById(id);
const overlay=$('overlay'), play=$('play'), heading=$('panel-title'), copy=$('panel-copy');
const viewport=$('viewport'), hud=$('hud'), touch=$('touch'), map=$('minimap').getContext('2d');
const coarse=matchMedia('(pointer:coarse)'), reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const quality=$('quality');
let scene, match, mode='menu', yaw=0, pitch=0, usingTouch=coarse.matches;
let down=false,sprinting=false,mx=0,mz=0,lookId,moveId,fireId,sprintId;
let dtLast=0,noticeUntil=0,hitUntil=0,hurtUntil=0,mapAt=-1,nextHud=0, muted=false,audio;
const keys=new Set(), labels=['N','NE','E','SE','S','SW','W','NW'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const clock=seconds=>`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
const status={
  paused:['行动暂停','巡逻无人机和缩圈计时已暂停，可以随时继续。','继续行动','行动中断','ON HOLD'],
  won:['撤离成功','全部巡逻无人机已清除。封锁区撤离许可已下发。','再玩一局','任务完成','CLEARED'],
  lost:['行动失败','生命值耗尽。下次可以跟随蓝色安全区边界，用雷达定位剩余目标。','重新部署','行动复盘','DEBRIEF']
};
try {
  muted=localStorage.getItem('ember-muted')==='1';
  const saved=localStorage.getItem('ember-quality');
  if([...quality.options].some(option=>option.value===saved))quality.value=saved;
} catch {}
function applyQuality(){scene?.setQuality(quality.value==='auto'?(usingTouch?'smooth':'balanced'):quality.value)}
quality.addEventListener('change',()=>{applyQuality();try{localStorage.setItem('ember-quality',quality.value)}catch{}});
function showMute(){ $('mute').textContent=muted?'已静音':'声音';$('mute').setAttribute('aria-pressed',String(muted)) }
showMute();
function notify(text,stay=1700){$('message').textContent=text;noticeUntil=performance.now()+stay}
function unlockAudio(){
  if(muted)return;
  try { const Audio=window.AudioContext||window.webkitAudioContext; if(Audio){audio??=new Audio(); if(audio.state==='suspended')audio.resume().catch(()=>{})} } catch {}
}
function tone(hz,end,volume,time,type='triangle'){
  if(!audio||muted||audio.state!=='running')return;
  const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
  o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+time);
  g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+time);
  o.connect(g).connect(audio.destination);o.start();o.stop(t+time+.01);
}
function clearInput(){
  keys.clear();down=sprinting=false;mx=mz=0;lookId=moveId=fireId=sprintId=undefined;dragPoint=undefined;
  $('move-dot').style.transform='';$('fire').classList.remove('active');$('sprint').classList.remove('active');
}
function show(state){
  mode=state;clearInput();
  if(document.pointerLockElement===scene?.canvas)document.exitPointerLock?.();
  overlay.hidden=false;touch.hidden=true;hud.hidden=true;
  const [title,description,action,kicker,code]=status[state];
  heading.textContent=title;copy.textContent=description;buttonText(action);
  $('panel-kicker').textContent=kicker;$('panel-code').textContent=code;
  $('report-kills').textContent=`${match.kills} / ${match.drones.length}`;
  $('report-time').textContent=clock(Math.floor(match.elapsed));
  $('report-health').textContent=`${Math.ceil(match.player.health)} HP`;
  $('match-report').hidden=false;overlay.scrollTop=0;play.focus({preventScroll:true});
}
function buttonText(text){const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent='↗';play.replaceChildren(text+' ',arrow)}
function lockMouse(){
  if(usingTouch||document.pointerLockElement===scene.canvas||!scene.canvas.requestPointerLock)return;
  try {scene.canvas.requestPointerLock()?.catch(()=>{})} catch {}
}
function enter(event){
  unlockAudio();usingTouch=event.pointerType==='touch'||event.pointerType==='pen'||(!event.pointerType&&coarse.matches);
  try {scene??=buildScene(viewport)} catch(error){
    console.error(error);heading.textContent='无法启动 3D 场景';copy.textContent='需要支持 WebGL 2 的浏览器。请更新浏览器或启用硬件加速，再尝试开始。';buttonText('重试');return;
  }
  applyQuality();
  if(mode!=='paused'){
    match=createMatch(scene.obstacles);yaw=0;pitch=0;mapAt=-1;
    noticeUntil=hitUntil=hurtUntil=0;
    notify('摧毁 10 台巡逻无人机 · 雷达橙点标记目标',3000);
  }
  $('game').dataset.input=usingTouch?'touch':'mouse';
  mode='playing';overlay.hidden=true;hud.hidden=false;touch.hidden=!usingTouch;play.blur();
  updateHud(performance.now());nextHud=0;lockMouse();
}
play.addEventListener('click',enter);
$('pause').addEventListener('click',()=>{if(mode==='playing')show('paused')});
$('mute').addEventListener('click',()=>{muted=!muted;showMute();try{localStorage.setItem('ember-muted',muted?'1':'0')}catch{}if(!muted)unlockAudio()});
window.addEventListener('blur',()=>{if(mode==='playing')show('paused')});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')show('paused')});
let hadLock=false;
document.addEventListener('pointerlockchange',()=>{
  const locked=!!document.pointerLockElement&&document.pointerLockElement===scene?.canvas;
  if(!locked&&hadLock&&mode==='playing'&&!usingTouch)show('paused');hadLock=locked;
});
addEventListener('keydown',e=>{
  if(mode!=='playing')return;
  const k=e.code;
  if((k==='Space'||k==='Enter')&&e.target instanceof HTMLButtonElement)return;
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyR','Escape'].includes(k))e.preventDefault();
  if(k==='Escape'){show('paused');return} if(k==='KeyR'&&!e.repeat)reload(match);
  keys.add(k);
});
addEventListener('keyup',e=>keys.delete(e.code));
function turn(x,y,gain){yaw=(yaw-x*gain)%(Math.PI*2);pitch=clamp(pitch-y*gain,-1.42,1.42)}
document.addEventListener('mousemove',e=>{
  if(mode==='playing'&&!usingTouch&&document.pointerLockElement===scene?.canvas)turn(e.movementX,e.movementY,.00245);
});
let dragPoint;
viewport.addEventListener('pointerdown',e=>{
  if(mode!=='playing'||usingTouch||e.button!==0)return;
  if(document.pointerLockElement!==scene.canvas)viewport.setPointerCapture(e.pointerId);
  dragPoint=[e.clientX,e.clientY];down=true;fire(match,targetIndex());
});
viewport.addEventListener('pointermove',e=>{
  if(mode==='playing'&&!usingTouch&&dragPoint&&document.pointerLockElement!==scene.canvas){turn(e.clientX-dragPoint[0],e.clientY-dragPoint[1],.0033);dragPoint=[e.clientX,e.clientY]}
});
function released(){if(!usingTouch){down=false;dragPoint=undefined}}
addEventListener('pointerup',released);addEventListener('pointercancel',released);viewport.addEventListener('lostpointercapture',released);
viewport.addEventListener('contextmenu',e=>e.preventDefault());

function bindPad(id,start,move,end){
  const el=$(id);
  el.addEventListener('pointerdown',e=>{if(mode!=='playing'||!usingTouch||!start(e))return;el.setPointerCapture(e.pointerId);e.preventDefault()});
  if(move)el.addEventListener('pointermove',move);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(event,end);
}
function joystick(e){
  if(e.pointerId!==moveId)return;
  const rect=$('move-pad').getBoundingClientRect(),radius=rect.width*.35;
  const x=e.clientX-(rect.left+rect.width*.5), y=e.clientY-(rect.top+rect.height*.5), size=Math.max(radius,Math.hypot(x,y));
  mx=x/size;mz=-y/size;$('move-dot').style.transform=`translate(${mx*radius}px,${-mz*radius}px)`;
}
bindPad('move-pad',e=>{if(moveId!==undefined)return false;moveId=e.pointerId;joystick(e);return true},joystick,e=>{if(e.pointerId===moveId){moveId=undefined;mx=mz=0;$('move-dot').style.transform=''}});
let lookX,lookY;
bindPad('look-pad',e=>{if(lookId!==undefined)return false;lookId=e.pointerId;lookX=e.clientX;lookY=e.clientY;return true},e=>{
  if(lookId!==e.pointerId)return;turn(e.clientX-lookX,e.clientY-lookY,.0042);lookX=e.clientX;lookY=e.clientY;
},e=>{if(lookId===e.pointerId)lookId=undefined});
bindPad('fire',e=>{if(fireId!==undefined)return false;fireId=e.pointerId;down=true;fire(match,targetIndex());$('fire').classList.add('active');return true},null,e=>{if(fireId===e.pointerId){fireId=undefined;down=false;$('fire').classList.remove('active')}});
bindPad('sprint',e=>{if(sprintId!==undefined)return false;sprintId=e.pointerId;sprinting=true;$('sprint').classList.add('active');return true},null,e=>{if(sprintId===e.pointerId){sprintId=undefined;sprinting=false;$('sprint').classList.remove('active')}});
$('reload').addEventListener('click',()=>{if(mode==='playing')reload(match)});

function targetIndex(){
  const {player:p,drones,elapsed}=match;
  const h=Math.cos(pitch), dx=-Math.sin(yaw)*h, dy=Math.sin(pitch),dz=-Math.cos(yaw)*h;
  let best=-1, nearest=71;
  for(let i=0;i<drones.length;i++){
    const a=drones[i];if(!a.alive)continue;
    const x=a.x-p.x,z=a.z-p.z,y=.02+Math.sin(elapsed*3+i)*.14;
    const t=x*dx+y*dy+z*dz;
    if(t<=0||t>=nearest)continue;
    const width=usingTouch?1.48+Math.min(.4,t*.013):1.30;
    if(((x-t*dx)**2+(z-t*dz)**2)/width**2+(y-t*dy)**2/.68**2>1||segmentBlocked(match.obstacles,p.x,p.z,p.x+dx*t,p.z+dz*t))continue;
    best=i;nearest=t;
  }
  return best;
}
function drawMap(){
  const px=v=>(v+WORLD)*144/(2*WORLD), u=144/(2*WORLD),z=match.zone,p=match.player;
  map.clearRect(0,0,144,144);map.fillStyle='#232a22';map.fillRect(0,0,144,144);
  map.strokeStyle='#dfd5ab24';map.lineWidth=1;
  for(let i=24;i<144;i+=24){map.beginPath();map.moveTo(i,0);map.lineTo(i,144);map.moveTo(0,i);map.lineTo(144,i);map.stroke()}
  map.fillStyle='#ada28666';for(const o of match.obstacles)map.fillRect(px(o.x-o.w/2),px(o.z-o.d/2),o.w*u,o.d*u);
  map.beginPath();map.rect(0,0,144,144);map.arc(px(z.x),px(z.z),z.radius*u,0,Math.PI*2);
  map.fillStyle='#160f20a8';map.fill('evenodd');
  map.beginPath();map.arc(px(z.x),px(z.z),z.radius*u,0,Math.PI*2);map.strokeStyle='#8de7fb';map.stroke();
  for(const a of match.drones)if(a.alive){map.fillStyle='#ff9868';map.beginPath();map.arc(px(a.x),px(a.z),2.15,0,Math.PI*2);map.fill()}
  const distance=Math.hypot(p.x-z.x,p.z-z.z);
  if(distance>z.radius){
    const edge=z.radius/distance;
    map.save();map.setLineDash([2,2]);map.strokeStyle='#baf5ff';map.beginPath();
    map.moveTo(px(p.x),px(p.z));map.lineTo(px(z.x+(p.x-z.x)*edge),px(z.z+(p.z-z.z)*edge));map.stroke();map.restore();
  }
  map.save();map.translate(px(p.x),px(p.z));map.rotate(-yaw);map.fillStyle='#fff8e5';map.beginPath();map.moveTo(0,-5.6);map.lineTo(3.8,3.4);map.lineTo(-3.8,3.4);map.closePath();map.fill();map.restore();
}
function updateHud(now){
  const {player:p,zone:z,kills}=match, seconds=Math.ceil(z.next??0), deg=(Math.round(-yaw*180/Math.PI)+720)%360;
  const gap=Math.hypot(p.x-z.x,p.z-z.z)-z.radius, outside=gap>0;
  const loading=p.reloading>0;
  $('compass').textContent=`${labels[Math.round(deg/45)%8]} ${String(deg).padStart(3,'0')}°`;
  $('zone-status').classList.toggle('is-danger',outside);
  $('zone-label').textContent=outside?'区外 · 正在掉血':z.next===null?'封锁区':'下次缩圈';
  $('zone').textContent=outside?`距边界 ${Math.ceil(gap)} m`:z.next===null?'最终安全区':clock(seconds);
  $('integrity').classList.toggle('is-danger',p.health<=30);
  $('magazine').classList.toggle('is-danger',!loading&&p.ammo<=5);
  $('magazine').classList.toggle('is-loading',loading);
  $('ammo-label').textContent=loading?'正在换弹':p.ammo<=5?(p.reserve?'弹匣告急':'备用弹药耗尽'):'弹药 / AMMO';
  $('health').textContent=Math.ceil(p.health);$('ammo').textContent=loading?'··':p.ammo;
  $('health-fill').style.setProperty('--level',p.health/100);
  $('ammo-fill').style.setProperty('--level',loading?1-p.reloading/RELOAD_TIME:p.ammo/MAG);
  $('reserve').textContent=p.reserve;$('remaining').textContent=match.drones.length-kills;
  if(now>=noticeUntil)$('message').textContent='';
  if(mapAt<0||now-mapAt>95){drawMap();mapAt=now}
}
function events(now){
  for(const ev of match.events.splice(0)){
    switch(ev.type){
      case 'shot':scene.shoot();tone(115,43,.16,.12,'sawtooth');break;
      case 'hit':hitUntil=now+160;tone(540,290,.11,.11);break;
      case 'kill':tone(385,895,.14,.25);notify(`已清除 ${match.kills} / 10 · 恢复生命并补给弹药`);break;
      case 'hurt':hurtUntil=Math.max(hurtUntil,now+165);if(ev.source==='drone')tone(79,51,.09,.2);break;
      case 'empty':tone(95,72,.08,.075);if(!match.player.reserve)notify('弹药耗尽');break;
      case 'reload':tone(ev.stage==='start'?230:390,175,.055,.10);if(ev.stage==='start')notify('正在换弹',1100);break;
      case 'zone':notify('安全区正在缩小 · 留意蓝色边界',2600);tone(260,160,.065,.42);break;
      case 'win':show('won');break;
      case 'lose':show('lost');break;
    }
  }
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,Math.max(0,(now-dtLast)/1000));dtLast=now;
  if(!scene||!match||mode!=='playing')return;
  const key=(...codes)=>codes.some(k=>keys.has(k))?1:0;
  const strafe=clamp(mx+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),-1,1);
  const forward=clamp(mz+key('KeyW','ArrowUp')-key('KeyS','ArrowDown'),-1,1);
  stepMatch(match,dt,{strafe,forward,yaw,sprint:sprinting||!!key('ShiftLeft','ShiftRight')});
  if((down||key('Space'))&&match.player.cooldown===0)fire(match,targetIndex());
  events(now);
  $('crosshair').classList.toggle('hit',now<hitUntil);$('damage').classList.toggle('active',now<hurtUntil&&mode==='playing');
  if(now>=nextHud){updateHud(now);nextHud=now+64}
  scene.render(match,yaw,pitch,Math.abs(strafe)+Math.abs(forward)>.06,dt,reducedMotion.matches);
}
requestAnimationFrame(frame);
