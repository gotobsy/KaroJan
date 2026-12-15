import {tileCanvas} from './tiles.js';
const num=['いー','りゃん','さん','すー','うー','ろー','ちー','ぱー','きゅー'];
export const yomi=t=>t[1]==='z'?['とん','なん','しゃー','ぺー','はく','はつ','ちゅん'][t[0]-1]:num[(+t[0]||5)-1]+{m:'わん',p:'ぴん',s:'そう'}[t[1]];
export function tile(t,label){const f=document.createElement('figure');f.className='tl';const i=new Image();i.src=tileCanvas(t).toDataURL();i.alt=yomi(t);f.append(i);if(label){const c=document.createElement('figcaption');c.textContent=yomi(t);f.append(c)}return f}
for(const p of document.querySelectorAll('[data-t]'))for(const t of p.dataset.t.match(/\d[mpsz]|\|/g))p.append(t==='|'?' ':tile(t,p.hasAttribute('data-y')));
