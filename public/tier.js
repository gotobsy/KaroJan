// [名前, 必要レート, 必要プレイ数] 課金は関係なし
const TIERS=[['見習い',0,0],['五級',1450,3],['三級',1500,5],['一級',1530,10],['初段',1560,20],['二段',1600,30],['三段',1650,50],['四段',1700,70],['五段',1750,100],['雀豪',1820,150],['雀聖',1900,250],['雀神',2000,400]];
function tier(rating,plays){return TIERS.filter(t=>rating>=t[1]&&plays>=t[2]).pop()?.[0]??'見習い'}
// 階級ごとの色分け
function tierBadge(rating,plays){const name=tier(rating,plays),e=document.createElement('span');
 const group={'見習い':'novice','雀豪':'gou','雀聖':'sei','雀神':'shin'}[name]??(name.endsWith('級')?'kyu':'dan');
 e.className='tier tier-'+group;e.textContent=name;return e}
