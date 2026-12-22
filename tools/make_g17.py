import sys; sys.path.insert(0,'/home/claude/shell'); from build import build
css=r"""
.village{display:grid;grid-template-columns:auto repeat(var(--k),minmax(0,1fr));gap:6px;align-items:center}
.village .hd{font:700 15px var(--display);text-align:center;color:var(--muted)}
.village .house{display:flex;flex-direction:column;align-items:center;gap:2px}
.village .roof{width:0;height:0;border-left:22px solid transparent;border-right:22px solid transparent;border-bottom:16px solid var(--wall)}
.village .rl{font-size:14px;color:var(--muted);white-space:nowrap;padding-right:4px}
.pick{all:unset;cursor:pointer;min-height:54px;border-radius:12px;border:2px dashed var(--line2);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:13px;text-align:center;padding:4px 2px;background:var(--cell)}
.pick.set{border-style:solid;border-color:var(--line);background:var(--surface)}
.pick.dup{border-color:var(--warn)}
.pick.wrong{box-shadow:inset 0 0 0 3px var(--warn)}
.pick.hl{box-shadow:0 0 0 3px var(--accent)}
.pick .tok{width:28px;height:28px;font-size:13px}
.pick:focus-visible{outline:3px solid var(--accent)}
.time{font:700 15px var(--display)}
.menu{display:flex;flex-wrap:wrap;gap:6px;align-items:center;background:var(--sunk);border-radius:12px;padding:8px}
.menu button{font:inherit;font-size:14px;display:flex;align-items:center;gap:6px;min-height:44px;padding:4px 12px 4px 6px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}
.menu button .tok{width:26px;height:26px;font-size:12px}
.menu button.used{opacity:.45}
.clues{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.clues li{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:10px;background:var(--sunk);cursor:pointer;color:var(--ink);font-size:15px;line-height:1.5}
.clues li .no{color:var(--muted);font-variant-numeric:tabular-nums;min-width:1.4em}
.clues li.off{opacity:.45;text-decoration:line-through}
.clues .tok{display:inline-grid;width:22px;height:22px;font-size:11px;vertical-align:-5px;margin:0 2px}
"""
main=r"""
<div class="qhead"><h2 id="title"></h2><span id="meta"></span></div>
<div class="stage"><div class="village" id="village"></div></div>
<div class="menu" id="menu" hidden></div>
<p class="msg" id="msg" aria-live="polite"></p>
<div class="actions"><button class="btn" id="checkBtn">檢查錯誤</button><button class="btn" id="hintBtn">提示一格</button><button class="btn" id="clearBtn">清空</button><button class="btn primary" id="newBtn">換一個村子</button></div>
<h3 style="font-family:var(--display);font-size:20px;margin:0">線索</h3>
<ol class="clues" id="clues"></ol>
"""
aside=r"""
<h3>玩法</h3>
<ul>
<li>村子裡有幾戶人家排成一排，從左到右是第 1 戶到最後一戶。</li>
<li>每一戶都有一種<b>守護元素</b>、一樣<b>特產</b>${CAT3}，彼此都不重複。</li>
<li>依照下方的線索，推理出每一戶的組合。點格子會出現選單；點線索可以把用過的劃掉。</li>
<li>「左邊」不一定相鄰；「緊鄰在左邊」才是隔壁；「鄰居」左右都算。</li>
</ul>
<p>每個村子都由程式先排好答案，再一條一條加入線索，直到答案只剩一種，最後把多餘的線索刪掉。所以每條線索都有用，答案也只有一個。</p>
"""
js=r"""
const TIMES=['清晨','正午','黃昏','夜晚','深夜'];
const PRODS=['flower','mushroom','island','cloud','river','mud','rainbow'];
const SPEC={l:{k:3,C:2},m:{k:4,C:3},h:{k:5,C:3}};
const PM={};function perms(k){if(PM[k])return PM[k];const out=PM[k]=[];const a=[...Array(k).keys()];(function go(i){if(i===k){out.push([...a]);return}for(let j=i;j<k;j++){[a[i],a[j]]=[a[j],a[i]];go(i+1);[a[i],a[j]]=[a[j],a[i]]}})(0);return out}
// clue: {t, a:[cat,val], b:[cat,val]|null, p}
function holds(cl,pos){ // pos[cat][val] = house index, or undefined when cat unassigned
  const pa=pos[cl.a[0]]?.[cl.a[1]],pb=cl.b?pos[cl.b[0]]?.[cl.b[1]]:0;if(pa===undefined||pb===undefined)return true;
  switch(cl.t){case 'same':return pa===pb;case 'not':return pa!==pb;case 'pos':return pa===cl.p;case 'left':return pa<pb;
    case 'imm':return pa+1===pb;case 'next':return Math.abs(pa-pb)===1;case 'end':return pa===0||pa===cl.k-1}}
function count(k,C,clues,limit=2){const P=perms(k),pos=[];let n=0;
  const by=[...Array(C)].map((_,c)=>clues.filter(cl=>Math.max(cl.a[0],cl.b?cl.b[0]:0)===c));
  (function go(c){if(n>=limit)return;if(c===C){n++;return}
    for(const p of P){const inv=[];p.forEach((v,h)=>inv[v]=h);pos[c]=inv;if(by[c].every(cl=>holds(cl,pos)))go(c+1);if(n>=limit)break}pos[c]=undefined})(0);
  return n}
function generate(tier,seed){const R=rng(parseInt(seed,36)),{k,C}=SPEC[tier];
  const vals=[R.shuf(BASE).slice(0,k),R.shuf(PRODS).slice(0,k),R.shuf(TIMES).slice(0,k)].slice(0,C);
  const sol=[...Array(C)].map(()=>R.shuf([...Array(k).keys()])); // sol[cat][val]=house
  const pool=[];const any=()=>[R.int(0,C-1),R.int(0,k-1)];
  for(let c=0;c<C;c++)for(let v=0;v<k;v++){const h=sol[c][v];
    pool.push({t:'pos',a:[c,v],p:h,w:1});if(h===0||h===k-1)pool.push({t:'end',a:[c,v],k,w:2});
    for(let d=0;d<C;d++)for(let u=0;u<k;u++){if(d===c&&u===v)continue;const g=sol[d][u];
      if(d>c&&g===h)pool.push({t:'same',a:[c,v],b:[d,u],w:3});
      if(d>c&&g!==h)pool.push({t:'not',a:[c,v],b:[d,u],w:1});
      if(h<g)pool.push({t:'left',a:[c,v],b:[d,u],w:2});
      if(h+1===g)pool.push({t:'imm',a:[c,v],b:[d,u],w:3});
      if(h<g&&g-h===1&&d!==c)pool.push({t:'next',a:[c,v],b:[d,u],w:2})}}
  const order=pool.map(x=>({x,r:R.f()*x.w})).sort((a,b)=>b.r-a.r).map(o=>o.x);
  let clues=[],cur=count(k,C,[],3000);for(const cl of order){if(cur<=1)break;clues.push(cl);const n=count(k,C,clues,3000);if(n<cur||n>=3000)cur=n;else clues.pop()}
  for(const cl of R.shuf([...clues])){const t=clues.filter(x=>x!==cl);if(count(k,C,t)===1)clues=t}
  return {k,C,vals,sol,clues:R.shuf(clues),seed}}
let tier=store.get('g17-tier','l'),V=null,ent=null,open=null,off=new Set(),wrong=new Set(),hl='';
function start(){V=generate(tier,newSeed());ent=[...Array(V.C)].map(()=>Array(V.k).fill(-1));open=null;off=new Set();wrong=new Set();hl='';msg('');draw()}
function msg(t,c=''){$('msg').textContent=t;$('msg').className='msg '+c}
const CATN=['守護元素','特產','作息'];
function chip(c,v){const x=V.vals[c][v];return c<2?`${tok(x)}<span>${N(x)}</span>`:`<span class="time">${x}</span>`}
function who(c,v){const x=V.vals[c][v];return c===0?`${tok(x)}${N(x)}之家`:c===1?`產${tok(x)}${N(x)}的人家`:`${x}活動的人家`}
function text(cl){const A=who(...cl.a),B=cl.b?who(...cl.b):'';
  switch(cl.t){case 'same':return `${A}，就是${B}。`;case 'not':return `${A}和${B}不是同一戶。`;case 'pos':return `${A}住在第 ${cl.p+1} 戶。`;
    case 'left':return `${A}在${B}的左邊（不一定相鄰）。`;case 'imm':return `${A}緊鄰在${B}的左邊。`;case 'next':return `${A}和${B}是鄰居。`;case 'end':return `${A}住在村子的最左邊或最右邊。`}}
function draw(){const {k,C}=V;
  $('tiers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===tier));
  $('title').textContent=`${k} 戶人家・${V.clues.length} 條線索`;$('meta').textContent=`村號 ${tier}-${V.seed}`;
  let h='<div></div>';for(let x=0;x<k;x++)h+=`<div class="house"><i class="roof"></i><span class="hd">第 ${x+1} 戶</span></div>`;
  for(let c=0;c<C;c++){h+=`<div class="rl">${CATN[c]}</div>`;const seen={};ent[c].forEach(v=>{if(v>=0)seen[v]=(seen[v]||0)+1});
    for(let x=0;x<k;x++){const v=ent[c][x];h+=`<button class="pick ${v>=0?'set':''} ${v>=0&&seen[v]>1?'dup':''} ${wrong.has(c+','+x)?'wrong':''} ${hl===c+','+x?'hl':''}" data-c="${c}" data-x="${x}" aria-label="第 ${x+1} 戶的${CATN[c]}">${v>=0?chip(c,v):'？'}</button>`}}
  $('village').style.setProperty('--k',k);$('village').innerHTML=h;
  if(open){const [c,x]=open;const used=new Set(ent[c]);$('menu').hidden=false;
    $('menu').innerHTML=`<span style="font-size:14px;color:var(--muted)">第 ${x+1} 戶的${CATN[c]}：</span>`+V.vals[c].map((_,v)=>`<button data-v="${v}" class="${used.has(v)&&ent[c][x]!==v?'used':''}">${chip(c,v)}</button>`).join('')+`<button data-v="-1">清除</button>`}
  else $('menu').hidden=true;
  $('clues').innerHTML=V.clues.map((cl,i)=>`<li class="${off.has(i)?'off':''}" data-i="${i}"><span class="no">${i+1}.</span><span>${text(cl)}</span></li>`).join('');
}
function solved(){return ent.every((row,c)=>row.every((v,x)=>v>=0&&V.sol[c][v]===x))}
$('village').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=+b.dataset.c,x=+b.dataset.x;open=open&&open[0]===c&&open[1]===x?null:[c,x];hl='';draw()});
$('menu').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b||!open)return;const [c,x]=open,v=+b.dataset.v;
  if(v>=0){const j=ent[c].indexOf(v);if(j>=0)ent[c][j]=-1}ent[c][x]=v;open=null;wrong=new Set();
  if(solved())msg('全村的組合都對了！','good');else msg('');draw()});
$('clues').addEventListener('click',e=>{const li=e.target.closest('[data-i]');if(!li)return;const i=+li.dataset.i;off.has(i)?off.delete(i):off.add(i);draw()});
$('checkBtn').addEventListener('click',()=>{wrong=new Set();ent.forEach((row,c)=>row.forEach((v,x)=>{if(v>=0&&V.sol[c][v]!==x)wrong.add(c+','+x)}));msg(wrong.size?`有 ${wrong.size} 格不對（紅框）。`:'目前填的都對。',wrong.size?'bad':'');draw()});
$('hintBtn').addEventListener('click',()=>{for(let c=0;c<V.C;c++)for(let x=0;x<V.k;x++){const v=ent[c][x];if(v<0||V.sol[c][v]!==x){const want=V.sol[c].indexOf(x);const j=ent[c].indexOf(want);if(j>=0)ent[c][j]=-1;ent[c][x]=want;hl=c+','+x;open=null;
  msg(solved()?'全村的組合都對了！':`幫你填了第 ${x+1} 戶的${CATN[c]}。`,solved()?'good':'');draw();return}}});
$('clearBtn').addEventListener('click',()=>{ent=ent.map(r=>r.map(()=>-1));wrong=new Set();open=null;msg('');draw()});
$('newBtn').addEventListener('click',start);
$('tiers').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tier=b.dataset.t;store.set('g17-tier',tier);start()});

start();
"""
aside=aside.replace('${CAT3}','<span id="cat3">，中階以上還有固定的<b>作息時間</b></span>')
build('/home/claude/g17/index.html','五元村落','每一戶人家都有自己的守護元素和特產。依照線索，推理出誰住在哪裡。',
 'VOICE: cosy deduction, a village almanac | IDEA: a row of houses and a page of gossip | PICTURE: the row of houses with their unknown signs | COLOUR and TYPE: misty green, element colours on signs; WenKai titles | LAYOUT: houses and clues left, rules right',
 [('l','初階 3 戶'),('m','中階 4 戶'),('h','高階 5 戶')],main,aside,css,js)
print('ok')
