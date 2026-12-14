const RED='#c4143c',NAVY='#141a3c',BLUE='#1f4f9c',GREEN='#12875a',cache={};
export function tileCanvas(t){
 if(cache[t])return cache[t];
 const c=cache[t]=document.createElement('canvas');c.width=128;c.height=180;const g=c.getContext('2d');
 g.fillStyle='#fff';g.fillRect(0,0,128,180);g.strokeStyle='#d5d2cc';g.lineWidth=5;g.strokeRect(5,5,118,170);g.textAlign='center';g.textBaseline='middle';
 const red=t[0]==='0',n=red?5:+t[0],s=t[1],col=x=>red?RED:x;
 const text=(v,y,size,color)=>{g.fillStyle=color;g.font=`900 ${size}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif`;g.fillText(v,64,y)};
 const disc=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
 const pin=(x,y,r,color)=>{disc(x,y,r,color);for(let k=0;k<8;k++)disc(x+Math.cos(k*.785)*r*.68,y+Math.sin(k*.785)*r*.68,r*.13,'#fff');disc(x,y,r*.32,'#fff');disc(x,y,r*.18,color)};
 const bar=(x,y,color,h=44,a=0)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=color;g.fillRect(-8,-h/2,16,h);for(const d of [-h/2,0,h/2-5])g.fillRect(-11,d,22,5);g.fillStyle='#fff';g.fillRect(-1.5,-h/2+7,3,h-14);g.restore()};
 if(s==='z'){
  if(n===5){g.strokeStyle=BLUE;g.lineWidth=6;g.strokeRect(22,26,84,128);g.lineWidth=2;g.strokeRect(32,36,64,108);for(const x of [22,106])for(const y of [26,154])disc(x,y,8,BLUE)}
  else text('東南西北　發中'[n-1],94,100,n===7?RED:n===6?'#0f5c3a':'#111')}
 else if(s==='m'){text('一二三四伍六七八九'[n-1],50,70,col(NAVY));text('萬',130,76,RED)}
 else if(s==='p'){
  if(n===1){pin(64,90,48,BLUE);disc(64,90,26,'#fff');pin(64,90,22,RED)}
  else{const L=36,M=64,R=92;
   const p={2:[[M,52],[M,128]],3:[[34,44],[M,90],[94,136]],4:[[L,50],[R,50],[L,130],[R,130]],5:[[L,44],[R,44],[M,90],[L,136],[R,136]],6:[[L,42],[R,42],[L,96],[R,96],[L,140],[R,140]],
    7:[[30,32],[M,50],[98,68],[L,108],[R,108],[L,148],[R,148]],8:[[L,33],[R,33],[L,71],[R,71],[L,109],[R,109],[L,147],[R,147]],9:[]}[n];
   if(n===9)for(const y of [44,90,136])for(const x of [30,M,98])p.push([x,y]);
   p.forEach(([x,y],i)=>pin(x,y,n<4?22:n<6?20:n===9?16:n===8?17:n===7&&i<3?14:18,col((n===3&&i===1)||(n===5&&i===2)||(n===6&&i<2)||(n===7&&i<3)||(n===9&&i>2&&i<6)?RED:BLUE)))}}
 else if(n===1){for(let k=-4;k<=4;k++){const x=64+Math.sin(k*.36)*46,y=88-Math.cos(k*.36)*56;bar((x+64)/2,(y+100)/2,GREEN,44,k*.36);disc(x,y,11,GREEN);disc(x,y,4,'#fff')}
  g.fillStyle=GREEN;g.beginPath();g.ellipse(64,112,19,28,0,0,7);g.fill();disc(64,80,13,GREEN);disc(68,77,3,'#fff');disc(80,84,5,RED);g.strokeStyle=RED;g.lineWidth=5;g.beginPath();g.moveTo(56,138);g.lineTo(48,164);g.moveTo(72,138);g.lineTo(80,164);g.stroke()}
 else if(n===8){for(const [y,d] of [[50,1],[130,-1]]){bar(24,y,col(GREEN),62);bar(104,y,col(GREEN),62);bar(48,y,col(GREEN),62,-.65*d);bar(80,y,col(GREEN),62,.65*d)}}
 else{const p={2:[[64,50],[64,130]],3:[[64,50],[40,130],[88,130]],4:[[38,50],[90,50],[38,130],[90,130]],5:[[32,48],[96,48],[64,90],[32,132],[96,132]],6:[],7:[[64,36]],9:[]}[n];
  if(n===6)for(const y of [50,130])for(const x of [32,64,96])p.push([x,y]);
  if(n===7)for(const y of [96,146])for(const x of [32,64,96])p.push([x,y]);
  if(n===9)for(const y of [40,90,140])for(const x of [32,64,96])p.push([x,y]);
  p.forEach(([x,y],i)=>bar(x,y,col((n===5&&i===2)||(n===7&&i===0)||(n===9&&i%3===1)?RED:GREEN),n===7||n===9?40:54))}
 return c}
