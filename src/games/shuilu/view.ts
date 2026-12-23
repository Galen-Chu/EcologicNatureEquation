// 五元水路畫面：格線、粗水路折線、端點元素、產物小圓（自原型移植）。
import { el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, init, isDone, prodOf, statusOf, step } from './rules';
import { BR, generate, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}

const tokColor = (id: string): string => (el(id).color.startsWith('linear') ? '#9B6BD6' : el(id).color);

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('shuilu');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let solved = false;

  const save = () => storeSave('shuilu', { lastTier: tier, path: { solvedByTier } });

  const seg = segmented<Tier>(
    [
      { v: 'l', t: '初階 5×5' },
      { v: 'm', t: '中階 6×6' },
      { v: 'h', t: '高階 7×7' },
    ],
    tier,
    (t) => {
      tier = t;
      save();
      start();
    },
  );
  seg.id = 'tiers';

  const title = document.createElement('h2');
  title.id = 'title';
  const meta = document.createElement('span');
  meta.id = 'meta';
  const head = document.createElement('div');
  head.className = 'qhead';
  head.append(title, meta);

  const tLabel = document.createElement('p');
  tLabel.className = 'label';
  tLabel.textContent = '要合成出這些元素：';
  const targets = document.createElement('div');
  targets.className = 'targets';
  targets.id = 'targets';

  const stage = document.createElement('div');
  stage.className = 'stage';
  const board = document.createElement('div');
  board.className = 'board';
  board.id = 'board';
  stage.appendChild(board);

  const msg = msgLine();
  const hintBtn = mkBtn('提示一條', 'hintBtn');
  const clearBtn = mkBtn('清空', 'clearBtn');
  const newBtn = mkBtn('換一題', 'newBtn', true);
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(hintBtn, clearBtn, newBtn);

  const main = document.createElement('div');
  main.append(head, tLabel, targets, stage, msg, actions);

  const playH = document.createElement('h3');
  playH.textContent = '玩法';
  const playUl = document.createElement('ul');
  for (const t of [
    '從一個元素出發，按住拖曳畫出水路，連到另一個元素。兩端的元素會沿著水路相遇，照配方合成出新元素。',
    '所有水路的產物，要剛好湊齊上方要求的元素。哪兩個端點該連在一起，要自己推理。',
    '水路不能交叉，而且最後每一格都要有水路經過。',
    '拖回走過的格子可以退回；從別條水路上畫過去，會把那條截斷。',
  ]) {
    const li = document.createElement('li');
    li.textContent = t;
    playUl.appendChild(li);
  }
  const recH = document.createElement('h3');
  recH.textContent = '用得到的配方';
  const recUl = document.createElement('ul');
  recUl.id = 'recipes';
  const note = document.createElement('p');
  note.textContent = '每一題都由程式先畫出一組填滿整個盤面的水路，再把兩端換成配方的材料，所以一定有解。';
  const aside = document.createElement('div');
  aside.append(playH, playUl, recH, recUl, note);

  const shell = buildShell({
    title: '五元水路',
    sub: '從一個元素畫出水路連到另一個元素，讓它們在水路上相遇合成。所有水路要填滿整個盤面。',
    tiers: seg,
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
    syncSegmented(seg, tier);
    const { n } = st.level;
    const S = statusOf(st);
    title.textContent = `${n}×${n}・${st.level.targets.length} 條水路`;
    meta.textContent = `題號 ${tier}-${seed}`;
    const cnt: Record<string, number> = {};
    st.level.targets.forEach((x) => (cnt[x] = (cnt[x] ?? 0) + 1));
    const got: Record<string, number> = {};
    S.have.forEach((x) => {
      if (x) got[x] = (got[x] ?? 0) + 1;
    });
    targets.replaceChildren(
      ...Object.entries(cnt).map(([e, c]) => {
        const s = document.createElement('span');
        s.className = `tg${Math.min(c, got[e] ?? 0) >= c ? ' ok' : ''}`;
        s.appendChild(elementToken(e, { style: 'width:30px;height:30px;font-size:14px' }));
        s.append(el(e).name);
        const b = document.createElement('b');
        b.textContent = `${Math.min(c, got[e] ?? 0)}/${c}`;
        s.appendChild(b);
        return s;
      }),
    );

    board.style.setProperty('--n', String(n));
    board.replaceChildren();
    const cells = document.createElement('div');
    cells.className = 'cells';
    for (let i = 0; i < n * n; i++) {
      const d = document.createElement('i');
      if (i < n) d.classList.add('t');
      if (i % n === 0) d.classList.add('l');
      cells.appendChild(d);
    }
    board.appendChild(cells);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    const epMap = new Map(st.level.eps.map((x, i) => [x.cell, i]));
    const ctr = (i: number): string => `${((i % n) + 0.5) * (100 / n)},${(Math.floor(i / n) + 0.5) * (100 / n)}`;
    st.paths.forEach((p) => {
      if (!p.cells.length) return;
      const stEl = st.level.eps[epMap.get(p.cells[0])!]!.e;
      const dn = isDone(st, p);
      const pr = dn ? prodOf(st, p) : null;
      const col = dn ? (pr ? tokColor(pr) : 'var(--line2)') : tokColor(stEl);
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      poly.setAttribute('points', p.cells.map(ctr).join(' '));
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', col);
      poly.setAttribute('stroke-width', String(38 / n));
      poly.setAttribute('stroke-linecap', 'round');
      poly.setAttribute('stroke-linejoin', 'round');
      poly.setAttribute('opacity', dn ? '0.9' : '0.65');
      svg.appendChild(poly);
    });
    board.appendChild(svg);

    for (const x of st.level.eps) {
      const d = document.createElement('div');
      d.className = 'ep';
      d.style.left = `${((x.cell % n) * 100) / n}%`;
      d.style.top = `${(Math.floor(x.cell / n) * 100) / n}%`;
      d.appendChild(elementToken(x.e));
      board.appendChild(d);
    }
    st.paths.filter((p) => isDone(st, p)).forEach((p) => {
      const m = p.cells[Math.floor((p.cells.length - 1) / 2)];
      const pr = prodOf(st, p);
      const d = document.createElement('div');
      d.className = 'prod';
      d.style.left = `${((m % n) * 100) / n}%`;
      d.style.top = `${(Math.floor(m / n) * 100) / n}%`;
      if (pr) d.appendChild(elementToken(pr));
      else {
        const bad = document.createElement('span');
        bad.className = 'bad';
        bad.textContent = '✕';
        d.appendChild(bad);
      }
      board.appendChild(d);
    });

    recUl.replaceChildren(
      ...BR.map((r) => {
        const li = document.createElement('li');
        li.textContent = `${el(r.a).name}＋${el(r.b).name}＝${el(r.result).name}`;
        return li;
      }),
    );
    hintBtn.disabled = solved;
    const c = Object.values(solvedByTier).reduce((a, b) => a + b, 0);
    if (c) {
      const p = document.createElement('p');
      p.className = 'prog';
      p.textContent = `共解開 ${c} 題（初 ${solvedByTier.l ?? 0}／中 ${solvedByTier.m ?? 0}／高 ${solvedByTier.h ?? 0}）`;
      aside.appendChild(p);
    } else {
      aside.querySelector('.prog')?.remove();
    }
  }

  function cellAt(e: PointerEvent): number {
    const r = board.getBoundingClientRect();
    const n = st.level.n;
    const c = Math.floor(((e.clientX - r.left) / r.width) * n);
    const w = Math.floor(((e.clientY - r.top) / r.height) * n);
    if (c < 0 || w < 0 || c >= n || w >= n) return -1;
    return w * n + c;
  }

  function after(): void {
    const c = check(st);
    if (c?.ok && !solved) {
      solved = true;
      solvedByTier[tier] = (solvedByTier[tier] ?? 0) + 1;
      save();
      setMsg(c.text, 'good');
    } else if (c && !c.ok) setMsg(c.text, 'bad');
    draw();
  }

  board.addEventListener('pointerdown', (e) => {
    if (solved) return;
    const i = cellAt(e);
    if (i < 0) return;
    e.preventDefault();
    try {
      board.setPointerCapture(e.pointerId);
    } catch {
      /* 旧瀏覽器可略 */
    }
    st = step(st, { type: 'begin', cell: i });
    setMsg('');
    draw();
  });
  board.addEventListener('pointermove', (e) => {
    if (st.drawing === null) return;
    const i = cellAt(e);
    if (i < 0) return;
    const before = JSON.stringify(st.paths);
    st = step(st, { type: 'extend', cell: i });
    if (JSON.stringify(st.paths) !== before) draw();
  });
  const end = () => {
    if (st.drawing === null) return;
    st = step(st, { type: 'end' });
    after();
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  hintBtn.addEventListener('click', () => {
    st = step(st, { type: 'hint' });
    setMsg('畫好了一條正確的水路。', '');
    after();
  });
  clearBtn.addEventListener('click', () => {
    st = step(st, { type: 'clear' });
    solved = false;
    setMsg('');
    draw();
  });
  newBtn.addEventListener('click', () => start());

  start();
}
