// BGMと効果音。音声ファイルは使わず、ブラウザ内で合成する
(()=>{
const KEY='karo-sound',cfg={bgm:true,bgmVol:40,se:true,seVol:70};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(KEY)))}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch{}};
let ac,bgmGain,seGain,next=0,step=0,noise;
// ゲーム中のBGM。public/game-bgm.mp3 がなければ、いつもの曲を流し続ける
const game=new Audio('/game-bgm.mp3');game.loop=true;game.preload='auto';
let noFile=false,wasPlaying=false;
game.onerror=()=>noFile=true;
const useFile=()=>!noFile&&document.body?.classList.contains('playing');
function gameBgm(){
 if(!ac)return;const on=useFile();
 if(on&&!wasPlaying)game.currentTime=0; // 対局のたびに曲の頭から
 wasPlaying=on;
 if(on&&cfg.bgm&&!document.hidden){if(game.paused)game.play().catch(()=>{})}else game.pause()}
try{step=+sessionStorage.getItem('karo-step')||0}catch{}
const volume=()=>{if(!ac)return;bgmGain.gain.value=cfg.bgm?cfg.bgmVol/100*.6:0;seGain.gain.value=cfg.se?cfg.seVol/100:0};

// 琴のような弦の音(Karplus-Strong法)
const strings={};
function pluck(midi,at,vol){
 let buf=strings[midi];
 if(!buf){const rate=ac.sampleRate,n=Math.round(rate/(440*2**((midi-69)/12)));
  buf=strings[midi]=ac.createBuffer(1,rate*2,rate);const d=buf.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=i<n?Math.random()*2-1:(d[i-n]+d[i-n+1])*.498}
 const s=ac.createBufferSource(),g=ac.createGain();s.buffer=buf;g.gain.value=vol;s.connect(g).connect(bgmGain);s.start(at)}

// 曲:8音×8小節のループ。0は休み。数字はMIDIの音の高さ
const MELODY=[74,0,76,79,81,0,79,0, 76,0,74,0,71,0,0,0, 74,76,79,0,83,0,81,0, 79,0,76,0,81,0,0,0,
 86,0,83,81,79,0,81,0, 83,0,81,79,76,0,0,0, 74,0,79,0,76,74,71,0, 74,0,0,0,0,0,0,0];
const BASS=[50,55,50,57,55,52,55,50];
function schedule(){
 if(!cfg.bgm||ac.state!=='running'||useFile())return;
 if(next<ac.currentTime)next=ac.currentTime+.05;
 while(next<ac.currentTime+1.5){
  const i=step%MELODY.length;
  if(MELODY[i])pluck(MELODY[i],next,.35);
  if(i%8===0)pluck(BASS[i/8],next,.45);
  if(i%8===4)pluck(BASS[(i-4)/8]+7,next,.25);
  step++;next+=.36}
 try{sessionStorage.setItem('karo-step',step%MELODY.length)}catch{}}

// 牌を置くような「コツッ」という音
function click(){
 if(!ac||!cfg.se)return;
 const t=ac.currentTime;
 if(!noise){noise=ac.createBuffer(1,ac.sampleRate*.05,ac.sampleRate);const d=noise.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**4}
 const n=ac.createBufferSource(),f=ac.createBiquadFilter(),o=ac.createOscillator(),g=ac.createGain();
 n.buffer=noise;f.type='bandpass';f.frequency.value=2600;n.connect(f).connect(seGain);n.start(t);
 o.frequency.setValueAtTime(1300,t);o.frequency.exponentialRampToValueAtTime(600,t+.07);
 g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+.08);o.connect(g).connect(seGain);o.start(t);o.stop(t+.09)}

// ブラウザの制限で、音は最初の操作のあとに鳴り始める
function start(){
 if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  ac=new C();bgmGain=ac.createGain();seGain=ac.createGain();bgmGain.connect(ac.destination);seGain.connect(ac.destination);
  ac.createMediaElementSource(game).connect(bgmGain);
  volume();setInterval(()=>{gameBgm();schedule()},200)}
 if(ac.state!=='running'&&!document.hidden)ac.resume().then(schedule)}
for(const e of ['pointerdown','touchend','keydown','click'])addEventListener(e,start,true);
document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend():ac.resume();gameBgm()});

// ボタンの効果音。ゲーム中は中断(退出)ボタンだけ鳴らす
addEventListener('click',e=>{
 const b=e.target.closest?.('button,.big');if(!b)return;
 if(document.body.classList.contains('playing')&&b.id!=='quit')return;
 click();
 // ページ移動するボタンは、音が切れないよう少し待ってから移動
 if(b.tagName==='A'&&cfg.se&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();setTimeout(()=>location.href=b.href,120)}
},true);

// 右下の設定ボタン(ゲーム中は右上の時計の左へ移動)
addEventListener('DOMContentLoaded',()=>{
 const box=document.createElement('div');box.id='snd';
 const row=(on,vol,label)=>`<div><label><input type="checkbox" data-k="${on}">${label}</label><input type="range" min="0" max="100" data-k="${vol}" aria-label="${label}の音量"></div>`;
 box.innerHTML=`<div id="snd-panel" hidden>${row('bgm','bgmVol','BGM')}${row('se','seVol','効果音')}</div><button type="button" id="snd-open" aria-label="音の設定" aria-expanded="false">⚙️</button>`;
 document.body.append(box);
 const panel=box.querySelector('#snd-panel'),open=box.querySelector('#snd-open');
 const show=v=>{panel.hidden=!v;open.setAttribute('aria-expanded',v)};
 open.onclick=()=>show(panel.hidden);
 addEventListener('pointerdown',e=>{if(!box.contains(e.target))show(false)});
 for(const i of box.querySelectorAll('input')){const k=i.dataset.k,check=i.type==='checkbox';
  check?i.checked=cfg[k]:i.value=cfg[k];
  i.oninput=()=>{cfg[k]=check?i.checked:+i.value;save();start();volume();gameBgm()};
  if(k.startsWith('se'))i.onchange=()=>{if(!document.body.classList.contains('playing'))click()}}
 start();
});
})();
