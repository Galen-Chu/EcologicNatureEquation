// 五元歐拉畫面：元素×等級雙軸方陣、調色盤、魔方陣揭示（自原型移植）。
import { el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { badCells, check, init, step } from './rules';
import { generate, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}

const TIER_NAME: Record<Tier, string> = { l: '初階', m: '中階', h: '高階' };

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('oula');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let solved = false;

  const save = () => storeSave('oula', { lastTier: tier, path: { solvedByTier } });

  const tiers = segmented<Tier>(
    [
      { v: 'l', t: '初階' },
      { v: 'm', t: '中階' },
      { v: 'h', t: '高階' },
    ],
    tier,
    (t) => {
      tier = t;
      save();
      start();
    },
  );
  tiers.id = 'tiers';

  const mTitle = document.createElement('h2');
  mTitle.id = 'mTitle';
  const mMeta = document.createElement('span');
  mMeta.id = 'mMeta';
  const head = document.createElement('div');
  head.className = 'qhead';
  head.append(mTitle, mMeta);

  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.id = 'stage';

  const below = document.createElement('div');
  below.id = 'below';

  const msg = msgLine();
  const hintBtn = mkBtn('提示一步', 'hintBtn');
  const clearBtn = mkBtn('清空重填', 'clearBtn');
  const newBtn = mkBtn('換一陣', 'newBtn', true);
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(hintBtn, clearBtn, newBtn);

  const main = document.createElement('div');
  main.append(head, stage, below, msg, actions);

  const rules = document.createElement('div');
  rules.id = 'rules';
  const aside = document.createElement('div');
  aside.append(rules);

  const shell = buildShell({
    title: '五元歐拉',
    sub: '每一格都有一種元素和一個等級（小圓點的數量）。每一行、每一列的元素不能重複，等級也不能重複，而且同一種「元素＋等級」的組合在整個方陣裡只能出現一次。',
    tiers,
    main,
    aside,
  });
  app.appendChild(shell.root);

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

  function start(newSeed = true): void {
    if (newSeed) seed = randomSeed();
    st = init(generate(tier, seed));
    solved = false;
    setMsg('');
    draw();
  }

  function draw(): void {
    syncSegmented(tiers, tier);
    mTitle.textContent = TIER_NAME[tier];
    mMeta.textContent = `陣號 ${seed}`;
    drawGrid();
    drawBelow();
    rules.replaceChildren(buildIntro(), buildRules());
    hintBtn.disabled = solved;
    const n = Object.values(solvedByTier).reduce((a, b) => a + b, 0);
    if (n) {
      const p = document.createElement('p');
      p.className = 'prog';
      p.textContent = `共解開 ${n} 陣（初 ${solvedByTier.l ?? 0}／中 ${solvedByTier.m ?? 0}／高 ${solvedByTier.h ?? 0}）`;
      rules.appendChild(p);
    }
  }

  function drawGrid(): void {
    const { n, giv, syms } = st.level;
    const { ent } = st;
    const bad = badCells(st);
    const grid = document.createElement('div');
    grid.className = 'eu';
    grid.style.setProperty('--n', String(n));
    ent.forEach((x, i) => {
      const fixed = giv[i].e >= 0 && giv[i].l >= 0;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `sq${fixed ? ' lock' : ''}${st.sel === i ? ' sel' : ''}${bad.has(i) ? ' bad' : ''}${st.hl === i ? ' hl' : ''}`;
      b.dataset.cell = String(i);
      b.setAttribute(
        'aria-label',
        `第 ${Math.floor(i / n) + 1} 行第 ${(i % n) + 1} 格：${x.e >= 0 ? el(syms[x.e]).name : '元素未填'}，${
          x.l >= 0 ? `等級 ${x.l + 1}` : '等級未填'
        }${fixed ? '（固定）' : ''}`,
      );
      if (x.e >= 0) b.appendChild(elementToken(syms[x.e]));
      else {
        const ghost = document.createElement('span');
        ghost.className = 'tok ghost';
        b.appendChild(ghost);
      }
      const pips = document.createElement('span');
      pips.className = `pips${x.l >= 0 ? '' : ' ghost'}`;
      const count = x.l >= 0 ? x.l + 1 : 1;
      for (let d = 0; d < count; d++) pips.appendChild(document.createElement('i'));
      b.appendChild(pips);
      grid.appendChild(b);
    });
    stage.replaceChildren(grid);
  }

  function drawBelow(): void {
    below.replaceChildren();
    if (st.done) {
      below.appendChild(buildReveal());
      return;
    }
    if (st.sel === null || st.sel < 0) return;
    const { n, syms, giv } = st.level;
    const { ent } = st;
    const g = giv[st.sel];
    const x = ent[st.sel];
    const label = document.createElement('p');
    label.className = 'label';
    label.textContent = `選中的格子：${g.e >= 0 ? '元素是固定的' : '點下面的元素填入'}，${
      g.l >= 0 ? '等級是固定的' : '點下面的等級填入（也可以按數字鍵）'
    }。再點一次可以清除。`;
    const palE = document.createElement('div');
    palE.className = 'pal';
    syms.forEach((s, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.e = String(k);
      b.disabled = g.e >= 0;
      b.setAttribute('aria-pressed', String(x.e === k));
      b.setAttribute('aria-label', el(s).name);
      b.appendChild(elementToken(s));
      palE.appendChild(b);
    });
    const palL = document.createElement('div');
    palL.className = 'pal';
    for (let k = 0; k < n; k++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.l = String(k);
      b.disabled = g.l >= 0;
      b.setAttribute('aria-pressed', String(x.l === k));
      b.setAttribute('aria-label', `等級 ${k + 1}`);
      const dots = document.createElement('span');
      dots.className = 'dots';
      for (let d = 0; d <= k; d++) dots.appendChild(document.createElement('i'));
      b.appendChild(dots);
      palL.appendChild(b);
    }
    below.append(label, palE, palL);
  }

  function buildReveal(): HTMLDivElement {
    const { n, syms } = st.level;
    const { ent } = st;
    const box = document.createElement('div');
    box.className = 'reveal-box';
    const p = document.createElement('p');
    const M = (n * (n * n + 1)) / 2;
    p.innerHTML = `<b>它其實是一個魔方陣。</b>把元素照 ${syms
      .map((s) => el(s).name)
      .join('、')} 的順序編成 0 到 ${n - 1}，算出「元素 × ${n} ＋ 等級」，每一行、每一列的總和都剛好是 ${M}。這就是歐拉用兩個拉丁方陣疊出魔方陣的方法。`;
    const nums = document.createElement('div');
    nums.className = 'nums';
    nums.style.gridTemplateColumns = `repeat(${n + 1}, minmax(0, 1fr))`;
    const v = ent.map((x) => x.e * n + x.l + 1);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const s = document.createElement('span');
        s.textContent = String(v[r * n + c]);
        nums.appendChild(s);
      }
      const sum = document.createElement('span');
      sum.className = 'sum';
      sum.textContent = String(M);
      nums.appendChild(sum);
    }
    for (let c = 0; c < n; c++) {
      const sum = document.createElement('span');
      sum.className = 'sum';
      sum.textContent = String(M);
      nums.appendChild(sum);
    }
    box.append(p, nums);
    return box;
  }

  function buildIntro(): HTMLParagraphElement {
    const p = document.createElement('p');
    p.textContent =
      '每一格都有一種元素和一個等級（小圓點的數量）。每一行、每一列的元素不能重複，等級也不能重複，而且同一種「元素＋等級」的組合在整個方陣裡只能出現一次。';
    return p;
  }

  function buildRules(): HTMLDivElement {
    const box = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = '規則';
    const ul = document.createElement('ul');
    for (const t of [
      '每一行、每一列裡，每種元素各出現一次，每個等級也各出現一次。',
      '「元素＋等級」的每一種組合，整個方陣只能出現一次。例如兩個「三點的太陽」就算衝突。',
      '有些格子會先給元素、有些先給等級，有些兩個都給（底色較深）。',
      '每一陣都只有一種填法。',
    ]) {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    }
    const h32 = document.createElement('h3');
    h32.textContent = '歐拉和 36 軍官問題';
    const p2 = document.createElement('p');
    p2.textContent =
      '1782 年，歐拉問：6 個軍團、每團 6 種軍階，共 36 名軍官，能不能排成 6×6 的方陣，讓每一行每一列的軍團和軍階都不重複？他猜做不到，這在 1900 年被證明了。但 3×3、4×4、5×5 都做得到，這裡用的就是這幾種大小。';
    const h33 = document.createElement('h3');
    h33.textContent = '難度';
    const ul3 = document.createElement('ul');
    for (const t of ['初階 3×3。', '中階 4×4。', '高階 5×5（五種元素全上場，線索最少）。']) {
      const li = document.createElement('li');
      li.textContent = t;
      ul3.appendChild(li);
    }
    box.append(h3, ul, h32, p2, h33, ul3);
    return box;
  }

  function after(): void {
    const c = check(st);
    if (c?.ok && !solved) {
      solved = true;
      solvedByTier[tier] = (solvedByTier[tier] ?? 0) + 1;
      save();
      setMsg(c.text, 'good');
    } else if (c && !c.ok) setMsg(c.text, 'bad');
    else if (!solved) setMsg('');
    draw();
  }

  stage.addEventListener('click', (e) => {
    const c = (e.target as HTMLElement).closest('[data-cell]');
    if (!c) return;
    st = step(st, { type: 'select', cell: Number((c as HTMLElement).dataset.cell) });
    draw();
  });
  below.addEventListener('click', (e) => {
    if (st.done) return;
    const b = (e.target as HTMLElement).closest('[data-e],[data-l]');
    if (!b || st.sel === null || st.sel < 0) return;
    const be = b as HTMLElement;
    if (be.dataset.e !== undefined) st = step(st, { type: 'setE', k: Number(be.dataset.e) });
    else st = step(st, { type: 'setL', k: Number(be.dataset.l) });
    after();
  });
  document.addEventListener('keydown', (e) => {
    if (st.done || st.sel === null || st.sel < 0) return;
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= st.level.n) {
      st = step(st, { type: 'setL', k: n - 1 });
      after();
    }
  });
  hintBtn.addEventListener('click', () => {
    const before = JSON.stringify(st.ent);
    st = step(st, { type: 'hint' });
    if (JSON.stringify(st.ent) !== before) {
      setMsg('填好了一格（發亮的那格）。', '');
      after();
    }
  });
  clearBtn.addEventListener('click', () => {
    if (st.done) return start(false);
    st = step(st, { type: 'clear' });
    solved = false;
    setMsg('');
    draw();
  });
  newBtn.addEventListener('click', () => start());

  start();
}
