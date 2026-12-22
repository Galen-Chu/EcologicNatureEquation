import sys; sys.path.insert(0,'/home/claude/shell'); from build import build
css=r"""
.wheel{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px;width:min(100%,440px);margin:0 auto;container-type:inline-size}
.w{all:unset;aspect-ratio:1;border-radius:22%;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);display:grid;place-items:center;cursor:pointer;position:relative}
.w .tok{width:78%;height:78%;font-size:calc(100cqi/var(--n)*.34);transition:background .2s}
.w.fx .tok{animation:spin .3s ease-out}
.w.hl{box-shadow:0 0 0 4px var(--accent)}
.w .badge{position:absolute;right:6%;top:6%;min-width:22%;height:22%;border-radius:999px;background:var(--accent);color:var(--surface);font:700 calc(100cqi/var(--n)*.14)/1 var(--body);display:grid;place-items:center}
.w:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.w:hover{box-shadow:inset 0 0 0 2px var(--accent)}
@keyframes spin{from{transform:rotate(-90deg) scale(.8)}to{transform:none}}
.cyc{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.cyc .tok{width:32px;height:32px;font-size:15px}
.cyc i{font-style:normal;color:var(--muted)}
.cyc .goal{box-shadow:0 0 0 3px var(--accent)}
.count{display:flex;gap:16px;color:var(--muted);font-size:15px;font-variant-numeric:tabular-nums}
.count b{color:var(--ink);font-size:18px}
"""
main=r"""
<div class="qhead"><h2 id="title"></h2><span id="meta"></span></div>
<div class="cyc" id="cyc"></div>
<div class="stage"><div class="wheel" id="wheel"></div></div>
<div class="count"><span>已按 <b id="moves">0</b> 次</span><span>最少約需 <b id="par">–</b> 次</span></div>
<p class="msg" id="msg" aria-live="polite"></p>
<div class="actions"><button class="btn" id="hintBtn">提示一步</button><button class="btn" id="undoBtn">復原</button><button class="btn" id="resetBtn">重來</button><button class="btn primary" id="newBtn">換一盤</button></div>
"""
aside=r"""
<h3>玩法</h3>
<ul>
<li>點一格，<b>它和上下左右四格</b>都會沿著生態循環往前走一步：太陽 → 海洋 → 雨 → 大地 → 森林 → 再回到太陽。</li>
<li>目標是讓整個盤面<b>全部變成森林</b>。</li>
<li>同一格按五次會繞完一圈回到原樣，所以每一格最多只需要按四次。</li>
<li>按的順序不影響結果，只有每一格按了幾次有關係。</li>
</ul>
<h3>小技巧</h3>
<ul>
<li>先由上往下一列一列處理：用下一列的按鈕，把上一列調成森林。</li>
<li>最後一列剩下的狀態，決定了第一列該怎麼按。這就是「熄燈遊戲」的經典解法。</li>
</ul>
<p>每一盤都是從全是森林的盤面，倒著按亂而來，所以一定解得開。提示用的是模 5 的線性代數，直接算出每一格該按幾次。</p>
"""
js=r"""
const SPEC={l:{n:3,k:[3,4]},m:{n:4,k:[5,7]},h:{n:5,k:[9,12]}};
const GOAL=4; // forest
function affects(n,i){return [i,...nb4(n,i)]}
function solve(n,cur){ // returns presses x (mod 5) with A x = goal - cur
  const N2=n*n,inv=[0,1,3,2,4],M=[];
  for(let j=0;j<N2;j++){const row=Array(N2+1).fill(0);for(let i=0;i<N2;i++)if(affects(n,i).includes(j))row[i]=1;row[N2]=((GOAL-cur[j])%5+5)%5;M.push(row)}
  let r=0;const piv=[];
  for(let c=0;c<N2&&r<N2;c++){let p=-1;for(let k=r;k<N2;k++)if(M[k][c]){p=k;break}if(p<0)continue;[M[r],M[p]]=[M[p],M[r]];
    const iv=inv[M[r][c]];for(let k=0;k<=N2;k++)M[r][k]=M[r][k]*iv%5;
    for(let k=0;k<N2;k++)if(k!==r&&M[k][c]){const f=M[k][c];for(let q=0;q<=N2;q++)M[k][q]=((M[k][q]-f*M[r][q])%5+5)%5}
    piv.push(c);r++}
  for(let k=r;k<N2;k++)if(M[k][N2])return null;
  // free variables set to 0; try all combos of free variables when few, to find fewer presses
  const free=[...Array(N2).keys()].filter(c=>!piv.includes(c));
  let best=null;const tries=Math.min(5**free.length,3125);
  for(let t=0;t<tries;t++){const x=Array(N2).fill(0);let q=t;free.forEach(f=>{x[f]=q%5;q=Math.floor(q/5)});
    piv.forEach((c,k)=>{let v=M[k][N2];free.forEach(f=>{v-=M[k][f]*x[f]});x[c]=((v%5)+5)%5});
    const s=x.reduce((a,b)=>a+b,0);if(!best||s<best.s)best={x,s}}
  return best.x}
function generate(tier,seed){const R=rng(parseInt(seed,36)),{n,k}=SPEC[tier];const cur=Array(n*n).fill(GOAL);
  const cells=R.shuf([...Array(n*n).keys()]).slice(0,R.int(...k));for(const i of cells){const t=R.int(1,4);for(let q=0;q<t;q++)for(const j of affects(n,i))cur[j]=(cur[j]+4)%5}
  if(cur.every(v=>v===GOAL))return generate(tier,newSeed());
  return {n,start:cur,seed}}
let tier=store.get('g18-tier','l'),G=null,cur=null,moves=0,hist=[],fx=[],hl=-1,par=0,done=false;
function start(){G=generate(tier,newSeed());cur=[...G.start];moves=0;hist=[];fx=[];hl=-1;done=false;par=solve(G.n,cur).reduce((a,b)=>a+b,0);msg('');draw()}
function msg(t,c=''){$('msg').textContent=t;$('msg').className='msg '+c}
function draw(){const {n}=G;
  $('tiers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===tier));
  $('title').textContent=`${n}×${n} 轉盤`;$('meta').textContent=`盤號 ${tier}-${G.seed}`;
  $('cyc').innerHTML=CYC.map((e,k)=>tok(e,k===GOAL?'goal':'')).join('<i>→</i>')+'<i>→</i>'+tok('sun')+'<span style="color:var(--muted);font-size:14px;margin-left:6px">全部變成森林</span>';
  $('wheel').style.setProperty('--n',n);
  $('wheel').innerHTML=cur.map((v,i)=>`<button class="w ${fx.includes(i)?'fx':''} ${i===hl?'hl':''}" data-i="${i}" aria-label="第 ${Math.floor(i/n)+1} 行第 ${i%n+1} 格：${N(CYC[v])}">${tok(CYC[v])}</button>`).join('');
  $('moves').textContent=moves;$('par').textContent=par;$('undoBtn').disabled=!hist.length||done;$('hintBtn').disabled=done;fx=[];
}
function press(i){hist.push([...cur]);for(const j of affects(G.n,i))cur[j]=(cur[j]+1)%5;moves++;fx=affects(G.n,i);
  if(cur.every(v=>v===GOAL)){done=true;msg(`全部變成森林了！按了 ${moves} 次${moves<=par?'，是最少的按法':`（最少 ${par} 次）`}。`,'good')}}
$('wheel').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b||done)return;hl=-1;press(+b.dataset.i);if(!done)msg('');draw()});
$('hintBtn').addEventListener('click',()=>{if(done)return;const x=solve(G.n,cur);const i=x.findIndex(v=>v>0);if(i<0)return;press(i);hl=i;
  if(!done)msg(`按了發亮的那格。${x[i]>1?`這格還要再按 ${x[i]-1} 次，`:'這格已經按夠了，'}全盤還要 ${x.reduce((a,b)=>a+b,0)-1} 次。`);draw()});
$('undoBtn').addEventListener('click',()=>{if(!hist.length)return;cur=hist.pop();moves--;hl=-1;msg('');draw()});
$('resetBtn').addEventListener('click',()=>{cur=[...G.start];moves=0;hist=[];hl=-1;done=false;msg('');draw()});
$('newBtn').addEventListener('click',start);
$('tiers').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tier=b.dataset.t;store.set('g18-tier',tier);start()});
document.addEventListener('keydown',e=>{if(e.key==='z'||e.key==='Z')$('undoBtn').click()});
start();
"""
build('/home/claude/g18/index.html','五元轉盤','點一格，它和上下左右會沿著生態循環轉一步。把整個盤面都轉成森林。',
 'VOICE: crisp and mathematical, still warm | IDEA: a board of little seasonal dials turning together | PICTURE: the grid of element dials | COLOUR and TYPE: misty green, element colours lead; WenKai titles | LAYOUT: dials left, rules and strategy right',
 [('l','初階 3×3'),('m','中階 4×4'),('h','高階 5×5')],main,aside,css,js)
print('ok')
