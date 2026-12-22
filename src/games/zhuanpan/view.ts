// 五元轉盤畫面：DOM 版自原型移植（含提示、復原、重來、換一盤、難度、最佳成績、鍵盤操作）。
import { CYCLE, el } from '../../core/elements';
import { gridKeyboardNav } from '../../core/input';
import { randomSeed } from '../../core/rng';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { actionsRow, buildShell, msgLine, qhead } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import type { Tier } from './rules';
import { GOAL, affects, init, status, step } from './rules';
import { generate } from './generator';
import { solve } from './solver';
import './game.css';
import '../../core/ui/base.css';

const TIER_LABEL: Record<Tier, string> = { l: '初階 3×3', m: '中階 4×4', h: '高階 5×5' };

export function mount(app: HTMLElement): void {
  initTheme();
  const save = loadSave('zhuanpan');
  let tier = (['l', 'm', 'h'] as const).includes(save.lastTier as Tier) ? (save.lastTier as Tier) : 'l';
  let level = generate(tier, randomSeed());
  let st = init(level);
  let par = 0;
  let fx: number[] = [];
  let hl = -1;

  // ── 版面 ──
  const q = qhead('');
  const cyc = document.createElement('div');
  cyc.className = 'cyc';
  cyc.id = 'cyc';
  const stage = document.createElement('div');
  stage.className = 'stage';
  const wheel = document.createElement('div');
  wheel.className = 'wheel';
  wheel.id = 'wheel';
  stage.appendChild(wheel);
  const count = document.createElement('div');
  count.className = 'count';
  const movesEl = document.createElement('span');
  const parEl = document.createElement('span');
  const bestEl = document.createElement('span');
  count.append(movesEl, parEl, bestEl);
  const msg = msgLine();

  const hintBtn = mkBtn('提示一步', 'hintBtn');
  const undoBtn = mkBtn('復原', 'undoBtn');
  const resetBtn = mkBtn('重來', 'resetBtn');
  const newBtn = mkBtn('換一盤', 'newBtn', true);
  const actions = actionsRow([hintBtn, undoBtn, resetBtn, newBtn]);

  const main = document.createElement('div');
  main.append(q.box, cyc, stage, count, msg, actions);

  const aside = document.createElement('div');
  aside.innerHTML = `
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
<h3>鍵盤</h3>
<ul>
<li><kbd>方向鍵</kbd> 移動焦點、<kbd>Enter</kbd> 按下、<kbd>Z</kbd> 復原、<kbd>R</kbd> 重來。</li>
</ul>`;

  const seg = segmented(
    (['l', 'm', 'h'] as Tier[]).map((v) => ({ v, t: TIER_LABEL[v] })),
    tier,
    (v) => changeTier(v),
  );
  const shell = buildShell({ title: '五元轉盤', sub: '點一格，它和上下左右會沿著生態循環轉一步。把整個盤面都轉成森林。', tiers: seg, main, aside });
  app.appendChild(shell.root);

  gridKeyboardNav(wheel, level.n);

  // ── 行為 ──
  function mkBtn(t: string, id: string, primary = false): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = primary ? 'btn primary' : 'btn';
    b.id = id;
    b.textContent = t;
    return b;
  }

  function setMsg(t: string, cls = ''): void {
    msg.textContent = t;
    msg.className = `msg ${cls}`.trim();
  }

  function newGame(): void {
    level = generate(tier, randomSeed());
    st = init(level);
    fx = [];
    hl = -1;
    par = solve(level.n, st.cur)?.reduce((a, b) => a + b, 0) ?? 0;
    setMsg('');
    draw();
  }

  function changeTier(v: Tier): void {
    tier = v;
    save.lastTier = v;
    storeSave('zhuanpan', save);
    newGame();
  }

  function apply(a: Parameters<typeof step>[1]): void {
    const before = st;
    st = step(st, a);
    if (st === before) return;
    if (a.type === 'press') fx = affects(level.n, a.i);
    if (status(st) === 'won') {
      const prevBest = save.best?.[tier];
      if (prevBest === undefined || st.moves < prevBest) {
        save.best = { ...save.best, [tier]: st.moves };
        storeSave('zhuanpan', save);
      }
      setMsg(
        `全部變成森林了！按了 ${st.moves} 次${st.moves <= par ? '，是最少的按法' : `（最少 ${par} 次）`}。`,
        'good',
      );
    } else {
      setMsg('');
    }
    draw();
  }

  wheel.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!b || st.done) return;
    hl = -1;
    apply({ type: 'press', i: Number(b.dataset.i) });
  });

  hintBtn.addEventListener('click', () => {
    if (st.done) return;
    const x = solve(level.n, st.cur);
    if (!x) return;
    const i = x.findIndex((v) => v > 0);
    if (i < 0) return;
    apply({ type: 'press', i });
    hl = i;
    if (status(st) !== 'won') {
      const rest = solve(level.n, st.cur)?.reduce((a, b) => a + b, 0) ?? 0;
      setMsg(`按了發亮的那格。${x[i] > 1 ? `這格還要再按 ${x[i] - 1} 次，` : '這格已經按夠了，'}全盤還要 ${rest} 次。`);
    }
    draw();
  });

  undoBtn.addEventListener('click', () => { hl = -1; apply({ type: 'undo' }); setMsg(''); draw(); });
  resetBtn.addEventListener('click', () => { hl = -1; apply({ type: 'reset' }); setMsg(''); draw(); });
  newBtn.addEventListener('click', newGame);

  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'z' || e.key === 'Z') undoBtn.click();
    else if (e.key === 'r' || e.key === 'R') resetBtn.click();
  });

  function draw(): void {
    syncSegmented(seg, tier);
    q.h2.textContent = `${level.n}×${level.n} 轉盤`;
    const best = save.best?.[tier];
    q.meta.textContent = `盤號 ${tier}-${level.seed}${best !== undefined ? `・最佳 ${best} 次` : ''}`;

    cyc.replaceChildren(
      ...CYCLE.flatMap((id, k) => {
        const nodes: Node[] = [elementToken(id, k === GOAL ? { cls: 'goal' } : undefined)];
        if (k < CYCLE.length - 1) {
          const i = document.createElement('i');
          i.textContent = '→';
          nodes.push(i);
        }
        return nodes;
      }),
    );
    const tail = document.createElement('i');
    tail.textContent = '→';
    const wrap = document.createElement('span');
    wrap.textContent = '　全部變成森林';
    wrap.style.color = 'var(--muted)';
    wrap.style.fontSize = '14px';
    cyc.append(tail, elementToken(CYCLE[0]), wrap);

    wheel.style.setProperty('--n', String(level.n));
    wheel.replaceChildren(
      ...st.cur.map((v, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `w ${fx.includes(i) ? 'fx' : ''} ${i === hl ? 'hl' : ''}`.trim();
        b.dataset.i = String(i);
        const r = Math.floor(i / level.n) + 1;
        const c = (i % level.n) + 1;
        b.setAttribute('aria-label', `第 ${r} 行第 ${c} 格：${el(CYCLE[v]).name}`);
        b.appendChild(elementToken(CYCLE[v]));
        return b;
      }),
    );
    fx = [];

    movesEl.innerHTML = `已按 <b id="moves">${st.moves}</b> 次`;
    parEl.innerHTML = `最少約需 <b id="par">${par}</b> 次`;
    bestEl.innerHTML = best !== undefined ? `最佳 <b>${best}</b> 次` : '';
    undoBtn.disabled = !st.hist.length || st.done;
    hintBtn.disabled = st.done;
  }

  newGame();
}
