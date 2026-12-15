import {DurableObject} from 'cloudflare:workers';
import crypto from 'node:crypto';
import game from './game.js';
const {Room}=game;

export default {fetch:(req,env)=>env.HUB.get(env.HUB.idFromName('main')).fetch(req)};

// 全対局とデータをこの1つのDurable Objectが持つ
export class Hub extends DurableObject{
 constructor(ctx,env){super(ctx,env);
  this.busy=new Map();this.queues=new Map();
  for(const t of ['users(id TEXT PRIMARY KEY,name TEXT,coins INTEGER DEFAULT 0,locked INTEGER DEFAULT 0,rating REAL DEFAULT 1500,charged INTEGER DEFAULT 0)',
   'orders(id TEXT PRIMARY KEY,uid TEXT,amount INTEGER,sid TEXT,status TEXT,at INTEGER)','matches(id INTEGER PRIMARY KEY,at INTEGER,bet INTEGER,result TEXT)',
   'adjustments(at INTEGER,admin TEXT,uid TEXT,delta INTEGER)','settings(k TEXT PRIMARY KEY,v INTEGER)'])this.q('CREATE TABLE IF NOT EXISTS '+t);
  for(const c of ['avatar TEXT','plays INTEGER DEFAULT 0'])try{this.q('ALTER TABLE users ADD COLUMN '+c)}catch{}
  this.q('UPDATE users SET coins=coins+locked,locked=0'); // 再起動で消えた対局の賭けを返す
  this.wait=this.q("SELECT v FROM settings WHERE k='wait'")[0]?.v??30}
 q(sql,...a){return this.ctx.storage.sql.exec(sql,...a).toArray()}

 async fetch(req){
  const url=new URL(req.url),E=this.env,base=url.origin,path=url.pathname;
  const cookies=Object.fromEntries((req.headers.get('Cookie')||'').split('; ').map(c=>c.split('=')));
  const sign=v=>crypto.createHmac('sha256',E.SESSION_SECRET).update(v).digest('base64url');
  const [id,exp,sig]=(cookies.sid||'').split('.');
  const uid=sig&&sig===sign(id+'.'+exp)&&+exp>Date.now()?id:null;
  const admins=(E.ADMIN_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
  const json=(d,status=200)=>Response.json(d,{status});
  const go=(to,n,v,age)=>new Response(null,{status:302,headers:{Location:to,...(n&&{'Set-Cookie':`${n}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${url.protocol==='https:'?'; Secure':''}`})}});
  try{
   if(!E.SESSION_SECRET)return json({error:'SESSION_SECRET が未設定です'},500);
   if(path==='/login'){const state=crypto.randomBytes(16).toString('hex');
    return go('https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:E.DISCORD_CLIENT_ID,redirect_uri:base+'/callback',response_type:'code',scope:'identify',state}),'st',state,600)}
   if(path==='/logout')return go('/','sid','',0);
   if(path==='/callback'){const code=url.searchParams.get('code'),state=url.searchParams.get('state');
    if(!code||!state||state!==cookies.st)return go('/');
    const t=await(await fetch('https://discord.com/api/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:E.DISCORD_CLIENT_ID,client_secret:E.DISCORD_CLIENT_SECRET,grant_type:'authorization_code',code,redirect_uri:base+'/callback'})})).json();
    const u=await(await fetch('https://discord.com/api/users/@me',{headers:{Authorization:'Bearer '+t.access_token}})).json();
    if(!u.id)return go('/');
    this.q('INSERT INTO users(id,name) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name',u.id,u.global_name||u.username);
    this.q('UPDATE users SET avatar=? WHERE id=?',u.avatar?`https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64`:`https://cdn.discordapp.com/embed/avatars/${(BigInt(u.id)>>22n)%6n}.png`,u.id);
    const v=u.id+'.'+(Date.now()+6048e5);return go('/','sid',v+'.'+sign(v),604800)}
   if(path==='/api/ranking'){const top=c=>this.q(`SELECT name,avatar,rating,plays,${c} v FROM users ORDER BY ${c} DESC LIMIT 20`);
    return json({課金:top('charged'),所持コイン:top('coins'),強さ:top('rating'),プレイ数:top('plays')})}
   if(!uid)return json({error:'Discordでログインしてください'},401);
   if(req.method==='POST'&&req.headers.get('Origin')!==base)return json({error:'不正な送信元'},403);

   if(path==='/ws'){
    const [u]=this.q('SELECT name,avatar FROM users WHERE id=?',uid);
    if(!u||req.headers.get('Origin')!==base||req.headers.get('Upgrade')!=='websocket')return new Response(null,{status:403});
    const [client,ws]=Object.values(new WebSocketPair());ws.accept();this.connect(ws,uid,u.name,u.avatar);
    return new Response(null,{status:101,webSocket:client})}
   if(path==='/api/me'){await this.settle(uid,base).catch(console.error);
    const [me]=this.q('SELECT * FROM users WHERE id=?',uid);
    if(!me?.avatar)return json({error:'もう一度ログインしてください'},401);
    return json({...me,admin:admins.includes(uid)})}
   if(path==='/api/charge'&&req.method==='POST'){const {amount}=await req.json();
    if(!Number.isInteger(amount)||amount<1||amount>1e6)return json({error:'金額は1〜1,000,000'},400);
    const oid='o:'+crypto.randomUUID();this.q("INSERT INTO orders(id,uid,amount,status,at) VALUES(?,?,?,'pending',?)",oid,uid,amount,Date.now());
    const d=await this.karopay('',{amount,description:'ゲーム内コイン(返金不可)',clientReferenceId:oid,successUrl:base+'/',cancelUrl:base+'/'},oid);
    if(!d.ok)return json({error:'KaroPay: '+d.error},502);
    this.q('UPDATE orders SET sid=? WHERE id=?',d.checkoutSession.id,oid);return json({url:d.url})}
   if(path==='/api/admin'){
    if(!admins.includes(uid))return json({error:'権限がありません'},403);
    if(req.method==='POST'){const {user,delta,seconds,action,id:mid}=await req.json();
     if(action){
      if(['user','all'].includes(action)&&(action==='all'?this.busy.size:this.busy.has(user)))return json({error:'対局中または待機中は削除できません'},400);
      const all=["DELETE FROM matches","DELETE FROM orders","DELETE FROM adjustments","DELETE FROM users"];
      const sql={coins:['UPDATE users SET coins=0 WHERE id=?',user],rating:['UPDATE users SET rating=1500 WHERE id=?',user],charged:['UPDATE users SET charged=0 WHERE id=?',user],user:['DELETE FROM users WHERE id=?',user],match:['DELETE FROM matches WHERE id=?',mid],
       matches:['DELETE FROM matches'],orders:["DELETE FROM orders WHERE status!='pending'"],ratings:['UPDATE users SET rating=1500'],allcoins:['UPDATE users SET coins=0']}[action];
      if(action==='all')this.ctx.storage.transactionSync(()=>all.forEach(s=>this.q(s)));
      else if(sql){this.q(...sql);if(action==='orders')this.q('UPDATE users SET charged=0')}
      return json({ok:true})}
     if(Number.isInteger(seconds)&&seconds>=0&&seconds<=600){this.wait=seconds;this.q("INSERT OR REPLACE INTO settings VALUES('wait',?)",seconds)}
     if(user&&Number.isInteger(delta)){
      if(!this.q('UPDATE users SET coins=coins+?1 WHERE id=?2 AND coins+?1>=0 RETURNING id',delta,user).length)return json({error:'ユーザーがいないか残高がマイナスになります'},400);
      this.q('INSERT INTO adjustments VALUES(?,?,?,?)',Date.now(),uid,user,delta)}
     return json({ok:true})}
    const who=url.searchParams.get('user');
    return json({wait:this.wait,total:this.q("SELECT COUNT(*) count,COALESCE(SUM(amount),0) sum FROM orders WHERE status='paid'")[0],
     daily:this.q("SELECT date(at/1000,'unixepoch','+9 hours') day,SUM(amount) sum FROM orders WHERE status='paid' GROUP BY day ORDER BY day DESC LIMIT 30"),
     users:this.q('SELECT id,name,coins,charged,rating FROM users ORDER BY charged DESC LIMIT 200'),
     matches:this.q('SELECT * FROM matches WHERE result LIKE ? ORDER BY id DESC LIMIT 50',who?`%"${who}"%`:'%')})}
   return new Response('Not found',{status:404});
  }catch(e){console.error(e);return json({error:'サーバーエラー'},500)}
 }

 async karopay(path,body,key){return(await fetch('https://karopay.karon.jp/api/checkout/sessions'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+this.env.KAROPAY_API_KEY,'Content-Type':'application/json',...(key&&{'Idempotency-Key':key})},body:body&&JSON.stringify(body)})).json()}
 async settle(uid){
  for(const o of this.q("SELECT * FROM orders WHERE uid=? AND status='pending' AND sid IS NOT NULL",uid)){
   const s=(await this.karopay('/'+encodeURIComponent(o.sid))).checkoutSession;if(!s)continue;
   if(s.status==='paid'&&s.amount===o.amount&&s.clientReferenceId===o.id)this.ctx.storage.transactionSync(()=>{
    if(this.q("UPDATE orders SET status='paid' WHERE id=? AND status='pending' RETURNING id",o.id).length)
     this.q('UPDATE users SET coins=coins+?1,charged=charged+?1 WHERE id=?2',o.amount,uid)});
   else if(['expired','canceled'].includes(s.status))this.q('UPDATE orders SET status=? WHERE id=?',s.status,o.id)}}

 // 対局
 end(room,failed){
  const all=room.seats.map((p,i)=>({p,i,score:room.scores[i]})).filter(h=>!h.p.bot).sort((a,b)=>!!a.p.left-!!b.p.left||b.score-a.score);
  const stay=all.filter(h=>!h.p.left),pot=all.reduce((a,h)=>a+h.p.bet,0);
  const pays=stay.map((h,k)=>failed?h.p.cost:(room.stake?Math.max(0,Math.round(h.score-room.fromBot[h.i])):0)+(all.length<2?h.p.bet:k?0:pot));
  // 全席との勝敗でレートを計算(Botは強さごとの固定値)
  const table=room.seats.map((p,i)=>({p,i,r:p.bot?[1300,1500,1700][p.level??1]:this.q('SELECT rating FROM users WHERE id=?',p.id)[0].rating})).sort((a,b)=>!!a.p.left-!!b.p.left||room.scores[b.i]-room.scores[a.i]);
  this.ctx.storage.transactionSync(()=>{
   stay.forEach((h,k)=>this.q('UPDATE users SET coins=coins+?,locked=locked-?,plays=plays+? WHERE id=?',pays[k],h.p.cost,failed?0:1,h.p.id));
   if(!failed){table.forEach((x,k)=>{if(x.p.bot)return;const d=table.reduce((a,o,j)=>k===j?a:a+10*((k<j?1:0)-1/(1+10**((o.r-x.r)/400))),0);this.q('UPDATE users SET rating=rating+? WHERE id=?',d,x.p.id)});
    this.q('INSERT INTO matches(at,bet,result) VALUES(?,?,?)',Date.now(),pot,JSON.stringify(room.seats.map((p,i)=>({id:p.id,name:p.name,score:room.scores[i]}))))}});
  stay.forEach((h,k)=>{this.busy.delete(h.p.id);room.send(h.i,{type:'end',failed,rank:k+1,payout:pays[k]})})}
 start(players,o){const seats=[...players];while(seats.length<o.n)seats.push({bot:true,name:'Bot'+seats.length,id:'bot',level:o.level??(Math.random()<.6?1:2)});
  for(let i=seats.length-1;i>0;i--){const j=crypto.randomInt(i+1);[seats[i],seats[j]]=[seats[j],seats[i]]}
  const room=new Room(seats,o,(r,f)=>this.end(r,f));players.forEach(p=>this.busy.set(p.id,{room,p}));room.play()}
 flush(key){const x=this.queues.get(key);if(!x)return;clearTimeout(x.timer);this.queues.delete(key);this.start(x.players,x.o)}
 join(p,m){
  if(this.busy.has(p.id))return;
  const pvp=m.mode==='pvp',bet=pvp?m.bet:0;if(!Number.isInteger(bet)||bet<0||bet>1e6)return;
  const o={n:4,half:!!m.half,stake:pvp?25000:0,level:pvp?undefined:[0,1,2].includes(m.level)?m.level:1},cost=pvp?1000+o.stake+bet:0;
  p.bet=bet;p.cost=cost;
  if(!this.q('UPDATE users SET coins=coins-?1,locked=locked+?1 WHERE id=?2 AND coins>=?1 RETURNING id',cost,p.id).length)return p.ws.send(JSON.stringify({type:'error',error:`コインが足りません(${cost}必要)`}));
  if(!pvp)return this.start([p],o);
  const key=String(o.half);let x=this.queues.get(key);
  if(!x){x={o,players:[],until:Date.now()+this.wait*1000,timer:setTimeout(()=>this.flush(key),this.wait*1000)};this.queues.set(key,x)}
  this.busy.set(p.id,{p,key});x.players.push(p);
  this.lobby(x);if(x.players.length===o.n)this.flush(key)}
 lobby(x){const d=JSON.stringify({type:'queue',ms:x.until-Date.now(),half:x.o.half,members:x.players.map(q=>({name:q.name,avatar:q.avatar,bet:q.bet}))});
  x.players.forEach(q=>{if(q.ws.readyState===1)q.ws.send(d)})}
 leave(id){
  const c=this.busy.get(id);if(!c)return;const {room,p}=c;
  p.ws.send(JSON.stringify({type:'left'}));this.busy.delete(id);
  if(!room){const x=this.queues.get(c.key);x.players=x.players.filter(q=>q!==p);if(!x.players.length){clearTimeout(x.timer);this.queues.delete(c.key)}else this.lobby(x);
   this.q('UPDATE users SET coins=coins+?1,locked=locked-?1 WHERE id=?2',p.cost,id);return}
  this.q('UPDATE users SET locked=locked-? WHERE id=?',p.cost,id);
  if(!room.stake)room.dead=true;
  Object.assign(p,{level:Math.random()<.4?1:2,auto:true,left:true,ws:null,name:'Bot(代打ち)'});
  if(room.pending?.i===room.seats.indexOf(p))room.pending.done({action:'pass'})}
 connect(ws,id,name,avatar){
  const b=this.busy.get(id);
  if(b){b.p.ws=ws;if(!b.room)this.lobby(this.queues.get(b.key));if(b.room?.s){const i=b.room.seats.indexOf(b.p);ws.send(JSON.stringify(b.room.view(i)));
   if(b.room.pending?.i===i)ws.send(JSON.stringify({type:'ask',...b.room.pending.opts,ms:b.room.pending.opts.until-Date.now()}))}}
  ws.addEventListener('message',e=>{try{const m=JSON.parse(e.data),c=this.busy.get(id);
   if(m.type==='join')this.join({id,name,ws,avatar},m);
   else if(m.type==='move'&&c?.room)c.room.move(c.room.seats.indexOf(c.p),m.from,m.to);
   else if(m.type==='leave')this.leave(id);
   else if(m.type==='act'&&c?.room)c.room.reply(c.room.seats.indexOf(c.p),m)}catch(err){console.error(err)}})}
}
