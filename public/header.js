document.currentScript.insertAdjacentHTML('beforebegin','<header><a class="logo" href="/">かろ雀</a><nav><a href="/">ホーム</a><a href="/howto.html">🔰麻雀のやり方</a><a href="/rules.html">ルールと役</a><a href="/ranking.html">ランキング</a><span id="me"><a href="/login">Discordでログイン</a></span></nav></header>');
function showMe(u){const s=document.getElementById('me');s.textContent='';
 const img=new Image();img.src=u.avatar;img.className='icon';const out=document.createElement('a');out.href='/logout';out.textContent='ログアウト';
 s.append(img,` ${u.name} ${u.coins}コイン `,out);if(u.admin){const a=document.createElement('a');a.href='/admin.html';a.textContent=' 管理';s.append(a)}}
fetch('/api/me').then(async r=>{if(r.ok)showMe(await r.json())});
