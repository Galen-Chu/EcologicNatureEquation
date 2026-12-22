import sys; sys.path.insert(0,'/home/claude/shell'); from build import build
css=r"""
.deck{display:grid;grid-template-columns:repeat(var(--c),minmax(0,1fr));gap:10px;width:min(100%,480px);margin:0 auto;container-type:inline-size}
.card{all:unset;display:block;aspect-ratio:3/4;perspective:600px;cursor:pointer;border-radius:12px}
.card:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.in{display:block;position:relative;width:100%;height:100%;transition:transform .35s;transform-style:preserve-3d}
.card.up .in,.card.gone .in{transform:rotateY(180deg)}
.face{position:absolute;inset:0;border-radius:12px;backface-visibility:hidden;display:grid;place-items:center}
.back{background:repeating-linear-gradient(45deg,var(--accent),var(--accent) 6px,color-mix(in srgb,var(--accent) 80%,#000) 6px,color-mix(in srgb,var(--accent) 80%,#000) 12px);box-shadow:inset 0 0 0 4px var(--surface),0 2px 0 rgba(0,0,0,.12)}
.back::after{content:'元';font:700 calc(100cqi/var(--c)*.28)/1 var(--display);color:rgba(255,255,255,.85)}
.front{transform:rotateY(180deg);background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);flex-direction:column;gap:4px;display:flex;align-items:center;justify-content:center}
.front .tok{width:62%;aspect-ratio:1;height:auto;font-size:calc(100cqi/var(--c)*.26)}
.front small{font-size:calc(100cqi/var(--c)*.12);color:var(--muted)}
.card.gone{cursor:default;opacity:.28}
.card.gone .front{box-shadow:inset 0 0 0 2px var(--accent)}
.card.miss .front{box-shadow:inset 0 0 0 3px var(--warn)}
.got{display:flex;flex-wrap:wrap;gap:6px;min-height:40px}
.got .ord{display:inline-flex;align-items:center;gap:6px;background:var(--sunk);border-radius:999px;padding:3px 10px 3px 3px;font-size:14px}
.got .ord.ok{background:var(--soft)}.got .ord b{font-variant-numeric:tabular-nums}
.got .tok{width:28px;height:28px;font-size:13px}
.count{display:flex;gap:16px;color:var(--muted);font-size:15px;font-variant-numeric:tabular-nums;flex-wrap:wrap}
.count b{color:var(--ink);font-size:18px}
.stars{color:var(--gold);letter-spacing:2px}
"""
main=r"""
<div class="qhead"><h2 id="title"></h2><span id="meta"></span></div>
<div class="stage"><div class="deck" id="deck"></div></div>
<div class="count"><span>翻了 <b id="moves">0</b> 次</span><span>配對 <b id="pairs">0</b></span><span>偷看 <b id="peeks">0</b> 次</span></div>
<p class="msg" id="msg" aria-live="polite"></p>
<div class="actions"><button class="btn" id="hintBtn">偷看一眼</button><button class="btn primary" id="newBtn">重新洗牌</button></div>
<div><p style="margin:0 0 6px;color:var(--muted);font-size:14px">訂單：要合成出這些元素</p><div class="got" id="got"></div></div>
"""
aside=r"""
<h3>玩法</h3>
<ul>
<li>每次翻開兩張牌。兩張牌有配方，<b>而且合成出的元素是訂單需要的</b>，才算配對成功。</li>
<li>配不成的兩張牌會再蓋回去，記住它們的位置。</li>
<li>小心：配對的方式不只一種。太陽可以配海洋，也可以配大地……如果亂配，最後可能剩下幾張怎麼都配不起來。</li>
<li>牌堆裡混了幾張<b>枯葉</b>，它們什麼都配不了，翻到就是浪費一次。</li>
<li>訂單全部完成就過關。翻牌次數在配對組數兩倍以內三顆星，三倍半以內兩顆星。「偷看一眼」會把所有牌亮一秒，用了就拿不到三顆星。</li>
</ul>
<h3>訂單上元素的配方</h3>
<ul id="recipes"></ul>
<p>每一副牌都是從一組配方拆成的，所以一定有辦法全部配完。</p>
"""
js=r"""
const BR=RAW.filter(([a,b])=>BASE.includes(a)&&BASE.includes(b));
const LV2=RAW.filter(([a,b])=>!(BASE.includes(a)&&BASE.includes(b)));
E.leaf={n:'枯葉',g:'葉',c:'#A39B8B',f:'#fff'};
const SPEC={l:{pairs:5,lv2:0,dec:2,c:4},m:{pairs:7,lv2:0,dec:2,c:4},h:{pairs:9,lv2:3,dec:2,c:5}};
function generate(tier,seed){const R=rng(parseInt(seed,36)),{pairs,lv2,dec,c}=SPEC[tier];
  const chosen=[...R.shuf(LV2).slice(0,lv2),...R.shuf(BR).slice(0,pairs-lv2)];
  const cards=R.shuf([...chosen.flatMap(([a,b])=>[a,b]),...Array(dec).fill('leaf')]);return {cards,c,chosen,need:chosen.map(r=>r[2]),seed}}
function canPair(list,need){for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const r=react(list[i],list[j]);if(r&&need.includes(r))return true}return false}
const needLeft=()=>{const n=[...D.need];got.forEach(g=>n.splice(n.indexOf(g),1));return n};
let tier=store.get('g20-tier','l'),D=null,up=[],gone=new Set(),moves=0,peeks=0,got=[],lock=false,miss=[],peek=false,over=false;
function start(){D=generate(tier,newSeed());up=[];gone=new Set();moves=0;peeks=0;got=[];lock=false;miss=[];peek=false;over=false;msg('');draw()}
function msg(t,c=''){$('msg').textContent=t;$('msg').className='msg '+c}
function draw(){const {cards,c}=D;
  $('tiers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===tier));
  $('title').textContent=`${cards.length} 張牌・${D.need.length} 組配對`;$('meta').textContent=`牌號 ${tier}-${D.seed}`;
  $('deck').style.setProperty('--c',c);
  $('deck').innerHTML=cards.map((e,i)=>{const isUp=up.includes(i)||peek,isGone=gone.has(i);
    return `<button class="card ${isUp?'up':''} ${isGone?'gone':''} ${miss.includes(i)?'miss':''}" data-i="${i}" aria-label="${isUp||isGone?N(e):'蓋著的牌'}"><span class="in"><span class="face back"></span><span class="face front">${tok(e)}<small>${N(e)}</small></span></span></button>`}).join('');
  $('moves').textContent=moves;$('pairs').textContent=`${gone.size/2} / ${D.need.length}`;$('peeks').textContent=peeks;
  const cnt={};D.need.forEach(x=>cnt[x]=(cnt[x]||0)+1);const gc={};got.forEach(x=>gc[x]=(gc[x]||0)+1);
  $('got').innerHTML=Object.entries(cnt).map(([e,c])=>`<span class="ord ${(gc[e]||0)>=c?'ok':''}">${tok(e)}${N(e)} <b>${gc[e]||0}/${c}</b></span>`).join('');
  $('recipes').innerHTML=D.chosen.map(([a,b,r])=>`<li>${N(r)}＝${N(a)}＋${N(b)}</li>`).join('');
  $('hintBtn').disabled=over||lock;
}
function finish(){over=true;const left=D.cards.filter((e,i)=>!gone.has(i)&&e!=='leaf').length,P=D.need.length;
  if(!left){const s=moves<=P*2&&!peeks?3:moves<=P*3.5?2:1;msg(`全部配完了！翻了 ${moves} 次。${'★'.repeat(s)}${'☆'.repeat(3-s)}`,'good')}
  else msg(`剩下 ${left} 張牌怎麼都配不起來：${D.cards.filter((e,i)=>!gone.has(i)&&e!=='leaf').map(N).join('、')}。下次先想好怎麼配。`,'bad');draw()}
$('deck').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b||lock||over)return;const i=+b.dataset.i;if(gone.has(i)||up.includes(i))return;
  up.push(i);miss=[];if(up.length<2){msg('');draw();return}
  moves++;const [a,c]=up,r0=react(D.cards[a],D.cards[c]),r=r0&&needLeft().includes(r0)?r0:null;
  if(r){gone.add(a);gone.add(c);got.push(r);up=[];msg(`${N(D.cards[a])}＋${N(D.cards[c])}＝${N(r)}`,'good');draw();
    const rest=D.cards.filter((e,k)=>!gone.has(k)&&e!=='leaf');if(!rest.length||!canPair(rest,needLeft()))setTimeout(finish,400);return}
  lock=true;miss=[a,c];msg(r0?`${N(D.cards[a])}＋${N(D.cards[c])}會變成${N(r0)}，但訂單不需要${needLeft().length&&D.need.includes(r0)?'更多':''}${N(r0)}。`:`${N(D.cards[a])}和${N(D.cards[c])}沒有配方。`,'bad');draw();
  setTimeout(()=>{up=[];miss=[];lock=false;draw()},900)});
$('hintBtn').addEventListener('click',()=>{if(over||lock)return;peeks++;peek=true;lock=true;draw();setTimeout(()=>{peek=false;lock=false;draw()},1000)});
$('newBtn').addEventListener('click',start);
$('tiers').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tier=b.dataset.t;store.set('g20-tier',tier);start()});
start();
"""
build('/home/claude/g20/index.html','五元翻牌','翻開兩張牌，有配方就能配對合成。記住每張牌的位置，也要想好怎麼配，別讓最後幾張配不起來。',
 'VOICE: light and playful, a card table | IDEA: a deck of element cards laid face down | PICTURE: the card grid with patterned backs | COLOUR and TYPE: misty green, accent-striped card backs, element colours on faces; WenKai titles | LAYOUT: cards left, rules right',
 [('l','初階 12 張'),('m','中階 16 張'),('h','高階 20 張')],main,aside,css,js)
print('ok')
