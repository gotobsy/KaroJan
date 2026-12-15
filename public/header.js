document.currentScript.insertAdjacentHTML('beforebegin','<header><div class="top"><a class="logo" href="/">かろ雀</a><span id="me"><a href="/login">Discordでログイン</a></span></div><nav>'+[['/','ホーム'],['/tutorial.html','チュートリアル'],['/howto.html','🔰麻雀のやり方'],['/glossary.html','用語図鑑'],['/rules.html','ルール・役'],['/ranking.html','ランキング']].map(([u,n])=>`<a href="${u}">${n}</a>`).join('')+'</nav></header>');
document.write('<script src="/tier.js"><\/script><script src="/audio.js"><\/script>');
function showMe(u){const s=document.getElementById('me');s.textContent='';
 const img=new Image();img.src=u.avatar;img.className='icon';const out=document.createElement('a');out.href='/logout';out.textContent='ログアウト';
 s.append(img,` ${u.name} `,tierBadge(u.rating,u.plays),` ${u.coins}コイン `,out);if(u.admin){const a=document.createElement('a');a.href='/admin.html';a.textContent=' 管理';s.append(a)}}
addEventListener('DOMContentLoaded',()=>fetch('/api/me').then(async r=>{if(r.ok)showMe(await r.json())}));
