import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
const box=document.getElementById('game'),info=document.createElement('p');
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;
const hud=document.createElement('div'),clock=document.createElement('b');hud.id='hud';clock.id='clock';info.id='info';
box.replaceChildren(renderer.domElement,hud,clock,info);
const bot='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="#cfd8e0"><rect width="40" height="40" fill="#46586a"/><circle cx="20" cy="15" r="8"/><path d="M5 40c0-20 30-20 30 0"/></svg>');
let timer,last,send,down=null;
const angle=(m,i)=>{const n=m.names.length,r=(i-m.you+n)%n;return n===3&&r===2?3:r};
function plates(){if(!last)return;const m=last,W=innerWidth,H=innerHeight;hud.replaceChildren(...m.names.map((name,i)=>{
 const rel=angle(m,i),v=new THREE.Vector3(rel?0:-7,0,rel?11:11.5).applyAxisAngle(new THREE.Vector3(0,1,0),rel*Math.PI/2).project(camera);
 const d=document.createElement('div'),img=new Image(),a=document.createElement('span'),s=document.createElement('small');
 d.className='plate'+(m.turn===i?' on':'');img.src=m.av[i]||bot;a.textContent='東南西北'[(i-m.dealer+m.names.length)%m.names.length]+' '+name;s.textContent=m.scores[i]+'点'+(m.riichi[i]?' 立直':'');d.append(img,a,s);
 d.style.left=Math.min(W-55,Math.max(55,(v.x+1)/2*W))+'px';d.style.top=Math.min(H-170,Math.max(70,(1-v.y)/2*H))+'px';return d}))}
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
const spots={1:'11',2:'10 12',3:'00 11 22',4:'00 02 20 22',5:'00 02 11 20 22',6:'00 02 10 12 20 22',7:'00 01 02 10 12 20 22',8:'00 02 10 12 20 22 30 32',9:'00 01 02 10 11 12 20 21 22'};
const face=t=>faces[t]??=mat({map:texture(128,180,g=>{g.fillStyle='#fbf8ee';g.fillRect(0,0,128,180);g.textAlign='center';g.textBaseline='middle';
 const red=t[0]==='0',n=red?5:+t[0],font=s=>g.font=`bold ${s}px "Hiragino Mincho ProN","Yu Mincho",serif`,color=i=>['#1d4f91','#1f6b3a','#b32020'][red?2:i];
 if(t[1]==='z'){g.fillStyle=n===6?color(1):n===7?color(2):'#222';font(96);if(n===5){g.strokeStyle=color(0);g.lineWidth=8;g.strokeRect(24,30,80,120)}else g.fillText('東南西北白發中'[n-1],64,94);return}
 if(t[1]==='m'){g.fillStyle=red?color(2):'#222';font(70);g.fillText('一二三四五六七八九'[n-1],64,50);g.fillStyle=color(2);font(76);g.fillText('萬',64,132);return}
 const p=spots[n].split(' '),rows=n>7&&n<9?4:3;
 p.forEach((q,k)=>{const x=30+q[1]*34,y=rows===4?27+q[0]*42:40+q[0]*50,c=color(t[1]==='p'?(+q[0])%3:(n>4&&k%3===1?2:1));g.fillStyle=g.strokeStyle=c;g.lineWidth=6;
  if(t[1]==='p'){const r=n===1?44:15;g.beginPath();g.arc(x,y,r,0,7);g.stroke();g.beginPath();g.arc(x,y,r/2.5,0,7);g.fill()}
  else if(n===1){font(100);g.fillText('🀐',64,95)}
  else{g.fillRect(x-5,y-19,10,38);g.fillRect(x-9,y-2,18,5)}})})});
const ivory=mat({color:0xeee8d8}),back=mat({color:0x2f9a7a}),geo=new THREE.BoxGeometry(1,1.4,.6);
const tile=t=>{const m=new THREE.Mesh(geo,[ivory,ivory,ivory,ivory,t?face(t):ivory,back]);m.castShadow=m.receiveShadow=true;return m};
const panelTex=texture(512,512,()=>{}),panel=new THREE.Mesh(new THREE.PlaneGeometry(5.8,5.8),new THREE.MeshBasicMaterial({map:panelTex}));
panel.rotation.x=-Math.PI/2;panel.position.y=.02;scene.add(panel);
const dyn=new THREE.Group();scene.add(dyn);
let mine=[],pending=null,picked=null;
const draw=()=>renderer.render(scene,camera);
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h);
 camera.aspect=w/h;camera.fov=Math.max(36,2*Math.atan(.41/camera.aspect)*180/Math.PI);camera.updateProjectionMatrix();draw();plates()}
addEventListener('resize',resize);

export function state(m,s){
 send=s;if(!m.keep)clear();picked=null;dyn.clear();mine=[];last=m;
 m.names.forEach((name,i)=>{
  const rel=angle(m,i),g=new THREE.Group();g.rotation.y=rel*Math.PI/2;dyn.add(g);
  const flat=(t,x,y,z)=>{const o=tile(t);o.rotation.x=t?-Math.PI/2:Math.PI/2;o.position.set(x,y,z);g.add(o)};
  const num=rel?m.counts[i]:m.hand.length;
  for(let k=0;k<num;k++){const t=rel?null:m.hand[k],o=tile(t);
   o.position.set((k-6.5)*1.03+(k%3===1&&k===num-1?.35:0),m.moved&&m.moved.i===i&&m.moved.to===k?1.2:.75,9.5);
   if(!rel){o.rotation.x=-.45;o.userData={t,k};mine.push(o)}g.add(o)}
  let x=9.8;for(const md of m.melds[i]){md.t.forEach((t,k)=>flat(!md.open&&(k===0||k===3)?null:t,x-=1.02,.3,7.9));x-=.25}
  m.rivers[i].forEach((t,k)=>{const row=Math.min(2,k/6|0);flat(t,(k-row*6-2.5)*1.03,.3,3.6+row*1.45)});
  if(m.riichi[i]){const s=new THREE.Mesh(new THREE.BoxGeometry(3,.12,.2),ivory);s.position.set(0,.07,2.8);g.add(s)}});
 const c=panelTex.image.getContext('2d');c.fillStyle='#10283c';c.fillRect(0,0,512,512);c.strokeStyle='#d9b45b';c.lineWidth=14;c.strokeRect(7,7,498,498);c.textAlign='center';
 c.fillStyle='#fff';c.font='bold 58px serif';c.fillText(m.label,256,240);c.font='40px serif';c.fillText(`残り${m.left}枚`,256,330);panelTex.needsUpdate=true;
 m.dora.forEach((t,k)=>{const d=tile(t);d.rotation.x=-Math.PI/2;d.position.set(-5.5+k*1.02,.3,-5.5);dyn.add(d)});
 info.textContent=m.log.join(' / ');
 resize()}

export function clear(){clearInterval(timer);clock.textContent='';pending=picked=null;document.getElementById('act').replaceChildren()}
export function ask(m,send){
 clear();const act=document.getElementById('act'),note=document.createElement('span');
 const end=Date.now()+m.ms,tick=()=>{const s=Math.max(0,Math.ceil((end-Date.now())/1000));clock.textContent=s;clock.style.color=s<=5?'#ff5a4d':s<=10?'#ffd23f':'#fff'};tick();timer=setInterval(tick,250);
 const reply=o=>{clear();send({type:'act',...o})};
 const btn=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;act.append(b);return b};
 const name=t=>t[1]==='z'?'東南西北白發中'[t[0]-1]:(t[0]==='0'?'赤5':t[0])+{m:'萬',p:'筒',s:'索'}[t[1]];
 if(!m.discard){if(m.ron)btn('ロン',()=>reply({action:'ron'}));if(m.pon)btn('ポン',()=>reply({action:'pon'}));if(m.minkan)btn('カン',()=>reply({action:'minkan'}));
  m.chi?.forEach((c,k)=>btn('チー '+c.map(name).join(' '),()=>reply({action:'chi',k})));btn('見送る '+name(m.tile),()=>reply({action:'pass'}));return}
 m.kan?.forEach(t=>btn('カン '+name(t),()=>reply({action:'kan',tile:t})));
 pending={m,reply,riichi:false};note.textContent='牌を2回タップで捨てます';act.append(note);
 if(m.tsumo)btn('ツモ',()=>reply({action:'tsumo'}));
 if(m.riichi.length){const b=btn('立直する',()=>{pending.riichi=!pending.riichi;b.textContent=pending.riichi?'立直をやめる':'立直する';note.textContent=pending.riichi?'立直できる牌を2回タップ ':'牌を2回タップで捨てます '})}}

const ray=new THREE.Raycaster();
renderer.domElement.style.touchAction='manipulation';
const hit=e=>{const r=renderer.domElement.getBoundingClientRect();
 ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);return ray.intersectObjects(mine)[0]?.object};
renderer.domElement.style.touchAction='none';
renderer.domElement.addEventListener('pointerdown',e=>{down=hit(e)?.userData.k??null});
renderer.domElement.addEventListener('pointerup',e=>{
 const o=hit(e),from=down;down=null;if(!o||from===null)return;
 if(from!==o.userData.k)return send({type:'move',from,to:o.userData.k});
 if(!pending)return;const t=o.userData.t,allowed=pending.riichi?pending.m.riichi:pending.m.discard;if(!allowed.includes(t))return;
 if(picked===o)return pending.reply({action:pending.riichi?'riichi':'discard',tile:t});
 if(picked)picked.position.y=.75;picked=o;o.position.y=1.25;draw()});
