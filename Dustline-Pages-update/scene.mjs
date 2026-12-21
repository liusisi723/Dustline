import * as T from './vendor/three.module.min.js';

const profiles={
  smooth:{ratio:1, pixels:950000},
  balanced:{ratio:1.45, pixels:1800000},
  sharp:{ratio:2, pixels:3100000}
};

function paintTexture(width,height,paint){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  paint(canvas.getContext('2d'),width,height);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

export function buildScene(host) {
  const renderer = new T.WebGLRenderer({antialias: !matchMedia('(pointer:coarse)').matches, alpha:false});
  host.append(renderer.domElement);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(72,1,.035,350);
  scene.add(cam);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
  scene.background = new T.Color(0xe4b38b);
  scene.fog = new T.FogExp2(0xd0a288,.009);
  scene.add(new T.HemisphereLight(0xc0e1ed,0x946749,1.64));
  const light = new T.DirectionalLight(0xffbc7b,2.65);
  light.position.set(-42,32,-62); scene.add(light);
  const cube = new T.BoxGeometry(), cone = new T.ConeGeometry(.5,1,7), disk = new T.CylinderGeometry(.5,.5,1,12);
  const solid = new T.MeshStandardMaterial({roughness:.88,flatShading:true});
  const groups = new Map(), matrix = new T.Object3D();
  function instance(geom,x,y,z,w,h,d,color,ry=0,rz=0){
    matrix.position.set(x,y,z); matrix.scale.set(w,h,d); matrix.rotation.set(0,ry,rz); matrix.updateMatrix();
    if(!groups.has(geom)) groups.set(geom,[]);
    groups.get(geom).push([matrix.matrix.clone(),color]);
  }
  const box=(...a)=>instance(cube,...a);
  let seed=351;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const obstacles=[];
  const footprint=(x,z,w,d)=>{obstacles.push({x,z,w,d}); box(x+.7,.022,z+.36,w+1.45,.024,d+.8,0x655d45)};
  // A small tiled texture adds grit up close without adding geometry or network requests.
  let grainSeed=1459;
  const grain=()=>((grainSeed=Math.imul(grainSeed,1664525)+1013904223|0)>>>0)/4294967296;
  const soil=paintTexture(256,256,(ctx,w,h)=>{
    const data=ctx.createImageData(w,h);
    for(let i=0;i<data.data.length;i+=4){
      const shade=(grain()-.5)*27;
      data.data.set([146+shade,130+shade,102+shade,255],i);
    }
    ctx.putImageData(data,0,0);
    for(let i=0;i<1900;i++){
      ctx.fillStyle=grain()<.52?'#3e2e2260':'#dfc39b66';
      ctx.fillRect(grain()*w,grain()*h,1+grain()*3,1+grain()*2);
    }
  });
  soil.wrapS=soil.wrapT=T.RepeatWrapping;soil.repeat.set(28,28);soil.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const terrain=new T.Mesh(new T.PlaneGeometry(420,420),new T.MeshStandardMaterial({map:soil,roughness:.96}));
  terrain.rotation.x=-Math.PI/2;scene.add(terrain);
  for(let i=0;i<1350;i++){
    const x=rand()*184-92,z=rand()*184-92;
    box(x,.005,z,.3+rand()*3,.009,rand()*1.55,rand()<.5?0x948e54:0xbab06d,rand()*5);
    if(Math.abs(x)>5 && Math.abs(z+18)>5) instance(cone,x,.18,z,.27,.45,.29,0x747939,0,rand()-.5);
  }
  for(const z of [-18,36]) box(0,.014,z,165,.01,8,0x877e69);
  for(const x of [-38,0,42]){
    box(x,.017,0,7,.012,165,0x847c6a);
    for(let z=-78;z<79;z+=7)box(x,.026,z,.16,.012,3.1,0xd4bc84);
  }
  // Corrugated containers, with corner rails and double doors.
  const palette=[0x91472c,0x375c62,0x657144,0xb97836];
  function cargo(x,z,turn=0,stack=1){
    const w=turn?3.4:7,d=turn?7:3.4;
    footprint(x,z,w,d);
    for(let j=0;j<stack;j++){
      const y=1.55+j*3.1,c=palette[Math.floor(rand()*4)];
      box(x,y,z,w,3.1,d,c);
      for(const sign of [-1,1]){
        for(let t=-3.25;t<3.5;t+=.5)box(x+(turn?1.72*sign:t),y,z+(turn?t:1.72*sign),.115,2.82,.115,c);
        for(const h of [-1.46,1.46])box(x,y+h,z,w+.11,.15,d+.11,0x383f37);
        for(const t of [-1.4,-.25,.25,1.4])box(x+(turn?t:sign*3.54),y,z+(turn?sign*3.54:t),.085,2.9,.085,0xbab69e);
      }
    }
  }
  for(const args of [[-9,6,0,2],[9,9,1],[-11,-7,1],[10,-8],[23,-7,1,2],[29,8],[-27,6,1],[-22,-10],[-29,-26,0,2],[12,-29,1],[-9,-32],[28,-37,1],[-9,27],[14,28,0,2],[-25,25,1],[30,25,1],[53,4],[-52,11],[-50,-38],[52,-44],[-15,52],[16,54],[-21,-57],[20,-55]])cargo(...args);
  function depot(x,z,w,d){
    footprint(x,z,w,d); const h=5+Math.floor(rand()*3);
    box(x,h/2,z,w,h,d,0xb49670); box(x,h,z,w+.9,.55,d+.9,0x484b40);
    box(x,h+.66,z,w*.57,1,d*.54,0x626150);
    for(const side of [-1,1]){
      box(x,1.8,z+side*(d/2+.04),4,3.6,.14,0x424941);
      for(let t=0;t<6;t++)box(x,.3+t*.57,z+side*(d/2+.14),3.9,.055,.08,0x737767);
      for(let t=-d/2+1.55;t<d/2;t+=3)box(x+side*(w/2+.045),3.5,z+t,.15,1.3,1.9,0x35494b);
      box(x,h-.95,z+side*(d/2+.07),w,.55,.15,0xc85e2e);
    }
  }
  for(const [x,z] of [[-21,15],[22,15],[-20,-34],[23,-26],[-59,29],[62,24],[-57,-9],[58,-9],[0,-64],[0,66],[35,55],[-37,56]])depot(x,z,11,9);
  // Silhouettes along the perimeter and a distant striped radio tower.
  for(let i=0;i<95;i++){
    const a=i*2.4,r=115+rand()*52;
    instance(cone,Math.sin(a)*r,7,Math.cos(a)*r,26+rand()*56,27+rand()*80,48,rand()<.5?0x746858:0x69665e,a);
  }
  for(let i=0;i<260;i++){
    const x=rand()*204-102,z=rand()*204-102;
    if(Math.max(Math.abs(x),Math.abs(z))<45 || [0,-38,42].some(v=>Math.abs(x-v)<5)||Math.abs(z+18)<5||Math.abs(z-36)<5||obstacles.some(o=>Math.abs(o.x-x)<o.w/2+2 && Math.abs(o.z-z)<o.d/2+2))continue;
    const h=4+rand()*6; footprint(x,z,.75,.75); box(x,h*.24,z,.7,h*.48,.7,0x573e2a);
    for(let j=0;j<3;j++) instance(cone,x,h*(.52+.19*j),z,h*(.63-.12*j),h*.59,h*(.63-.12*j),[0x384736,0x43573b,0x596736][j]);
  }
  for(let i=0;i<14;i++){
    const s=3-i*.18; box(-23,i*2+1,-76,s,2,s,i%2?0xd45036:0xe1d4be);
    if(i%4===0)box(-23,i*2+1,-76,6,.25,6,0x454c47);
  }
  for(let i=-80;i<=80;i+=4)for(const s of [-80,80]){box(i,1.25,s,3.95,2.5,.6,0x635e4d);box(s,1.25,i,.6,2.5,3.95,0x635e4d)}
  // Painted rail crossings and reflective markers stay flush with the ground.
  for(const z of [-18,36]){
    for(const offset of [-1.4,1.4])box(0,.033,z+offset,162,.012,.12,0x3e3731);
    for(let x=-78;x<79;x+=3)box(x,.028,z,.24,.011,4.4,0x655549);
    for(const x of [-38,0,42])for(let i=-2;i<=2;i++)for(const dz of [-3.6,3.6])box(x+i*.9,.04,z+dz,.42,.012,.72,0xe3aa64);
  }
  for(const [geom,items] of groups){
    const mesh=new T.InstancedMesh(geom,solid,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))});scene.add(mesh);
  }
  const sky = new T.Mesh(new T.SphereGeometry(270,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 dir;
    void main(){vec3 d=normalize(dir);float sun=distance(d,normalize(vec3(-.42,.32,-1.)));
    vec3 c=mix(vec3(.68,.35,.19),vec3(.065,.19,.29),smoothstep(.0,.66,d.y));
    float cloud=sin(23.*d.y+3.*sin(4.*d.x+6.*d.z))+sin(47.*d.y+10.*d.x-8.*d.z)*.32;
    c+=vec3(.24,.11,.07)*smoothstep(.58,1.21,cloud)*smoothstep(.02,.17,d.y)*(1.-smoothstep(.2,.68,d.y));
    gl_FragColor=vec4(c+vec3(1.,.63,.32)*(.021/(sun+.022)+2.4*(1.-smoothstep(.034,.039,sun))),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`})); scene.add(sky);
  const bands=paintTexture(64,128,(ctx,w,h)=>{
    const fade=ctx.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,'#72deff00');fade.addColorStop(.72,'#72deff23');fade.addColorStop(1,'#72deff7a');
    ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#a1f0ff52';ctx.lineWidth=2;ctx.beginPath();
    ctx.moveTo(0,42);ctx.lineTo(w/2,67);ctx.lineTo(w,42);ctx.stroke();
    ctx.fillStyle='#baf5ff50';ctx.fillRect(0,101,w,2);
  });
  bands.wrapS=T.RepeatWrapping;bands.repeat.x=42;
  const wall=new T.Mesh(new T.CylinderGeometry(1,1,14,128,1,true),new T.MeshBasicMaterial({map:bands,side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,toneMapped:false}));scene.add(wall);
  const line=new T.Mesh(new T.CylinderGeometry(1,1,.13,128,1,true),new T.MeshBasicMaterial({color:0x96fbff,side:T.DoubleSide,toneMapped:false}));scene.add(line);
  const mats=new Map();
  function part(parent,x,y,z,w,h,d,c,glow=false,geo=cube){
    const key=c+':'+glow;
    if(!mats.has(key))mats.set(key,glow?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.7}));
    const obj=new T.Mesh(geo,mats.get(key));obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);return obj;
  }
  const enemies=Array.from({length:10},()=>{
    const group=new T.Group();scene.add(group);
    part(group,0,0,0,1.34,.8,1,0x302e29);part(group,0,.3,0,1.54,.26,1.12,0xd95727);
    part(group,0,.04,.525,.95,.23,.07,0xff3217,true);part(group,0,.04,.57,.28,.18,.05,0xffefbd,true);
    for(const s of [-1,1]){
      part(group,s*.99,.0,0,.55,.26,.86,0x262b2b);
      part(group,s*1.23,.15,0,.76,.22,.76,0x474840,false,disk);
      part(group,s*1.23,.29,0,.62,.05,.62,0xff7127,true,disk);
      part(group,s*.52,-.44,0,.15,.38,.64,0x191e20).rotation.z=s*.42;
    }
    const shadow=part(scene,0,.05,0,2.3,.025,1.4,0x51493c,false,disk);
    return {group,shadow};
  });
  const gun=new T.Group();cam.add(gun);
  const metal=0x252c2d, trim=0x4c5553;
  part(gun,0,0,0,.124,.14,.48,metal);part(gun,0,.012,-.3,.102,.092,.27,trim);
  part(gun,0,.009,-.48,.058,.06,.17,metal);part(gun,0,0,-.546,.08,.08,.077,0x151b1e);
  part(gun,0,.078,-.02,.094,.023,.46,trim);
  for(let i=0;i<9;i++)part(gun,0,.095,-.225+i*.031,.096,.012,.014,metal);
  for(const s of [-1,1]){
    part(gun,s*.046,.15,.085,.014,.105,.035,metal);
    part(gun,s*.063,.018,-.016,.008,.022,.34,0xc6712d);
  }
  part(gun,0,.203,.085,.106,.017,.035,metal);part(gun,0,.145,.084,.009,.009,.01,0xff3c10,true);
  part(gun,0,-.12,.01,.083,.18,.13,trim).rotation.x=.17;
  part(gun,-.067,-.08,-.225,.138,.15,.15,0x454638);
  part(gun,-.146,-.157,-.058,.14,.15,.38,0x616047).rotation.y=-.45;
  part(gun,.03,-.10,.18,.146,.15,.19,0x424736);
  const flash=part(gun,0,.015,-.64,.095,.095,.19,0xffc243,true);flash.visible=false;
  let kick=0,quality='balanced';
  function resize(){const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight,{ratio,pixels}=profiles[quality];renderer.setPixelRatio(Math.min(devicePixelRatio,ratio,Math.sqrt(pixels/(w*h))));renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?84:72;cam.updateProjectionMatrix()}
  resize();addEventListener('resize',resize);
  function render(match,yaw,pitch,moving,dt,reducedMotion){
    const {player:p,zone:z,elapsed:t}=match;
    cam.position.set(p.x,1.8,p.z);cam.rotation.set(pitch,yaw,0,'YXZ');sky.position.copy(cam.position);
    wall.position.set(z.x,7,z.z);wall.scale.set(z.radius,1,z.radius);line.position.set(z.x,.105,z.z);line.scale.copy(wall.scale);
    enemies.forEach(({group,shadow},i)=>{
      const a=match.drones[i];group.visible=shadow.visible=!!a?.alive;if(!a?.alive)return;
      group.position.set(a.x,1.82+Math.sin(t*3+i)*.14,a.z);shadow.position.set(a.x,.045,a.z);
      group.rotation.y=Math.atan2(p.x-a.x,p.z-a.z);group.rotation.z=reducedMotion?0:Math.sin(t*2+i)*.065;
    });
    kick=Math.max(0,kick-dt*8);flash.visible=!reducedMotion&&kick>.64;
    const recoil=reducedMotion?0:kick;
    const bob=reducedMotion?0:moving?Math.sin(t*13)*.009:Math.sin(t*2)*.002;
    gun.position.set(Math.min(.21,.33*cam.aspect)+bob,-.228+Math.abs(bob),-.51+recoil*.049);
    gun.rotation.set(recoil*.06-(p.reloading>0?.46:0),.16,p.reloading>0?-.48:0);
    renderer.render(scene,cam);
  }
  return {obstacles,render,shoot(){kick=1},setQuality(value){if(Object.hasOwn(profiles,value)&&value!==quality){quality=value;resize()}},canvas:renderer.domElement};
}
