// 五元星陣畫面：SVG 星陣、生／衝記號即時回饋、元素托盤（自原型移植）。
import { CYCLE, el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, init, step } from './rules';
import { generate, rel, ringPos, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}

const TIER_NAME: Record<Tier, string> = { l: '初階', m: '中階', h: '高階' };

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('xingzhen');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let solved = false;

  const save = () => storeSave('xingzhen', { lastTier: tier, path: { solvedByTier } });

  // ── 版面 ──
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
    title: '五元星陣',
    sub: '外圈和星線上的「生」「衝」記號，規定了兩端元素的關係。把元素擺進星陣，讓每個記號都成立。每一陣都是隨機生成的。',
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
      p.id = 'prog';
      p.textContent = `共解開 ${n} 陣（初 ${solvedByTier.l ?? 0}／中 ${solvedByTier.m ?? 0}／高 ${solvedByTier.h ?? 0}）`;
      rules.appendChild(p);
    }
  }

  function drawBoard(): void {
    const { level } = st;
    const pos = ringPos(level.n);
    const size = { 5: 17, 6: 16, 7: 14 }[level.n] ?? 14;
    const board = document.createElement('div');
    board.className = 'board';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', '50');
    circle.setAttribute('cy', '50');
    circle.setAttribute('r', '38');
    circle.setAttribute('fill', 'none');
    circle.setAttribute('stroke', 'var(--line)');
    circle.setAttribute('stroke-width', '0.3');
    svg.appendChild(circle);
    for (let ei = 0; ei < level.edges.length; ei++) {
      const { e } = level.edges[ei];
      const r = level.labels[ei];
      const a = pos[e[0]];
      const b = pos[e[1]];
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(a.x));
      line.setAttribute('y1', String(a.y));
      line.setAttribute('x2', String(b.x));
      line.setAttribute('y2', String(b.y));
      if (r) {
        line.setAttribute('stroke', r === 'gen' ? 'var(--accent)' : 'var(--clash)');
        line.setAttribute('stroke-width', '0.7');
        if (r === 'clash') line.setAttribute('stroke-dasharray', '2 1.4');
      } else {
        line.setAttribute('stroke', 'var(--line)');
        line.setAttribute('stroke-width', '0.45');
      }
      svg.appendChild(line);
    }
    board.appendChild(svg);

    for (let ei = 0; ei < level.edges.length; ei++) {
      const r = level.labels[ei];
      if (!r) continue;
      const { e } = level.edges[ei];
      const a = pos[e[0]];
      const b = pos[e[1]];
      const lab = document.createElement('span');
      const va = st.nodes[e[0]];
      const vb = st.nodes[e[1]];
      const cls = va && vb ? (rel(va, vb) === r ? 'ok' : 'bad') : '';
      lab.className = `elab ${r} ${cls}`.trim();
      lab.style.left = `${(a.x + b.x) / 2}%`;
      lab.style.top = `${(a.y + b.y) / 2}%`;
      const bb = document.createElement('b');
      bb.textContent = r === 'gen' ? '生' : '衝';
      lab.appendChild(bb);
      board.appendChild(lab);
    }

    st.nodes.forEach((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `node${v ? ' full' : ''}${level.locked[i] ? ' lock' : ''}${st.hl === i ? ' hl' : ''}`;
      b.style.left = `${pos[i].x}%`;
      b.style.top = `${pos[i].y}%`;
      b.style.setProperty('--ns', `${size}cqi`);
      b.dataset.node = String(i);
      b.setAttribute(
        'aria-label',
        `第 ${i + 1} 個位置${v ? `：${el(v).name}` : '：空'}${level.locked[i] ? '（固定）' : ''}`,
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
    label.textContent = '手上的元素：先點一個，再點陣上的空位';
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
    p.textContent =
      '外圈和星線上的記號，規定兩端元素的關係。把元素放進空位，讓每個記號都成立。';
    return p;
  }

  function buildRules(): HTMLDivElement {
    const box = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = '規則';
    const p = document.createElement('p');
    p.textContent = '元素沿著生態循環排成一圈：';
    const cyc = document.createElement('div');
    cyc.className = 'cycle';
    CYCLE.forEach((id, i) => {
      cyc.appendChild(elementToken(id, { style: 'width:30px;height:30px;font-size:15px' }));
      if (i < CYCLE.length) {
        const arrow = document.createElement('i');
        arrow.textContent = '→';
        cyc.appendChild(arrow);
      }
    });
    cyc.appendChild(elementToken('sun', { style: 'width:30px;height:30px;font-size:15px' }));
    const key = document.createElement('div');
    key.className = 'key';
    for (const [cls, txt] of [
      ['gen', '兩端在循環上相鄰'],
      ['clash', '兩端不相鄰，也不相同'],
    ] as const) {
      const s = document.createElement('span');
      const lab = document.createElement('span');
      lab.className = `elab ${cls}`;
      const bb = document.createElement('b');
      bb.textContent = cls === 'gen' ? '生' : '衝';
      lab.appendChild(bb);
      s.append(lab, document.createTextNode(txt));
      key.appendChild(s);
    }
    const ul = document.createElement('ul');
    for (const t of [
      '沒有記號的線沒有限制。',
      '外框加粗的是固定的元素，不能移動。',
      '每一陣都只有一種正確擺法。',
    ]) {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    }
    const h32 = document.createElement('h3');
    h32.textContent = '難度';
    const ul2 = document.createElement('ul');
    for (const t of ['初階：五角星，記號比較多。', '中階：六角星。', '高階：七角星，只留下剛好能解開的記號。']) {
      const li = document.createElement('li');
      li.textContent = t;
      ul2.appendChild(li);
    }
    box.append(h3, p, cyc, key, ul, h32, ul2);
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
