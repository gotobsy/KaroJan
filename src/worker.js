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
    const v=u.id+'.'+(Date.now()+6048e5);return go('/','sid',v+'.'+sign(v),604800)}
   if(path==='/api/ranking'){const top=c=>this.q(`SELECT name,${c} v FROM users ORDER BY ${c} DESC LIMIT 20`);
    return json({課金:top('charged'),所持コイン:top('coins'),強さ:top('rating')})}
   if(!uid)return json({error:'Discordでログインしてください'},401);
   if(req.method==='POST'&&req.headers.get('Origin')!==base)return json({error:'不正な送信元'},403);

   if(path==='/ws'){
    const [u]=this.q('SELECT name FROM users WHERE id=?',uid);
    if(!u||req.headers.get('Origin')!==base||req.headers.get('Upgrade')!=='websocket')return new Response(null,{status:403});
    const [client,ws]=Object.values(new WebSocketPair());ws.accept();this.connect(ws,uid,u.name);
    return new Response(null,{status:101,webSocket:client})}
   if(path==='/api/me'){await this.settle(uid,base).catch(console.error);
    return json({...this.q('SELECT * FROM users WHERE id=?',uid)[0],admin:admins.includes(uid)})}
   if(path==='/api/charge'&&req.method==='POST'){const {amount}=await req.json();
    if(!Number.isInteger(amount)||amount<1||amount>1e6)return json({error:'金額は1〜1,000,000'},400);
    const oid='o:'+crypto.randomUUID();this.q("INSERT INTO orders(id,uid,amount,status,at) VALUES(?,?,?,'pending',?)",oid,uid,amount,Date.now());
    const d=await this.karopay('',{amount,description:'ゲーム内コイン(返金不可)',clientReferenceId:oid,successUrl:base+'/',cancelUrl:base+'/'},oid);
    if(!d.ok)return json({error:'KaroPay: '+d.error},502);
    this.q('UPDATE orders SET sid=? WHERE id=?',d.checkoutSession.id,oid);return json({url:d.url})}
   if(path==='/api/admin'){
    if(!admins.includes(uid))return json({error:'権限がありません'},403);
    if(req.method==='POST'){const {user,delta,seconds}=await req.json();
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
  const humans=room.seats.map((p,i)=>({p,id:p.id,score:room.scores[i],seat:i})).filter(h=>!h.p.bot).sort((a,b)=>b.score-a.score);
  const n=humans.length,pot=room.bet*n,share={2:[1,0],3:[.7,.3,0],4:[.6,.3,.1,0]}[n];
  const pays=humans.map((h,i)=>failed||n<2?room.bet:Math.floor(pot*share[i]));
  if(!failed&&n>1)pays[0]+=pot-pays.reduce((a,b)=>a+b,0);
  const rates=humans.map(h=>this.q('SELECT rating FROM users WHERE id=?',h.id)[0].rating);
  this.ctx.storage.transactionSync(()=>{
   humans.forEach((h,i)=>{const d=failed?0:rates.reduce((a,r,j)=>i===j?a:a+16*((i<j?1:0)-1/(1+10**((r-rates[i])/400))),0);
    this.q('UPDATE users SET coins=coins+?,locked=locked-?,rating=rating+? WHERE id=?',pays[i],room.bet,d,h.id)});
   if(!failed)this.q('INSERT INTO matches(at,bet,result) VALUES(?,?,?)',Date.now(),room.bet,JSON.stringify(room.seats.map((p,i)=>({id:p.id,name:p.name,score:room.scores[i]}))))});
  humans.forEach((h,i)=>{this.busy.delete(h.id);room.send(h.seat,{type:'end',failed,rank:i+1,payout:pays[i]})})}
 start(players,bet){const seats=[...players];while(seats.length<4)seats.push({bot:true,name:'Bot'+seats.length,id:'bot'});
  seats.sort(()=>crypto.randomInt(3)-1);const room=new Room(seats,bet,(r,f)=>this.end(r,f));
  players.forEach(p=>this.busy.set(p.id,{room,p}));room.play()}
 flush(bet){const x=this.queues.get(bet);if(!x)return;clearTimeout(x.timer);this.queues.delete(bet);this.start(x.players,bet)}
 join(p,mode,bet){
  if(this.busy.has(p.id))return;
  if(mode==='bot')return this.start([p],0);
  if(![0,100,500,1000].includes(bet))return;
  if(!this.q('UPDATE users SET coins=coins-?1,locked=locked+?1 WHERE id=?2 AND coins>=?1 RETURNING id',bet,p.id).length)return p.ws.send(JSON.stringify({type:'error',error:'コインが足りません'}));
  this.busy.set(p.id,{p});
  let x=this.queues.get(bet);if(!x){x={players:[],timer:setTimeout(()=>this.flush(bet),this.wait*1000)};this.queues.set(bet,x)}
  x.players.push(p);x.players.forEach(o=>o.ws.send(JSON.stringify({type:'queue',count:x.players.length,wait:this.wait})));
  if(x.players.length===4)this.flush(bet)}
 connect(ws,id,name){
  const b=this.busy.get(id);
  if(b){b.p.ws=ws;if(b.room?.s){const i=b.room.seats.indexOf(b.p);ws.send(JSON.stringify(b.room.view(i)));
   if(b.room.pending?.i===i)ws.send(JSON.stringify({type:'ask',...b.room.pending.opts}))}}
  ws.addEventListener('message',e=>{try{const m=JSON.parse(e.data),c=this.busy.get(id);
   if(m.type==='join')this.join(c?.p||{id,name,ws},m.mode,m.bet);
   else if(m.type==='act'&&c?.room)c.room.reply(c.room.seats.indexOf(c.p),m)}catch(err){console.error(err)}})}
}
