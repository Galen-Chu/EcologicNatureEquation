// 五元環陣畫面：環形板、邊上產物即時顯示、陣心目標點亮（自原型移植）。
import { el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, init, step } from './rules';
import { BR, generate, productsOf, ringPos, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}

const TIER_NAME: Record<Tier, string> = { l: '初階', m: '中階', h: '高階' };

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('huanzhen');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let solved = false;

  const save = () => storeSave('huanzhen', { lastTier: tier, path: { solvedByTier } });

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
  const clearBtn = mkBtn('清空重排', 'clearBtn');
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
    title: '五元環陣',
    sub: '相鄰的兩個元素會照配方起反應。把元素排成一圈，讓所有反應的產物剛好是陣心要求的那些。',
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
    drawBoard();
    drawTray();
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

  function drawBoard(): void {
    const { level } = st;
    const pos = ringPos(level.n);
    const pr = productsOf(st.nodes, level.n);
    const board = document.createElement('div');
    board.className = 'board';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    const inner = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    inner.setAttribute('cx', '50');
    inner.setAttribute('cy', '50');
    inner.setAttribute('r', '19');
    inner.setAttribute('fill', 'var(--surface)');
    inner.setAttribute('stroke', 'var(--line)');
    inner.setAttribute('stroke-width', '0.4');
    inner.setAttribute('stroke-dasharray', '1.5 1');
    svg.appendChild(inner);
    pos.forEach((a, i) => {
      const b = pos[(i + 1) % level.n];
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(a.x));
      line.setAttribute('y1', String(a.y));
      line.setAttribute('x2', String(b.x));
      line.setAttribute('y2', String(b.y));
      line.setAttribute('stroke', 'var(--accent)');
      line.setAttribute('stroke-width', '0.6');
      svg.appendChild(line);
    });
    board.appendChild(svg);

    // 陣心：目標產物（取得的點亮）
    const have = pr.filter((x): x is string => !!x && x !== 'dead');
    const left = [...have];
    const core = document.createElement('div');
    core.className = 'core';
    core.setAttribute('aria-label', `陣心要求：${level.target.map((x) => el(x).name).join('、')}`);
    for (const id of level.target) {
      const j = left.indexOf(id);
      if (j >= 0) left.splice(j, 1);
      const span = document.createElement('span');
      span.className = j >= 0 ? 'got' : '';
      span.appendChild(elementToken(id));
      core.appendChild(span);
    }
    board.appendChild(core);

    // 邊上的產物
    pos.forEach((a, i) => {
      const b = pos[(i + 1) % level.n];
      const x = pr[i];
      const lab = document.createElement('span');
      if (x === 'dead') {
        lab.className = 'prod dead';
        lab.title = '沒有反應';
        lab.textContent = '✕';
      } else if (x) {
        lab.className = 'prod pop';
        lab.appendChild(elementToken(x));
      } else {
        lab.className = 'prod none';
      }
      lab.style.left = `${(a.x + b.x) / 2}%`;
      lab.style.top = `${(a.y + b.y) / 2}%`;
      board.appendChild(lab);
    });

    // 節點
    st.nodes.forEach((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `node${v ? ' full' : ''}${level.locked[i] ? ' lock' : ''}${st.hl === i ? ' hl' : ''}`;
      b.style.left = `${pos[i].x}%`;
      b.style.top = `${pos[i].y}%`;
      b.style.setProperty('--ns', `${({ 4: 18, 5: 17, 6: 15 } as Record<number, number>)[level.n] ?? 15}cqi`);
      b.dataset.node = String(i);
      b.setAttribute(
        'aria-label',
        `位置 ${i + 1}${v ? `：${el(v).name}` : '：空'}${level.locked[i] ? '（固定）' : ''}`,
      );
      if (v) b.appendChild(elementToken(v));
      board.appendChild(b);
    });
    stage.replaceChildren(board);
  }

  function drawTray(): void {
    below.replaceChildren();
    const label = document.createElement('p');
    label.className = 'label';
    label.textContent = '手上的元素：先點一個，再點環上的空位';
    const tray = document.createElement('div');
    tray.className = 'tray';
    const items = st.tray.filter(Boolean);
    if (!items.length) {
      const s = document.createElement('span');
      s.className = 'label';
      s.textContent = '全部放上去了';
      tray.appendChild(s);
    }
    st.tray.forEach((id, i) => {
      if (!id) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = st.sel === i ? 'sel' : '';
      b.dataset.tray = String(i);
      b.setAttribute('aria-label', el(id).name);
      b.appendChild(elementToken(id));
      tray.appendChild(b);
    });
    below.append(label, tray);
  }

  function buildIntro(): HTMLParagraphElement {
    const p = document.createElement('p');
    p.textContent = '相鄰的兩個元素會照配方起反應。把元素排成一圈，讓所有反應的產物剛好是陣心要求的那些。';
    return p;
  }

  function buildRules(): HTMLDivElement {
    const box = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = '規則';
    const ul = document.createElement('ul');
    for (const t of [
      '環上每兩個相鄰的元素，會在中間合成出一個產物。',
      '每一組都要有反應，產物要剛好湊齊陣心要求的元素，不多也不少。',
      '擺法不只一種，符合條件就算成功。',
    ]) {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    }
    const h32 = document.createElement('h3');
    h32.textContent = '這一陣用得到的配方';
    const ul2 = document.createElement('ul');
    for (const r of BR) {
      const li = document.createElement('li');
      li.textContent = `${el(r.a).name}＋${el(r.b).name}＝${el(r.result).name}`;
      ul2.appendChild(li);
    }
    const h33 = document.createElement('h3');
    h33.textContent = '難度';
    const ul3 = document.createElement('ul');
    for (const t of ['初階四個位置，固定一格。', '中階五個位置，固定一格。', '高階六個位置，沒有固定的元素。']) {
      const li = document.createElement('li');
      li.textContent = t;
      ul3.appendChild(li);
    }
    box.append(h3, ul, h32, ul2, h33, ul3);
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
    const nd = (e.target as HTMLElement).closest('[data-node]');
    if (!nd) return;
    st = step(st, { type: 'place', node: Number((nd as HTMLElement).dataset.node) });
    after();
  });
  below.addEventListener('click', (e) => {
    if (solved) return;
    const t = (e.target as HTMLElement).closest('[data-tray]');
    if (!t) return;
    st = step(st, { type: 'select', tray: Number((t as HTMLElement).dataset.tray) });
    drawTray();
    drawBoard();
  });
  hintBtn.addEventListener('click', () => {
    const before = JSON.stringify(st.nodes);
    st = step(st, { type: 'hint' });
    if (JSON.stringify(st.nodes) !== before) {
      setMsg('放好了一個位置（發亮的那個）。', '');
      after();
    }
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
