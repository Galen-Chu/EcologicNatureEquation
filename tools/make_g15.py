import sys; sys.path.insert(0,'/home/claude/shell'); from build import build
css=r"""
.board{position:relative;width:min(100%,480px);margin:0 auto;aspect-ratio:1;touch-action:none;user-select:none;-webkit-user-select:none;container-type:inline-size}
.cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(var(--n),1fr)}
.cells i{border-right:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--cell)}
.cells i.t{border-top:1px solid var(--line)}.cells i.l{border-left:1px solid var(--line)}
.board svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.ep{position:absolute;width:calc(100%/var(--n));height:calc(100%/var(--n));display:grid;place-items:center;pointer-events:none}
.ep .tok{width:72%;height:72%;font-size:calc(100cqi/var(--n)*.32)}
.prod{position:absolute;width:calc(100%/var(--n));height:calc(100%/var(--n));display:grid;place-items:center;pointer-events:none}
.prod .tok{width:46%;height:46%;font-size:calc(100cqi/var(--n)*.2);box-shadow:0 0 0 3px var(--surface)}
.prod .bad{width:40%;height:40%;border-radius:50%;background:var(--warn);color:#fff;display:grid;place-items:center;font:700 calc(100cqi/var(--n)*.22)/1 var(--display);box-shadow:0 0 0 3px var(--surface)}
.targets{display:flex;flex-wrap:wrap;gap:8px}
.tg{display:flex;align-items:center;gap:6px;background:var(--sunk);border-radius:999px;padding:4px 12px 4px 4px;font-size:15px}
.tg .tok{width:30px;height:30px;font-size:14px}
.tg.ok{background:var(--soft)}.tg.ok b{color:var(--accent)}
.tg b{font-variant-numeric:tabular-nums}
"""
main=r"""
<div class="qhead"><h2 id="title"></h2><span id="meta"></span></div>
<div><p style="margin:0 0 8px;color:var(--muted);font-size:14px">要合成出這些元素：</p><div class="targets" id="targets"></div></div>
<div class="stage"><div class="board" id="board"></div></div>
<p class="msg" id="msg" aria-live="polite"></p>
<div class="actions"><button class="btn" id="hintBtn">提示一條</button><button class="btn" id="clearBtn">清空</button><button class="btn primary" id="newBtn">換一題</button></div>
"""
aside=r"""
<h3>玩法</h3>
<ul>
<li>從一個元素出發，按住拖曳畫出水路，連到另一個元素。兩端的元素會沿著水路相遇，照配方合成出新元素。</li>
<li>所有水路的產物，要剛好湊齊上方要求的元素。<b>哪兩個端點該連在一起，要自己推理</b>。</li>
<li>水路不能交叉，而且最後<b>每一格都要有水路經過</b>。</li>
<li>拖回走過的格子可以退回；從別條水路上畫過去，會把那條截斷。</li>
</ul>
<h3>用得到的配方</h3>
<ul id="recipes"></ul>
<p>每一題都由程式先畫出一組填滿整個盤面的水路，再把兩端換成配方的材料，所以一定有解。</p>
"""
js=r"""
const BR=RAW.filter(([a,b])=>BASE.includes(a)&&BASE.includes(b));
const SPEC={l:{n:5,k:4},m:{n:6,k:5},h:{n:7,k:7}};
function hamPath(R,n){ // serpentine start, then random backbite moves give a random Hamiltonian path
  let p=[];for(let r=0;r<n;r++)for(let c=0;c<n;c++)p.push(r*n+(r%2?n-1-c:c));
  for(let s=0;s<n*n*60;s++){if(R.f()<.5)p.reverse();const end=p[p.length-1],nbr=R.pick(nb4(n,end)),j=p.indexOf(nbr);
    if(j===p.length-2)continue;p=[...p.slice(0,j+1),...p.slice(j+1).reverse()]}
  return p}
function generate(tier,seed){
  const R=rng(parseInt(seed,36)),{n,k}=SPEC[tier];
  for(let t=0;t<200;t++){
    const p=hamPath(R,n),L=n*n;const cuts=new Set();
    while(cuts.size<k-1)cuts.add(R.int(3,L-3));const cs=[0,...[...cuts].sort((a,b)=>a-b),L];
    const segs=[];let ok=true;for(let i=0;i<k;i++){const s=p.slice(cs[i],cs[i+1]);if(s.length<3){ok=false;break}segs.push(s)}
    if(!ok)continue;
    // no two segment ends may touch the far end of the same segment trivially: keep variety of recipes
    const rec=segs.map(()=>R.pick(BR));if(new Set(rec.map(r=>r[2])).size<Math.min(k-1,5))continue;
    const eps=[];segs.forEach((s,i)=>{const [a,b]=R.f()<.5?[rec[i][0],rec[i][1]]:[rec[i][1],rec[i][0]];eps.push({cell:s[0],e:a},{cell:s[s.length-1],e:b})});
    return {n,segs,eps,targets:rec.map(r=>r[2]).sort(),seed};
  }
}
let tier=store.get('g15-tier','l'),P=null,paths=[],epAt=new Map(),drawing=-1,solved=false;
function start(){P=generate(tier,newSeed());epAt=new Map(P.eps.map((x,i)=>[x.cell,i]));paths=[];drawing=-1;solved=false;msg('');draw()}
function msg(t,c=''){$('msg').textContent=t;$('msg').className='msg '+c}
const ownerOf=i=>paths.findIndex(p=>p.cells.includes(i));
const done=p=>p.cells.length>1&&epAt.has(p.cells[p.cells.length-1])&&p.cells[p.cells.length-1]!==p.cells[0];
const prodOf=p=>react(P.eps[epAt.get(p.cells[0])].e,P.eps[epAt.get(p.cells[p.cells.length-1])].e);
function status(){
  const have=paths.filter(done).map(prodOf),need=[...P.targets],extra=[];have.forEach(x=>{const j=need.indexOf(x);j>=0?need.splice(j,1):extra.push(x)});
  return {have,need,extra,full:paths.filter(done).reduce((a,p)=>a+p.cells.length,0)===P.n*P.n}}
function draw(){
  const {n}=P,S=status();
  $('tiers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===tier));
  $('title').textContent=`${n}×${n}・${P.targets.length} 條水路`;$('meta').textContent=`題號 ${tier}-${P.seed}`;
  const cnt={};P.targets.forEach(x=>cnt[x]=(cnt[x]||0)+1);const got={};S.have.forEach(x=>{if(x)got[x]=(got[x]||0)+1});
  $('targets').innerHTML=Object.entries(cnt).map(([e,c])=>`<span class="tg ${Math.min(c,got[e]||0)>=c?'ok':''}">${tok(e)}${N(e)}<b>${Math.min(c,got[e]||0)}/${c}</b></span>`).join('');
  let cells='';for(let i=0;i<n*n;i++)cells+=`<i class="${i<n?'t':''} ${i%n===0?'l':''}" data-i="${i}"></i>`;
  const ctr=i=>`${(i%n+.5)*100/n},${(Math.floor(i/n)+.5)*100/n}`;
  const lines=paths.map((p,k)=>{const st=P.eps[epAt.get(p.cells[0])].e,pr=done(p)?prodOf(p):null;const col=done(p)?(pr?E[pr].c.startsWith('linear')?'#9B6BD6':E[pr].c:'var(--line2)'):E[st].c.startsWith('linear')?'#9B6BD6':E[st].c;
    return `<polyline points="${p.cells.map(ctr).join(' ')}" style="fill:none;stroke:${col};stroke-width:${38/n};stroke-linecap:round;stroke-linejoin:round;opacity:${done(p)?.9:.65}"/>`}).join('');
  const eps=P.eps.map(x=>`<div class="ep" style="left:${(x.cell%n)*100/n}%;top:${Math.floor(x.cell/n)*100/n}%">${tok(x.e)}</div>`).join('');
  const prods=paths.filter(done).map(p=>{const m=p.cells[Math.floor((p.cells.length-1)/2)],pr=prodOf(p);
    return `<div class="prod" style="left:${(m%n)*100/n}%;top:${Math.floor(m/n)*100/n}%">${pr?tok(pr):'<span class="bad">✕</span>'}</div>`}).join('');
  $('board').style.setProperty('--n',n);
  $('board').innerHTML=`<div class="cells">${cells}</div><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${eps}${prods}`;
  $('recipes').innerHTML=BR.map(([a,b,r])=>`<li>${N(a)}＋${N(b)}＝${N(r)}</li>`).join('');
  $('hintBtn').disabled=solved;
}
function cellAt(e){const r=$('board').getBoundingClientRect(),n=P.n,c=Math.floor((e.clientX-r.left)/r.width*n),w=Math.floor((e.clientY-r.top)/r.height*n);return c<0||w<0||c>=n||w>=n?-1:w*n+c}
function cut(k,i){const p=paths[k],j=p.cells.indexOf(i);p.cells=p.cells.slice(0,j);if(p.cells.length<1)paths.splice(k,1)}
$('board').addEventListener('pointerdown',e=>{if(solved)return;const i=cellAt(e);if(i<0)return;e.preventDefault();
  try{$('board').setPointerCapture(e.pointerId)}catch(x){}
  if(epAt.has(i)){const o=ownerOf(i);if(o>=0)paths.splice(o,1);paths.push({cells:[i]});drawing=paths.length-1}
  else{const o=ownerOf(i);if(o<0)return;const p=paths[o];p.cells=p.cells.slice(0,p.cells.indexOf(i)+1);drawing=o}
  msg('');draw()});
$('board').addEventListener('pointermove',e=>{if(drawing<0)return;const i=cellAt(e);const p=paths[drawing];if(!p||i<0)return;const last=p.cells[p.cells.length-1];if(i===last)return;
  const j=p.cells.indexOf(i);if(j>=0){p.cells=p.cells.slice(0,j+1);draw();return}
  if(done(p)||!nb4(P.n,last).includes(i))return;
  if(epAt.has(i)){if(ownerOf(i)>=0)return;p.cells.push(i);draw();return}
  const o=ownerOf(i);if(o>=0){cut(o,i);if(o<drawing)drawing--}p.cells.push(i);draw()});
const end=()=>{if(drawing<0)return;const p=paths[drawing];drawing=-1;if(p&&p.cells.length<2)paths.splice(paths.indexOf(p),1);check()};
window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
function check(){const S=status(),bad=paths.filter(done).filter(p=>!prodOf(p)).length;
  if(S.full&&!bad&&!S.extra.length&&!S.need.length){solved=true;msg('水路全部接通，所有元素都合成好了！','good')}
  else if(bad)msg(`有 ${bad} 條水路兩端沒有配方（紅色 ✕）。`,'bad');
  else if(S.extra.length)msg(`合成出了用不到的${S.extra.map(N).join('、')}。`,'bad');
  else if(!S.need.length&&!S.full)msg('產物都湊齊了，但還有格子沒有水路經過。','bad');
  draw()}
$('hintBtn').addEventListener('click',()=>{const seg=P.segs.find(s=>!paths.some(p=>done(p)&&p.cells.length===s.length&&(p.cells.every((c,k)=>c===s[k])||p.cells.every((c,k)=>c===s[s.length-1-k]))));
  if(!seg)return;for(const c of seg){const o=ownerOf(c);if(o>=0)paths.splice(o,1)}paths.push({cells:[...seg]});msg('畫好了一條正確的水路。');check()});
$('clearBtn').addEventListener('click',()=>{paths=[];solved=false;msg('');draw()});
$('newBtn').addEventListener('click',start);
$('tiers').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tier=b.dataset.t;store.set('g15-tier',tier);start()});

start();
"""
build('/home/claude/g15/index.html','五元水路','從一個元素畫出水路連到另一個元素，讓它們在水路上相遇合成。所有水路要填滿整個盤面。',
 'VOICE: calm canal-digging puzzle | IDEA: an irrigation map, each channel carries two elements to meet | PICTURE: the grid with bold water lines | COLOUR and TYPE: misty green, element colours on channels; WenKai titles | LAYOUT: board left, rules right',
 [('l','初階 5×5'),('m','中階 6×6'),('h','高階 7×7')],main,aside,css,js)
print('ok')
