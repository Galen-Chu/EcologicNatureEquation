import sys; sys.path.insert(0,'/home/claude/shell'); from build import build
css=r"""
.board{position:relative;width:min(100%,460px);margin:0 auto;aspect-ratio:1;container-type:inline-size}
.cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(var(--n),1fr);gap:0}
.c{all:unset;margin:5%;border-radius:16%;background:var(--bare);box-shadow:inset 0 -.6cqi 0 rgba(0,0,0,.08);display:grid;place-items:center;cursor:pointer;position:relative}
.c.rock{background:var(--wall);box-shadow:inset 0 -.8cqi 0 var(--wall2);cursor:default}
.c.full{cursor:default;background:transparent;box-shadow:none}
.c .tok{width:96%;height:96%;border-radius:18%;font-size:calc(100cqi/var(--n)*.34)}
.c.pre::after{content:'';position:absolute;right:6%;top:6%;width:14%;height:14%;border-radius:50%;background:var(--surface);opacity:.8}
.c.new .tok{animation:pop .25s ease-out}
.c:not(.full):not(.rock):hover{box-shadow:inset 0 0 0 3px var(--accent)}
.c:focus-visible{outline:3px solid var(--accent)}
@keyframes pop{from{transform:scale(.5)}to{transform:scale(1)}}
.edge{position:absolute;transform:translate(-50%,-50%);width:calc(100cqi/var(--n)*.34);height:calc(100cqi/var(--n)*.34);pointer-events:none;z-index:2;display:grid;place-items:center}
.edge .tok{width:100%;height:100%;font-size:calc(100cqi/var(--n)*.16);box-shadow:0 0 0 2px var(--surface)}
.edge.x{border-radius:50%;background:var(--clash);color:#fff;font:700 calc(100cqi/var(--n)*.16)/1 var(--display);box-shadow:0 0 0 2px var(--surface)}
.offer{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.offer button{all:unset;cursor:pointer;border-radius:16px;padding:6px;border:3px solid transparent;display:grid;place-items:center}
.offer button .tok{width:58px;height:58px;border-radius:18%;font-size:27px}
.offer button[aria-pressed=true]{border-color:var(--accent);background:var(--soft)}
.offer button:focus-visible{outline:3px solid var(--accent)}
.offer .info{color:var(--muted);font-size:14px;line-height:1.5}
.score{display:flex;gap:10px;flex-wrap:wrap}
.score div{background:var(--sunk);border-radius:10px;padding:6px 12px;font-size:14px;color:var(--muted)}
.score b{display:block;font:700 22px/1.1 var(--display);color:var(--ink);font-variant-numeric:tabular-nums}
.orders{display:flex;flex-direction:column;gap:6px}
.ord{display:flex;align-items:center;gap:8px;background:var(--sunk);border-radius:10px;padding:6px 10px;font-size:15px}
.ord .tok{width:28px;height:28px;font-size:13px}.ord b{margin-left:auto;font-variant-numeric:tabular-nums}
.ord.ok{background:var(--soft)}.ord.ok b{color:var(--accent)}
.stars{color:var(--gold);letter-spacing:2px}
"""
main=r"""
<div class="qhead"><h2 id="title"></h2><span id="meta"></span></div>
<div class="offer" id="offer"></div>
<div class="stage"><div class="board" id="board"></div></div>
<div class="score" id="score"></div>
<p class="msg" id="msg" aria-live="polite"></p>
<div class="actions"><button class="btn" id="undoBtn">復原上一步</button><button class="btn primary" id="newBtn">新的一張地圖</button></div>
"""
aside=r"""
<h3>這張地圖的訂單</h3>
<div class="orders" id="orders"></div>
<h3>玩法</h3>
<ul>
<li>每一回合會出現兩塊地，挑一塊放到地圖的空地上。另一塊就捨棄了。</li>
<li>相鄰的兩塊地如果有配方，就會在交界處長出產物，<b>每個產物 +2 分</b>。</li>
<li>相鄰卻沒有配方（例如海洋接森林），會在交界出現紫色 ✕，<b>每個 −1 分</b>。</li>
<li>每做出一種<b>不同的</b>產物，額外 +3 分。完成右邊的訂單，每張 +6 分。</li>
<li>地圖填滿就結束。星等是和電腦比：電腦拿到同樣的地塊，用貪心的方式放，你的分數要追上它。</li>
</ul>
<h3>基本配方</h3>
<ul id="recipes"></ul>
"""
js=r"""
const BR=RAW.filter(([a,b])=>BASE.includes(a)&&BASE.includes(b));
const SPEC={l:{n:4,rock:0,pre:1,orders:2},m:{n:5,rock:2,pre:2,orders:3},h:{n:6,rock:4,pre:3,orders:3}};
function generate(tier,seed){const R=rng(parseInt(seed,36)),{n,rock,pre,orders}=SPEC[tier];
  const g=Array(n*n).fill(null),free=R.shuf([...Array(n*n).keys()]);
  for(let k=0;k<rock;k++)g[free.pop()]='rock';const preset=new Set();for(let k=0;k<pre;k++){const i=free.pop();g[i]=R.pick(BASE);preset.add(i)}
  const turns=g.filter(x=>!x).length,offers=[];for(let t=0;t<turns;t++){const a=R.pick(BASE);let b=R.pick(BASE);if(b===a)b=R.pick(BASE);offers.push([a,b])}
  const prods=R.shuf([...new Set(BR.map(r=>r[2]))]).slice(0,orders);
  const ord=prods.map(p=>({e:p,c:tier==='l'?2:R.int(2,3)}));
  return {n,g,preset,offers,orders:ord,seed}}
function pairs(n,g){const out=[];for(let i=0;i<n*n;i++){const r=Math.floor(i/n),c=i%n;for(const j of [c<n-1?i+1:-1,r<n-1?i+n:-1]){if(j<0)continue;const a=g[i],b=g[j];
  if(!a||!b||a==='rock'||b==='rock')continue;out.push({i,j,p:react(a,b)})}}return out}
function scoreOf(M,g){const ps=pairs(M.n,g),made={};let adj=0;for(const x of ps){if(x.p){adj+=2;made[x.p]=(made[x.p]||0)+1}else adj-=1}
  const variety=Object.keys(made).length*3,ord=M.orders.filter(o=>(made[o.e]||0)>=o.c).length*6;return {adj,variety,ord,total:adj+variety+ord,made,ps}}
function botPlay(M){const g=[...M.g];for(const off of M.offers){let best=null;
  for(const e of new Set(off))for(let i=0;i<g.length;i++){if(g[i])continue;g[i]=e;const s=scoreOf(M,g).total;g[i]=null;if(!best||s>best.s)best={s,i,e}}
  g[best.i]=best.e}return scoreOf(M,g).total}
let tier=store.get('g16-tier','l'),M=null,g=null,turn=0,pick=0,hist=[],par=0,last=-1;
function start(){M=generate(tier,newSeed());g=[...M.g];turn=0;pick=0;hist=[];last=-1;par=botPlay(M);msg('');draw()}
function msg(t,c=''){$('msg').textContent=t;$('msg').className='msg '+c}
const over=()=>turn>=M.offers.length;
function stars(s){return s>=Math.ceil(par*1.12)?3:s>=par?2:1}
function draw(){const {n}=M,S=scoreOf(M,g);
  $('tiers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===tier));
  $('title').textContent=over()?'地圖完成':`第 ${turn+1} / ${M.offers.length} 回合`;$('meta').textContent=`地圖號 ${tier}-${M.seed}`;
  if(!over()){const off=M.offers[turn];
    $('offer').innerHTML=off.map((e,k)=>`<button data-k="${k}" aria-pressed="${pick===k}" aria-label="選${N(e)}">${tok(e)}</button>`).join('')+
      `<div class="info">選一塊，再點地圖上的空地。<br>${N(off[pick])}可以和${BR.filter(r=>r[0]===off[pick]||r[1]===off[pick]).map(r=>N(r[0]===off[pick]?r[1]:r[0])).join('、')}合成。${turn+1<M.offers.length?`<br>下一回合：${M.offers[turn+1].map(N).join(' 或 ')}`:''}</div>`}
  else $('offer').innerHTML=`<div class="info">地圖填滿了。</div>`;
  let h='';for(let i=0;i<n*n;i++){const v=g[i];h+=`<button class="c ${v==='rock'?'rock':v?'full':''} ${M.preset.has(i)?'pre':''} ${i===last?'new':''}" data-i="${i}" aria-label="${v==='rock'?'岩石':v?N(v):'空地'}">${v&&v!=='rock'?tok(v):''}</button>`}
  const eds=S.ps.map(x=>{const a=x.i,b=x.j,cx=((a%n+b%n)/2+.5)*100/n,cy=((Math.floor(a/n)+Math.floor(b/n))/2+.5)*100/n;
    return x.p?`<span class="edge" style="left:${cx}%;top:${cy}%">${tok(x.p)}</span>`:`<span class="edge x" style="left:${cx}%;top:${cy}%">✕</span>`}).join('');
  $('board').style.setProperty('--n',n);$('board').innerHTML=`<div class="cells">${h}</div>${eds}`;
  $('score').innerHTML=`<div>總分<b>${S.total}</b></div><div>相鄰<b>${S.adj}</b></div><div>多樣<b>${S.variety}</b></div><div>訂單<b>${S.ord}</b></div><div>電腦的分數<b>${over()?par:'？'}</b></div>`;
  $('orders').innerHTML=M.orders.map(o=>{const h=Math.min(o.c,S.made[o.e]||0);return `<div class="ord ${h>=o.c?'ok':''}">${tok(o.e)}做出 ${o.c} 個${N(o.e)}<b>${h}/${o.c}</b></div>`}).join('');
  $('recipes').innerHTML=BR.map(([a,b,r])=>`<li>${N(a)}＋${N(b)}＝${N(r)}</li>`).join('');
  $('undoBtn').disabled=!hist.length;
}
$('offer').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){pick=+b.dataset.k;draw()}});
$('board').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b||over())return;const i=+b.dataset.i;if(g[i])return;
  hist.push({g:[...g],turn,pick});const before=scoreOf(M,g).total;g[i]=M.offers[turn][pick];turn++;pick=0;last=i;const S=scoreOf(M,g),d=S.total-before;
  if(over()){const s=stars(S.total);msg(`完成！${S.total} 分，電腦 ${par} 分。${'★'.repeat(s)}${'☆'.repeat(3-s)}`,'good')}else msg(d>0?`+${d} 分`:d<0?`${d} 分`:'',d>=0?'good':'bad');draw()});
$('undoBtn').addEventListener('click',()=>{const s=hist.pop();if(!s)return;g=s.g;turn=s.turn;pick=s.pick;last=-1;msg('');draw()});
$('newBtn').addEventListener('click',start);
$('tiers').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tier=b.dataset.t;store.set('g16-tier',tier);start()});

start();
"""
build('/home/claude/g16/index.html','五元拼地','每回合從兩塊地裡挑一塊放上地圖，讓相鄰的地塊照配方長出產物。填滿地圖時，比比看誰的分數高。',
 'VOICE: relaxed planning, a board-game evening | IDEA: a hand-drawn land map filled tile by tile | PICTURE: the map with products sprouting on the borders | COLOUR and TYPE: misty green, sandy empty lots, element colours lead; WenKai titles | LAYOUT: map left, orders and rules right',
 [('l','初階 4×4'),('m','中階 5×5'),('h','高階 6×6')],main,aside,css,js)
print('ok')
