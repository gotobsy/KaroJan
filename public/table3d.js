import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
const box=document.getElementById('game'),info=document.createElement('p');
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;
box.replaceChildren(renderer.domElement,info);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
camera.position.set(0,17,21);camera.lookAt(0,0,2);
const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(-6,18,8);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14});sun.shadow.mapSize.set(1024,1024);
scene.add(sun,new THREE.AmbientLight(0xffffff,1.4));
const mat=o=>new THREE.MeshLambertMaterial(o);
function slab(w,h,d,color,y){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat({color}));m.position.y=y;m.receiveShadow=true;scene.add(m)}
slab(22,.5,22,0x1f6b55,-.25);slab(23.4,.4,23.4,0x5a3522,-.4);
function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const faces={};
const face=t=>faces[t]??=mat({map:texture(128,180,g=>{g.fillStyle='#fbf8ee';g.fillRect(0,0,128,180);g.textAlign='center';g.textBaseline='middle';
 const font=s=>g.font=`bold ${s}px "Hiragino Mincho ProN","Yu Mincho",serif`;
 if(t[1]==='z'){const n=+t[0];g.fillStyle=n===6?'#1f6b3a':n===7?'#b32020':'#222';font(96);
  if(n===5){g.strokeStyle='#1d4f91';g.lineWidth=8;g.strokeRect(24,30,80,120)}else g.fillText('東南西北白發中'[n-1],64,94)}
 else{g.fillStyle={m:'#a52a2a',p:'#1d4f91',s:'#1f6b3a'}[t[1]];font(88);g.fillText(t[0],64,55);font(68);g.fillText({m:'萬',p:'筒',s:'索'}[t[1]],64,135)}})});
const ivory=mat({color:0xeee8d8}),back=mat({color:0x2f9a7a}),geo=new THREE.BoxGeometry(1,1.4,.6);
const tile=t=>{const m=new THREE.Mesh(geo,[ivory,ivory,ivory,ivory,t?face(t):ivory,back]);m.castShadow=m.receiveShadow=true;return m};
const panelTex=texture(512,512,()=>{}),panel=new THREE.Mesh(new THREE.PlaneGeometry(5.8,5.8),new THREE.MeshBasicMaterial({map:panelTex}));
panel.rotation.x=-Math.PI/2;panel.position.y=.02;scene.add(panel);
const dyn=new THREE.Group();scene.add(dyn);
let mine=[],pending=null,picked=null;
const draw=()=>renderer.render(scene,camera);
function resize(){const w=innerWidth,h=Math.max(320,innerHeight*(w<innerHeight?.6:.75));renderer.setSize(w,h);
 camera.aspect=w/h;camera.fov=Math.max(36,2*Math.atan(.41/camera.aspect)*180/Math.PI);camera.updateProjectionMatrix();draw()}
addEventListener('resize',resize);

export function state(m){
 clear();dyn.clear();mine=[];
 m.names.forEach((name,i)=>{
  const rel=(i-m.you+4)%4,g=new THREE.Group();g.rotation.y=rel*Math.PI/2;dyn.add(g);
  const n=rel?(m.turn===i?14:13):m.hand.length;
  for(let k=0;k<n;k++){const t=rel?null:m.hand[k],o=tile(t);
   o.position.set((k-6.5)*1.03+(k===13?.35:0),.75,9.5);if(!rel){o.rotation.x=-.45;o.userData.t=t;mine.push(o)}g.add(o)}
  m.rivers[i].forEach((t,k)=>{const o=tile(t),row=Math.min(2,k/6|0);o.rotation.x=-Math.PI/2;o.position.set((k-row*6-2.5)*1.03,.3,3.8+row*1.45);g.add(o)});
  if(m.riichi[i]){const s=new THREE.Mesh(new THREE.BoxGeometry(3,.12,.2),ivory);s.position.set(0,.07,3);g.add(s)}});
 const c=panelTex.image.getContext('2d');c.fillStyle='#10283c';c.fillRect(0,0,512,512);c.textAlign='center';c.textBaseline='middle';
 c.fillStyle='#fff';c.font='bold 52px serif';c.fillText(`東${m.round}局`,256,225);c.font='36px serif';c.fillText(`残り${m.left}枚`,256,290);
 m.names.forEach((name,i)=>{c.save();c.translate(256,256);c.rotate(-(i-m.you+4)%4*Math.PI/2);c.fillStyle=m.turn===i?'#ffd27a':'#fff';c.font='bold 30px serif';c.fillText(`${name.slice(0,8)} ${m.scores[i]}`,0,220);c.restore()});
 panelTex.needsUpdate=true;
 const d=tile(m.dora);d.rotation.x=-Math.PI/2;d.position.set(-4,.3,-4);dyn.add(d);
 const dora=m.dora[1]==='z'?'東南西北白發中'[m.dora[0]-1]:m.dora[0]+{m:'萬',p:'筒',s:'索'}[m.dora[1]];
 info.textContent=[`ドラ表示: ${dora}`,...m.log].join(' / ');
 resize()}

export function clear(){pending=picked=null;document.getElementById('act').replaceChildren()}
export function ask(m,send){
 clear();const act=document.getElementById('act'),note=document.createElement('span');
 const reply=o=>{clear();send({type:'act',...o})};
 const btn=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;act.append(b);return b};
 if(m.ron){btn('ロン',()=>reply({action:'ron'}));btn('見送る',()=>reply({action:'pass'}));return}
 pending={m,reply,riichi:false};note.textContent='牌を2回タップで捨てます(20秒) ';act.append(note);
 if(m.tsumo)btn('ツモ',()=>reply({action:'tsumo'}));
 if(m.riichi.length){const b=btn('立直する',()=>{pending.riichi=!pending.riichi;b.textContent=pending.riichi?'立直をやめる':'立直する';note.textContent=pending.riichi?'立直できる牌を2回タップ ':'牌を2回タップで捨てます '})}}

const ray=new THREE.Raycaster();
renderer.domElement.style.touchAction='manipulation';
renderer.domElement.addEventListener('pointerup',e=>{
 if(!pending)return;const r=renderer.domElement.getBoundingClientRect();
 ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
 const o=ray.intersectObjects(mine)[0]?.object;if(!o)return;
 const t=o.userData.t,allowed=pending.riichi?pending.m.riichi:pending.m.discard;if(!allowed.includes(t))return;
 if(picked===o)return pending.reply({action:pending.riichi?'riichi':'discard',tile:t});
 if(picked)picked.position.y=.75;picked=o;o.position.y=1.25;draw()});
