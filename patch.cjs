// riichiはevalを使うがCloudflareでは禁止されているので置き換える
const fs=require('fs'),f=require.resolve('riichi');
fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace(/eval\((this\.tmpResult\.(oya|ko))\.join\('\+'\)\)/g,'$1.reduce((a,b)=>a+b,0)'));
