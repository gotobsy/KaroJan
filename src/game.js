const Riichi=require('riichi');
const calc=(h,x='')=>new Riichi(h.join('')+x).calc();
const without=(h,t)=>{const a=[...h];a.splice(a.indexOf(t),1);return a};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const order=t=>'mpsz'.indexOf(t[1])*10+ +t[0];
const sort=h=>h.sort((a,b)=>order(a)-order(b));
const ALL=[...'mps'].flatMap(t=>[1,2,3,4,5,6,7,8,9].map(n=>n+t)).concat([1,2,3,4,5,6,7].map(n=>n+'z'));
const idx=t=>order(t)-Math.floor(order(t)/10)-1;
function shanten(h){const c=Array(34).fill(0);for(const t of h)c[idx(t)]++;
 let best=8;const seq=i=>i<27&&i%9<7;
 const go=(i,m,p,pair)=>{while(i<34&&!c[i])i++;
  if(i===34){best=Math.min(best,8-2*m-Math.min(p,4-m)-pair);return}
  const take=(ks,dm,dp,dj)=>{if(ks.every((k,n)=>c[k]>ks.slice(0,n).filter(x=>x===k).length)){ks.forEach(k=>c[k]--);go(i,m+dm,p+dp,pair+dj);ks.forEach(k=>c[k]++)}};
  take([i,i,i],1,0,0);if(seq(i))take([i,i+1,i+2],1,0,0);
  if(!pair)take([i,i],0,0,1);
  if(m+p<4){take([i,i],0,1,0);if(i<27&&i%9<8)take([i,i+1],0,1,0);if(seq(i))take([i,i+2],0,1,0)}
  const n=c[i];c[i]=0;go(i+1,m,p,pair);c[i]=n};
 go(0,0,0,0);
 const pairs=c.filter(n=>n>1).length,kinds=c.filter(n=>n).length;
 const y=[0,8,9,17,18,26,27,28,29,30,31,32,33];
 return Math.min(best,6-pairs+Math.max(0,7-kinds),13-y.filter(i=>c[i]).length-(y.some(i=>c[i]>1)?1:0))}
function analyze(h){const sh=shanten(h),w=[];let n=0;
 for(const t of ALL){const have=h.filter(x=>x===t).length;if(have<4&&shanten([...h,t])<sh){n+=4-have;if(sh===0)w.push(t)}}
 return{sh,n,w}}

class Room{
 // seats: [{id,name,bot,ws}]
 constructor(seats,bet,onEnd){Object.assign(this,{seats,bet,onEnd,scores:[25000,25000,25000,25000],sticks:0,log:[],pending:null,s:null})}
 view(i){const s=this.s;return{type:'state',you:i,names:this.seats.map(p=>p.name),scores:this.scores,hand:s.hands[i],rivers:s.rivers,riichi:s.riichi,dora:s.ind,left:s.wall.length,turn:s.turn,round:s.round+1,log:this.log.slice(-4)}}
 send(i,m){const w=this.seats[i].ws;if(w&&w.readyState===1)w.send(JSON.stringify(m))}
 sync(){this.seats.forEach((p,i)=>this.send(i,this.view(i)))}
 ask(i,opts,def){return new Promise(res=>{
  const done=a=>{clearTimeout(timer);this.pending=null;res(a)};
  const timer=setTimeout(()=>done(def),20000);
  this.pending={i,opts,done};this.send(i,{type:'ask',...opts})})}
 reply(i,m){const p=this.pending;if(!p||p.i!==i)return;const o=p.opts;
  if((m.action==='tsumo'||m.action==='ron')&&o[m.action])return p.done(m);
  if(m.action==='pass'&&o.ron)return p.done(m);
  if(m.action==='discard'&&o.discard?.includes(m.tile))return p.done(m);
  if(m.action==='riichi'&&o.riichi?.includes(m.tile))p.done(m)}
 win(i,hand,ronTile){const s=this.s,wind=(i-s.dealer+4)%4+1;
  if(shanten(ronTile?[...hand,ronTile]:hand)!==-1)return null;
  const ind=s.ind,n=+ind[0],max=ind[1]!=='z'?9:n<5?4:7,dora=(n===max?(ind[1]==='z'&&n>4?5:1):n+1)+ind[1];
  let f=(s.riichi[i]?'r':'')+(s.ippatsu[i]?'i':'')+(s.wall.length===0?'h':'')+'1'+wind;
  const r=calc(hand,(ronTile?'+'+ronTile:'')+'+d'+dora+'+'+f);
  return r.isAgari&&Object.keys(r.yaku).some(k=>!k.includes('ドラ'))?r:null}
 pay(w,r,from){const d=this.s.dealer;
  if(from!=null){this.scores[from]-=r.ten;this.scores[w]+=r.ten}
  else{let k=1;for(let i=0;i<4;i++){if(i===w)continue;const p=w===d?r.oya[0]:i===d?r.ko[0]:r.ko[k++];this.scores[i]-=p;this.scores[w]+=p}}
  this.scores[w]+=this.sticks*1000;this.sticks=0;
  this.log.push(`${this.seats[w].name} ${from==null?'ツモ':'ロン'} ${Object.keys(r.yaku).join('・')} ${r.ten}点`)}
 async hand(round){
  const wall=[];for(const t of ['m','p','s','z'])for(let n=1;n<=(t==='z'?7:9);n++)for(let k=0;k<4;k++)wall.push(n+t);
  const {randomInt}=require('crypto');for(let i=wall.length-1;i>0;i--){const j=randomInt(i+1);[wall[i],wall[j]]=[wall[j],wall[i]]}
  const dead=wall.splice(0,14),four=v=>[v,v,v,v];
  const s=this.s={round,dealer:round,turn:round,wall,ind:dead[0],hands:[0,1,2,3].map(()=>sort(wall.splice(0,13))),rivers:[[],[],[],[]],riichi:four(false),ippatsu:four(false),missed:four(false)};
  while(wall.length){
   const i=s.turn,p=this.seats[i],drawn=wall.pop(),full=[...s.hands[i],drawn];s.hands[i]=full;this.sync();
   const w=this.win(i,full);let tile=drawn,declare=false;
   const can=!s.riichi[i]&&this.scores[i]>=1000&&wall.length>=4?[...new Set(full)].filter(t=>shanten(without(full,t))===0):[];
   if(p.bot){await sleep(600);if(w)return this.pay(i,w);
    if(!s.riichi[i]){let best=[99,0];const c=[...new Set(full)].map(t=>[t,shanten(without(full,t))]),min=Math.min(...c.map(x=>x[1]));for(const [t,sh] of c){if(sh>min)continue;const a=analyze(without(full,t));if(a.sh<best[0]||(a.sh===best[0]&&a.n>best[1])){best=[a.sh,a.n];tile=t}}declare=can.includes(tile)}}
   else{const a=await this.ask(i,{tsumo:!!w,riichi:can,discard:s.riichi[i]?[drawn]:full,drawn},{action:'discard',tile:drawn});
    if(a.action==='tsumo')return this.pay(i,w);tile=a.tile;declare=a.action==='riichi'}
   s.hands[i]=sort(without(full,tile));s.rivers[i].push(tile);s.ippatsu[i]=false;
   if(!s.riichi[i])s.missed[i]=false;
   this.sync();
   for(let d=1;d<4;d++){const j=(i+d)%4,h=s.hands[j],waits=analyze(h).w;
    if(!waits.includes(tile)||s.missed[j]||s.rivers[j].some(t=>waits.includes(t)))continue;
    const r=this.win(j,h,tile);
    if(r&&(this.seats[j].bot||(await this.ask(j,{ron:true,tile},{action:'pass'})).action==='ron'))return this.pay(j,r,i);
    s.missed[j]=true}
   if(declare){s.riichi[i]=true;s.ippatsu[i]=true;this.scores[i]-=1000;this.sticks++}
   s.turn=(i+1)%4}
  const ten=s.hands.map(h=>shanten(h)===0),n=ten.filter(Boolean).length;
  if(n&&n<4)ten.forEach((t,i)=>this.scores[i]+=t?3000/n:-3000/(4-n));
  this.log.push(`流局(テンパイ${n}人)`)}
 async play(){
  try{for(let r=0;r<4&&this.scores.every(x=>x>=0);r++){await this.hand(r);this.sync();await sleep(3000)}
   await this.onEnd(this,false)}
  catch(e){console.error(e);await this.onEnd(this,true)}}
}
module.exports={Room};
