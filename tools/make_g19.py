import sys; sys.path.insert(0,'/home/claude/shell'); from build import build
css=r"""
.pipes{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));width:min(100%,460px);margin:0 auto;background:var(--bare);border-radius:12px;overflow:hidden;container-type:inline-size;box-shadow:inset 0 0 0 1px var(--line)}
.p{all:unset;aspect-ratio:1;position:relative;cursor:pointer;box-shadow:inset 0 0 0 .5px var(--line)}
.p svg{position:absolute;inset:0;width:100%;height:100%;transition:transform .15s ease-out}
.p .tok{position:absolute;inset:22%;font-size:calc(100cqi/var(--n)*.26)}
.p.lock{cursor:default;background:color-mix(in srgb,var(--wall) 22%,transparent)}
.p.hl{box-shadow:inset 0 0 0 3px var(--accent)}
.p:focus-visible{outline:3px solid var(--accent);outline-offset:-3px}
.count{display:flex;gap:16px;color:var(--muted);font-size:15px;font-variant-numeric:tabular-nums;flex-wrap:wrap}
.count b{color:var(--ink);font-size:18px}
.pipes.won{box-shadow:0 0 0 3px var(--accent)}
"""
main=r"""
<div class="qhead"><h2 id="title"></h2><span id="meta"></span></div>
<div class="stage"><div class="pipes" id="pipes"></div></div>
<div class="count"><span>灌溉的農田 <b id="fields">0</b></span><span>轉動 <b id="turns">0</b> 次</span></div>
<p class="msg" id="msg" aria-live="polite"></p>
<div class="actions"><button class="btn" id="hintBtn">提示一格</button><button class="btn" id="resetBtn">重來</button><button class="btn primary" id="newBtn">換一片田</button></div>
"""
aside=r"""
<h3>玩法</h3>
<ul>
<li>點一格水管，它會順時針轉 90 度；電腦按右鍵可以逆時針轉。</li>
<li>海洋是水源。和海洋接通的水管會變成藍色，接到水的<b>農田（大地）會長成森林</b>。</li>
<li>讓<b>每一根水管都接上水、而且沒有任何開口漏水</b>，就完成了。</li>
<li>高階有些水管被岩石固定住，不能轉動，可以拿來當推理的起點。</li>
</ul>
<h3>推理小技巧</h3>
<ul>
<li>盤面邊緣的水管不能朝外，角落的彎管只有一種擺法。</li>
<li>直管旁邊如果是牆，就只能順著牆放。</li>
</ul>
<p>每一片田都是程式先從海洋長出一棵連到每一格的水管網，再把每格隨機轉亂，所以一定能全部接通。</p>
"""
js=r"""
const U=1,Rt=2,D=4,L=8,DIRB=[U,Rt,D,L],DR=[[-1,0],[0,1],[1,0],[0,-1]],OPP={1:4,2:8,4:1,8:2};
const rot=(m,k)=>{for(let i=0;i<k;i++)m=((m<<1)|(m>>3))&15;return m};
const SPEC={l:{n:4,lock:0},m:{n:5,lock:0},h:{n:6,lock:3}};
function generate(tier,seed){const R=rng(parseInt(seed,36)),{n,lock}=SPEC[tier],N2=n*n;
  const src=R.pick([...Array(N2).keys()].filter(i=>{const r=Math.floor(i/n),c=i%n;return r>0&&c>0&&r<n-1&&c<n-1})||[0]);
  const m=Array(N2).fill(0),seen=new Set([src]),front=[];const push=i=>{for(let d=0;d<4;d++){const r=Math.floor(i/n)+DR[d][0],c=i%n+DR[d][1];if(r>=0&&c>=0&&r<n&&c<n)front.push([i,d,r*n+c])}};push(src);
  while(front.length){const k=Math.floor(R.f()*front.length),[i,d,j]=front.splice(k,1)[0];if(seen.has(j))continue;
    // avoid too many four-way crossings
    if(m[i]===15-DIRB[d]&&R.f()<.85)continue;
    seen.add(j);m[i]|=DIRB[d];m[j]|=OPP[DIRB[d]];push(j)}
  if(seen.size<N2)return generate(tier,newSeed());
  const locks=new Set(R.shuf([...Array(N2).keys()].filter(i=>i!==src&&[3,5,6,9,10,12].includes(m[i]))).slice(0,lock));
  const start=m.map((v,i)=>locks.has(i)||i===src?v:rot(v,R.int(0,3)));
  if(start.every((v,i)=>v===m[i]))return generate(tier,newSeed());
  return {n,sol:m,start,src,locks,seed}}
function flow(n,cur,src){const wet=new Set([src]),q=[src];let leaks=0;
  while(q.length){const i=q.pop();for(let d=0;d<4;d++){if(!(cur[i]&DIRB[d]))continue;const r=Math.floor(i/n)+DR[d][0],c=i%n+DR[d][1];
    if(r<0||c<0||r>=n||c>=n){leaks++;continue}const j=r*n+c;if(!(cur[j]&OPP[DIRB[d]])){leaks++;continue}if(!wet.has(j)){wet.add(j);q.push(j)}}}
  return {wet,leaks}}
let tier=store.get('g19-tier','l'),G=null,cur=null,turns=0,hl=-1,won=false,spin={};
function start(){G=generate(tier,newSeed());cur=[...G.start];turns=0;hl=-1;won=false;spin={};msg('');draw()}
function msg(t,c=''){$('msg').textContent=t;$('msg').className='msg '+c}
const isField=i=>i!==G.src&&[1,2,4,8].includes(G.sol[i]);
function svg(mask,wet){const col=wet?'#4C8FD6':'var(--line2)',w=wet?17:13;let s='';
  const ends=[[50,0],[100,50],[50,100],[0,50]];for(let d=0;d<4;d++)if(mask&DIRB[d])s+=`<line x1="50" y1="50" x2="${ends[d][0]}" y2="${ends[d][1]}" stroke="${col}" stroke-width="${w}" stroke-linecap="${'butt'}"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${s}<circle cx="50" cy="50" r="${w/2}" fill="${col}"/></svg>`}
function draw(){const {n,src}=G,F=flow(n,cur,src);
  $('tiers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===tier));
  $('title').textContent=`${n}×${n} 農地`;$('meta').textContent=`田號 ${tier}-${G.seed}`;
  const fields=[...cur.keys()].filter(isField);
  $('pipes').style.setProperty('--n',n);$('pipes').className='pipes '+(won?'won':'');
  $('pipes').innerHTML=cur.map((m,i)=>{const wet=F.wet.has(i);let inner=svg(m,wet);
    if(i===src)inner+=tok('sea');else if(isField(i))inner+=tok(wet?'forest':'earth');
    return `<button class="p ${G.locks.has(i)?'lock':''} ${i===hl?'hl':''}" data-i="${i}" aria-label="第 ${Math.floor(i/n)+1} 行第 ${i%n+1} 格${i===src?'，水源':isField(i)?'，農田':''}${wet?'，有水':''}${G.locks.has(i)?'，固定':''}">${inner}</button>`}).join('');
  $('fields').textContent=`${fields.filter(i=>F.wet.has(i)).length} / ${fields.length}`;$('turns').textContent=turns;$('hintBtn').disabled=won;
}
function check(){const F=flow(G.n,cur,G.src);if(F.wet.size===G.n*G.n&&!F.leaks){won=true;msg(`水路全部接通，每塊農田都長成森林了！轉了 ${turns} 次。`,'good')}}
function turn(i,k){if(won||i===G.src||G.locks.has(i))return;cur[i]=rot(cur[i],k);turns++;hl=-1;check();if(!won)msg('');draw()}
$('pipes').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)turn(+b.dataset.i,1)});
$('pipes').addEventListener('contextmenu',e=>{const b=e.target.closest('[data-i]');if(!b)return;e.preventDefault();turn(+b.dataset.i,3)});
$('hintBtn').addEventListener('click',()=>{if(won)return;const i=[...cur.keys()].find(i=>cur[i]!==G.sol[i]);if(i===undefined)return;cur[i]=G.sol[i];turns++;hl=i;check();if(!won)msg('把發亮的那格轉到正確的方向了。');draw()});
$('resetBtn').addEventListener('click',()=>{cur=[...G.start];turns=0;won=false;hl=-1;msg('');draw()});
$('newBtn').addEventListener('click',start);
$('tiers').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tier=b.dataset.t;store.set('g19-tier',tier);start()});
start();
"""
build('/home/claude/g19/index.html','五元引水','轉動水管，把海洋的水引到每一塊農田。接到水的農田會長成森林。',
 'VOICE: tidy and satisfying, an irrigation chore that clicks into place | IDEA: a field of clay pipes seen from above | PICTURE: the pipe grid, water turning the lines blue | COLOUR and TYPE: sandy soil ground, water blue, element tokens on source and fields; WenKai titles | LAYOUT: grid left, rules right',
 [('l','初階 4×4'),('m','中階 5×5'),('h','高階 6×6')],main,aside,css,js)
print('ok')
