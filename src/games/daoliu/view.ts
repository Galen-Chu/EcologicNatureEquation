// 五元導流畫面：網格尋路、路徑線條、符文與陣心（自原型移植）。
import { CYCLE, el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, init, progressText, step } from './rules';
import { generate, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}

const TIER_NAME: Record<Tier, string> = { l: '初階', m: '中階', h: '高階' };

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('daoliu');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let solved = false;

  const save = () => storeSave('daoliu', { lastTier: tier, path: { solvedByTier } });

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
  const clearBtn = mkBtn('回到起點', 'clearBtn');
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
    title: '五元導流',
    sub: '從左下角的太陽出發，每一步走到相鄰的格子，並且照生態循環的順序前進，最後抵達右上角的陣心。',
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
    const { level } = st;
    const fgrid = document.createElement('div');
    fgrid.className = 'fgrid';
    fgrid.style.setProperty('--n', String(level.n));

    const pts = st.path
      .map((i) => `${(i % level.n) + 0.5},${Math.floor(i / level.n) + 0.5}`)
      .join(' ');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${level.n} ${level.n}`);
    svg.setAttribute('aria-hidden', 'true');
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', pts);
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', 'var(--accent)');
    poly.setAttribute('stroke-width', '0.14');
    poly.setAttribute('stroke-linecap', 'round');
    poly.setAttribute('stroke-linejoin', 'round');
    poly.setAttribute('opacity', '0.8');
    svg.appendChild(poly);
    fgrid.appendChild(svg);

    level.grid.forEach((id, i) => {
      const k = st.path.indexOf(i);
      const rn = level.runes.includes(i);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `fcell${k >= 0 ? ' on' : ''}${i === level.goal ? ' goal' : ''}`;
      b.dataset.cell = String(i);
      b.setAttribute(
        'aria-label',
        `${el(id).name}${i === level.start ? '（起點）' : ''}${i === level.goal ? '（陣心）' : ''}${rn ? '（符文）' : ''}${k >= 0 ? `，第 ${k + 1} 步` : ''}`,
      );
      b.appendChild(elementToken(id));
      if (rn) {
        const r = document.createElement('i');
        r.className = `rune${k >= 0 ? ' got' : ''}`;
        r.setAttribute('aria-hidden', 'true');
        r.textContent = '◆';
        b.appendChild(r);
      }
      if (i === level.start) {
        const t = document.createElement('i');
        t.className = 'tag';
        t.setAttribute('aria-hidden', 'true');
        t.textContent = '起';
        b.appendChild(t);
      }
      if (i === level.goal) {
        const t = document.createElement('i');
        t.className = 'tag';
        t.setAttribute('aria-hidden', 'true');
        t.textContent = '陣';
        b.appendChild(t);
      }
      fgrid.appendChild(b);
    });
    stage.replaceChildren(fgrid);
  }

  function drawBelow(): void {
    below.replaceChildren();
    const p = document.createElement('p');
    p.className = 'label center';
    p.id = 'progressLine';
    const txt = progressText(st);
    const mkBold = txt.indexOf('，下一步要接');
    if (mkBold >= 0) {
      p.append(document.createTextNode(txt.slice(0, mkBold + 6)));
      const b = document.createElement('b');
      b.textContent = txt.slice(mkBold + 6).replace('。', '');
      b.style.color = 'var(--ink)';
      p.appendChild(b);
      p.append(document.createTextNode('。'));
    } else p.textContent = txt;
    p.append(document.createTextNode('點走過的格子可以退回那一步。'));
    below.appendChild(p);
  }

  function buildIntro(): HTMLParagraphElement {
    const p = document.createElement('p');
    p.textContent = '從左下角的太陽出發，每一步走到相鄰的格子，並且照生態循環的順序前進，最後抵達右上角的陣心。';
    return p;
  }

  function buildRules(): HTMLDivElement {
    const box = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = '規則';
    const cyc = document.createElement('div');
    cyc.className = 'cycle';
    CYCLE.forEach((id) => {
      cyc.appendChild(elementToken(id, { style: 'width:30px;height:30px;font-size:15px' }));
      const arrow = document.createElement('i');
      arrow.textContent = '→';
      cyc.appendChild(arrow);
    });
    cyc.appendChild(elementToken('sun', { style: 'width:30px;height:30px;font-size:15px' }));
    const ul = document.createElement('ul');
    for (const t of [
      '每一步都要走到上下左右相鄰、而且是循環中下一個元素的格子。',
      '同一格不能走兩次。',
      '標著 ◆ 的符文格全部都要經過，才能啟動陣心。',
      '路線不只一條，符合條件就算成功。',
    ]) {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    }
    const h32 = document.createElement('h3');
    h32.textContent = '難度';
    const ul2 = document.createElement('ul');
    for (const t of ['初階 5×5、兩個符文。', '中階 6×6、三個。', '高階 7×7、四個，路線也比較長。']) {
      const li = document.createElement('li');
      li.textContent = t;
      ul2.appendChild(li);
    }
    box.append(h3, cyc, ul, h32, ul2);
    return box;
  }

  function after(): void {
    const c = check(st);
    if (c?.ok && !solved) {
      solved = true;
      solvedByTier[tier] = (solvedByTier[tier] ?? 0) + 1;
      save();
      setMsg(c.text + '　按「換一陣」繼續。', 'good');
    } else if (c && !c.ok) setMsg(c.text, 'bad');
    else if (!solved) setMsg('');
    draw();
  }

  stage.addEventListener('click', (e) => {
    if (solved) return;
    const b = (e.target as HTMLElement).closest('[data-cell]');
    if (!b) return;
    st = step(st, { type: 'move', cell: Number((b as HTMLElement).dataset.cell) });
    after();
  });
  hintBtn.addEventListener('click', () => {
    st = step(st, { type: 'hint' });
    setMsg('沿正確路線推進一步（或退回正確的岔口）。', '');
    after();
  });
  clearBtn.addEventListener('click', () => {
    if (solved) return start(false);
    st = step(st, { type: 'clear' });
    setMsg('');
    draw();
  });
  newBtn.addEventListener('click', () => start());

  start();
}
