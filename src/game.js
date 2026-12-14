const Riichi=require('riichi'),{randomInt}=require('crypto');
const norm=t=>t[0]==='0'?'5'+t[1]:t,idx=t=>'mpsz'.indexOf(t[1])*9+ +norm(t)[0]-1;
const sort=h=>h.sort((a,b)=>idx(a)-idx(b));
const without=(h,...ts)=>{const a=[...h];for(const t of ts)a.splice(a.indexOf(t),1);return a};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// k=副露数
function shanten(h,k=0){const c=Array(34).fill(0);for(const t of h)c[idx(t)]++;let best=8;
 const go=(i,m,p,pair)=>{while(i<34&&!c[i])i++;
  if(i===34){best=Math.min(best,8-2*m-Math.min(p,4-m)-pair);return}
  const take=(ks,dm,dp,dj)=>{let ok=true;for(const x of ks)if(--c[x]<0)ok=false;if(ok)go(i,m+dm,p+dp,pair+dj);for(const x of ks)c[x]++};
  const run=i<27&&i%9<7;take([i,i,i],1,0,0);if(run)take([i,i+1,i+2],1,0,0);
  if(!pair)take([i,i],0,0,1);
  if(m+p<4){take([i,i],0,1,0);if(i<27&&i%9<8)take([i,i+1],0,1,0);if(run)take([i,i+2],0,1,0)}
  const n=c[i];c[i]=0;go(i+1,m,p,pair);c[i]=n};
 go(0,k,0,0);if(k)return best;
 const y=[0,8,9,17,18,26,27,28,29,30,31,32,33];
 return Math.min(best,6-c.filter(n=>n>1).length+Math.max(0,7-c.filter(n=>n).length),13-y.filter(i=>c[i]).length-(y.some(i=>c[i]>1)?1:0))}
const ALL=[...'mps'].flatMap(t=>[1,2,3,4,5,6,7,8,9].map(n=>n+t)).concat([1,2,3,4,5,6,7].map(n=>n+'z'));
const waits=(h,k)=>shanten(h,k)?[]:ALL.filter(t=>h.filter(x=>norm(x)===t).length<4&&shanten([...h,t],k)<0);

class Room{
 constructor(seats,{bet=0,stake=0,half=false},onEnd){const n=seats.length;
  Object.assign(this,{seats,n,bet,stake,half,onEnd,scores:Array(n).fill(25000),fromBot:Array(n).fill(0),sticks:[],honba:0,log:[],pending:null,s:null})}
 view(i,extra){const s=this.s;return{type:'state',you:i,av:this.seats.map(p=>p.auto||p.bot?null:p.avatar),names:this.seats.map(p=>p.name),scores:this.scores,
  hand:s.hands[i],counts:s.hands.map(h=>h.length),melds:s.melds,rivers:s.rivers,riichi:s.riichi,dora:s.dead.slice(0,s.kans+1),left:s.wall.length,turn:s.turn,dealer:s.dealer,
  label:(s.round<this.n?'東':'南')+(s.round%this.n+1)+'局 '+this.honba+'本場',log:this.log.slice(-3),...extra}}
 send(i,m){const w=this.seats[i].ws;if(w&&w.readyState===1)w.send(JSON.stringify(m))}
 sync(extra){this.seats.forEach((p,i)=>this.send(i,this.view(i,extra)))}
 move(i,from,to){const h=this.s?.hands[i];if(!h||![from,to].every(x=>Number.isInteger(x)&&x>=0&&x<h.length))return;
  h.splice(to,0,...h.splice(from,1));this.seats[i].manual=true;this.sync({keep:true,moved:{i,to}})}
 ask(i,opts){if(this.seats[i].auto||this.seats[i].bot)return Promise.resolve({action:'pass'});
  return new Promise(res=>{const done=a=>{clearTimeout(timer);this.pending=null;res(a)};
   const timer=setTimeout(()=>done({action:'pass'}),40000);opts.until=Date.now()+40000;
   this.pending={i,opts,done};this.send(i,{type:'ask',...opts,ms:40000})})}
 reply(i,m){const p=this.pending;if(!p||p.i!==i)return;const o=p.opts,a=m.action;
  if(a==='pass'||(['tsumo','ron','pon','minkan'].includes(a)&&o[a])||(['discard','riichi','kan'].includes(a)&&o[a]?.includes(m.tile))||(a==='chi'&&o.chi?.[m.k]))p.done(m)}
 win(i,ronTile,rinshan){const s=this.s,n=this.n,h=s.hands[i],melds=s.melds[i];
  if(shanten(ronTile?[...h,ronTile]:h,melds.length)>=0)return null;
  const next=t=>{const v=+norm(t)[0];if(t[1]==='z')return(v===4?1:v===7?5:v+1)+'z';return v%9+1+t[1]};
  const ind=s.dead.slice(0,s.kans+1);if(s.riichi[i])ind.push(...s.dead.slice(5,6+s.kans));
  const f=(s.riichi[i]?'r':'')+(s.ippatsu[i]?'i':'')+(rinshan?'k':!s.wall.length?'h':'')+(s.round<n?1:2)+((i-s.dealer+n)%n+1);
  const str=h.join('')+(ronTile?'+'+ronTile:'')+melds.map(m=>'+'+(m.open?m.t:m.t.slice(1,3)).join('')).join('')+'+d'+ind.map(next).join('')+'+'+f;
  const r=new Riichi(str).calc();
  return r.isAgari&&Object.keys(r.yaku).some(k=>!k.includes('ドラ'))?r:null}
 pay(from,to,v){this.scores[from]-=v;this.scores[to]+=v;if(this.seats[from].bot)this.fromBot[to]+=v}
 agari(w,r,from){const d=this.s.dealer,h=this.honba;
  this.seats.forEach((_,i)=>this.send(i,{type:'win',title:from==null?'ツモ':'ロン',text:`${this.seats[w].name} ${Object.keys(r.yaku).join('・')} ${r.ten}点`}));
  if(from!=null)this.pay(from,w,r.ten+300*h);
  else{let k=1;for(let i=0;i<this.n;i++)if(i!==w)this.pay(i,w,(w===d?r.oya[0]:i===d?r.ko[0]:r.ko[k++])+100*h)}
  for(const o of this.sticks){this.scores[w]+=1000;if(this.seats[o].bot)this.fromBot[w]+=1000}
  this.sticks=[];this.log.push(`${this.seats[w].name} ${from==null?'ツモ':'ロン'} ${Object.keys(r.yaku).join('・')} ${r.ten}点`);return w===d}
 // 戻り値 true=連荘
 // level 0:よわい 1:ふつう 2:つよい
 think(i,full,k,can){const s=this.s,lv=this.seats[i].level??1,pick=t=>({action:can.includes(t)?'riichi':'discard',tile:t});
  if(lv===0&&Math.random()<.35)return{action:'discard',tile:full[randomInt(full.length)]};
  const c=[...new Set(full)].map(t=>[t,shanten(without(full,t),k)]),min=Math.min(...c.map(x=>x[1]));
  if(lv===0)return pick(c.find(x=>x[1]===min)[0]);
  const seen=[...full,...s.rivers.flat(),...s.melds.flat().flatMap(m=>m.t),...s.dead.slice(0,s.kans+1)].map(norm);
  if(lv===2&&min>0){const th=s.rivers.filter((_,j)=>j!==i&&s.riichi[j]).map(r=>r.map(norm));
   if(th.length){const safe=full.find(t=>th.every(r=>r.includes(norm(t))))??full.find(t=>t[1]==='z'&&seen.filter(x=>x===t).length>2);if(safe)return{action:'discard',tile:safe}}}
  let top=-1,tile;
  for(const [t,sh] of c){if(sh>min)continue;const h=without(full,t);
   const u=ALL.filter(x=>shanten([...h,x],k)<sh).reduce((a,x)=>a+(lv===2?Math.max(0,4-seen.filter(y=>y===x).length):1),0)-(t[0]==='0'?.5:0);
   if(u>top){top=u;tile=t}}
  return pick(tile)}
 async hand(round){const n=this.n;
  const wall=[];for(const t of 'mpsz')for(let v=1;v<=(t==='z'?7:9);v++){for(let k=0;k<4;k++)wall.push((v===5&&!k&&t!=='z'?0:v)+t)}
  for(let i=wall.length-1;i>0;i--){const j=randomInt(i+1);[wall[i],wall[j]]=[wall[j],wall[i]]}
  const each=v=>Array.from({length:n},v),dealer=round%n;
  const s=this.s={round,dealer,turn:dealer,wall,dead:wall.splice(0,14),kans:0,hands:each(()=>sort(wall.splice(0,13))),melds:each(()=>[]),rivers:each(()=>[]),riichi:each(()=>false),ippatsu:each(()=>false),missed:each(()=>false)};
  let draw=true,rinshan=false;
  while(!this.dead){
   const i=s.turn,p=this.seats[i],auto=()=>p.bot||p.auto,melds=s.melds[i];let drawn=null;
   if(draw){if(!wall.length)break;if(rinshan){drawn=s.dead[9+s.kans];wall.shift()}else drawn=wall.pop();s.hands[i].push(drawn)}
   this.sync();let full=s.hands[i];const k=melds.length;
   const w=draw?this.win(i,null,rinshan):null;
   const can=!s.riichi[i]&&draw&&melds.every(m=>!m.open)&&this.scores[i]>=1000&&wall.length>=n?[...new Set(full)].filter(t=>shanten(without(full,t),k)===0):[];
   const kan=draw&&!s.riichi[i]&&s.kans<4&&wall.length?[...new Set(full)].filter(t=>full.filter(x=>norm(x)===norm(t)).length===4||melds.some(m=>m.pon===norm(t))):[];
   let a={action:'pass'};
   if(!auto())a=await this.ask(i,{tsumo:!!w,riichi:can,kan,discard:s.riichi[i]?[drawn]:[...full]});
   if(auto()){await sleep(600);a=w?{action:'tsumo'}:s.riichi[i]?{action:'discard',tile:drawn}:this.think(i,full,k,can)}
   if(a.action==='tsumo'&&w)return this.agari(i,w);
   full=s.hands[i];
   if(a.action==='kan'){const t=norm(a.tile),pon=melds.find(m=>m.pon===t);
    if(pon){pon.t.push(a.tile);pon.pon=null;s.hands[i]=without(full,a.tile)}
    else{const q=full.filter(x=>norm(x)===t);s.hands[i]=without(full,...q);melds.push({t:q,open:false})}
    if(!p.manual)sort(s.hands[i]);s.kans++;s.ippatsu.fill(false);draw=rinshan=true;continue}
   const tile=a.tile??drawn??full[full.length-1],declare=a.action==='riichi';
   s.hands[i]=without(full,tile);if(!p.manual)sort(s.hands[i]);s.rivers[i].push(tile);s.ippatsu[i]=false;rinshan=false;
   if(!s.riichi[i])s.missed[i]=false;this.sync();
   const others=[...Array(n-1).keys()].map(d=>(i+d+1)%n),t=norm(tile);
   for(const j of others){const wt=waits(s.hands[j],s.melds[j].length);
    if(!wt.includes(t)||s.missed[j]||s.rivers[j].some(x=>wt.includes(norm(x))))continue;
    const r=this.win(j,tile);
    if(r&&(this.seats[j].bot||this.seats[j].auto||(await this.ask(j,{ron:true,tile,from:this.seats[i].name})).action==='ron'))return this.agari(j,r,i);
    s.missed[j]=true}
   if(declare){s.riichi[i]=s.ippatsu[i]=true;this.scores[i]-=1000;this.sticks.push(i)}
   let called=false;
   if(wall.length)for(const pass of ['pon','chi']){for(const j of others){
     if(called||s.riichi[j])continue;const h=s.hands[j],q=this.seats[j],same=h.filter(x=>norm(x)===t),o={tile,from:this.seats[i].name};
     if(pass==='pon'){if(same.length>1)o.pon=true;if(same.length>2&&s.kans<4)o.minkan=true}
     else if(j===others[0]&&t[1]!=='z'){const v=+t[0],find=x=>h.find(y=>y[1]===t[1]&&+norm(y)[0]===x);
      o.chi=[[v-2,v-1],[v-1,v+1],[v+1,v+2]].map(c=>c.map(find)).filter(c=>c[0]&&c[1])}
     if(!o.pon&&!o.chi?.length)continue;
     const yakuhai=t[1]==='z'&&(+t[0]>4||+t[0]===(j-s.dealer+n)%n+1||+t[0]===(s.round<n?1:2));
     const c=q.bot||q.auto?{action:o.pon&&yakuhai&&q.level!==0?'pon':'pass'}:await this.ask(j,o);
     if(c.action==='pass')continue;
     const use=c.action==='chi'?o.chi[c.k]:same.slice(0,c.action==='minkan'?3:2);
     s.hands[j]=without(s.hands[j],...use);s.melds[j].push({t:sort([...use,tile]),open:true,pon:c.action==='pon'?t:null});
     s.rivers[i].pop();s.ippatsu.fill(false);s.turn=j;called=true;
     if(c.action==='minkan'){s.kans++;draw=rinshan=true}else draw=false}}
   if(!called){s.turn=others[0];draw=true}}
  if(this.dead)return;
  const ten=s.hands.map((h,i)=>shanten(h,s.melds[i].length)===0),m=ten.filter(Boolean).length;
  if(m&&m<n){const v=Math.floor(1000*(n-1)/m/(n-m)/100)*100;ten.forEach((a,i)=>{if(!a)ten.forEach((b,j)=>{if(b)this.pay(i,j,v)})})}
  this.log.push(`流局(テンパイ${m}人)`);this.draw=true;return ten[s.dealer]}
 async play(){
  try{const last=this.n*(this.half?2:1);
   for(let r=0;r<last&&!this.dead&&this.scores.every(x=>x>=0);){this.draw=false;const keep=await this.hand(r);this.sync();await sleep(4000);
    this.honba=keep||this.draw?this.honba+1:0;if(!keep)r++}
   if(!this.dead)await this.onEnd(this,false)}
  catch(e){console.error(e);await this.onEnd(this,true)}}
}
module.exports={Room,shanten};
