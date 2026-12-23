// 五元拼地畫面：二選一地塊、地圖、交界產物、分數拆解、訂單卡（自原型移植）。
import { el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, hintText, init, over, step } from './rules';
import { BR, generate, scoreOf, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
  bestStars?: Record<string, number>;
}


export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('pindi');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  const bestStars: Record<string, number> = { ...((save0.path as Partial<Save>)?.bestStars ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));

  const save = () => storeSave('pindi', { lastTier: tier, path: { solvedByTier, bestStars } });

  const seg = segmented<Tier>(
    [
      { v: 'l', t: '初階 4×4' },
      { v: 'm', t: '中階 5×5' },
      { v: 'h', t: '高階 6×6' },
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

  const offer = document.createElement('div');
  offer.className = 'offer';
  offer.id = 'offer';

  const stage = document.createElement('div');
  stage.className = 'stage';
  const board = document.createElement('div');
  board.className = 'board';
  board.id = 'board';
  stage.appendChild(board);

  const score = document.createElement('div');
  score.className = 'score';
  score.id = 'score';

  const msg = msgLine();
  const hintBtn = mkBtn('提示一步', 'hintBtn');
  const undoBtn = mkBtn('復原上一步', 'undoBtn');
  const newBtn = mkBtn('新的一張地圖', 'newBtn', true);
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(hintBtn, undoBtn, newBtn);

  const main = document.createElement('div');
  main.append(head, offer, stage, score, msg, actions);

  const ordH = document.createElement('h3');
  ordH.textContent = '這張地圖的訂單';
  const orders = document.createElement('div');
  orders.className = 'orders';
  orders.id = 'orders';
  const playH = document.createElement('h3');
  playH.textContent = '玩法';
  const playUl = document.createElement('ul');
  for (const t of [
    '每一回合會出現兩塊地，挑一塊放到地圖的空地上。另一塊就捨棄了。',
    '相鄰的兩塊地如果有配方，就會在交界處長出產物，每個產物 +2 分。',
    '相鄰卻沒有配方（例如海洋接森林），會在交界出現紫色 ✕，每個 −1 分。',
    '每做出一種不同的產物，額外 +3 分。完成右邊的訂單，每張 +6 分。',
    '地圖填滿就結束。星等是和電腦比：電腦拿到同樣的地塊，用貪心的方式放，你的分數要追上它。',
  ]) {
    const li = document.createElement('li');
    li.textContent = t;
    playUl.appendChild(li);
  }
  const recH = document.createElement('h3');
  recH.textContent = '基本配方';
  const recUl = document.createElement('ul');
  recUl.id = 'recipes';
  const aside = document.createElement('div');
  aside.append(ordH, orders, playH, playUl, recH, recUl);

  const shell = buildShell({
    title: '五元拼地',
    sub: '每回合從兩塊地挑一塊放上地圖，相鄰地塊照配方長出產物得分。',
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
    setMsg('');
    draw();
  }

  function draw(): void {
    syncSegmented(seg, tier);
    const { n } = st.level;
    const S = scoreOf(st.level, st.g);
    title.textContent = over(st) ? '地圖完成' : `第 ${st.turn + 1} / ${st.level.offers.length} 回合`;
    meta.textContent = `地圖號 ${tier}-${seed}`;

    offer.replaceChildren();
    if (!over(st)) {
      const off = st.level.offers[st.turn];
      off.forEach((e, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.k = String(k);
        b.setAttribute('aria-pressed', String(st.pick === k));
        b.setAttribute('aria-label', `選${el(e).name}`);
        b.appendChild(elementToken(e));
        offer.appendChild(b);
      });
      const info = document.createElement('div');
      info.className = 'info';
      const e = off[st.pick];
      const partners = BR.filter((r) => r.a === e || r.b === e)
        .map((r) => el(r.a === e ? r.b : r.a).name)
        .join('、');
      info.innerHTML = `選一塊，再點地圖上的空地。<br>${el(e).name}可以和${partners}合成。${
        st.turn + 1 < st.level.offers.length
          ? `<br>下一回合：${st.level.offers[st.turn + 1].map((x) => el(x).name).join(' 或 ')}`
          : ''
      }`;
      offer.appendChild(info);
    } else {
      const info = document.createElement('div');
      info.className = 'info';
      info.textContent = '地圖填滿了。';
      offer.appendChild(info);
    }

    board.style.setProperty('--n', String(n));
    board.replaceChildren();
    const cells = document.createElement('div');
    cells.className = 'cells';
    for (let i = 0; i < n * n; i++) {
      const v = st.g[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `c${v === 'rock' ? ' rock' : v ? ' full' : ''}${st.level.preset.includes(i) ? ' pre' : ''}${
        i === st.last ? ' new' : ''
      }${st.hl === i ? ' hl' : ''}`;
      b.dataset.i = String(i);
      b.setAttribute('aria-label', v === 'rock' ? '岩石' : v ? el(v).name : '空地');
      if (v && v !== 'rock') b.appendChild(elementToken(v));
      cells.appendChild(b);
    }
    board.appendChild(cells);
    for (const x of S.ps) {
      const a = x.i;
      const b2 = x.j;
      const cx = ((((a % n) + (b2 % n)) / 2 + 0.5) * 100) / n;
      const cy = (((Math.floor(a / n) + Math.floor(b2 / n))) / 2 + 0.5) * 100 / n;
      const sp = document.createElement('span');
      sp.className = x.p ? 'edge' : 'edge x';
      sp.style.left = `${cx}%`;
      sp.style.top = `${cy}%`;
      if (x.p) sp.appendChild(elementToken(x.p));
      else sp.textContent = '✕';
      board.appendChild(sp);
    }

    score.replaceChildren();
    for (const [k, v] of [
      ['總分', String(S.total)],
      ['相鄰', String(S.adj)],
      ['多樣', String(S.variety)],
      ['訂單', String(S.ord)],
      ['電腦的分數', over(st) ? String(st.par) : '？'],
    ] as const) {
      const d = document.createElement('div');
      d.append(document.createTextNode(k));
      const b = document.createElement('b');
      b.textContent = v;
      d.appendChild(b);
      score.appendChild(d);
    }

    orders.replaceChildren(
      ...st.level.orders.map((o) => {
        const h = Math.min(o.c, S.made[o.e] ?? 0);
        const d = document.createElement('div');
        d.className = `ord${h >= o.c ? ' ok' : ''}`;
        d.appendChild(elementToken(o.e, { style: 'width:30px;height:30px;font-size:14px' }));
        d.append(document.createTextNode(`做出 ${o.c} 個${el(o.e).name}`));
        const b = document.createElement('b');
        b.textContent = `${h}/${o.c}`;
        d.appendChild(b);
        return d;
      }),
    );
    recUl.replaceChildren(
      ...BR.map((r) => {
        const li = document.createElement('li');
        li.textContent = `${el(r.a).name}＋${el(r.b).name}＝${el(r.result).name}`;
        return li;
      }),
    );
    hintBtn.disabled = over(st);
    undoBtn.disabled = !st.hist.length;
    const c = Object.values(solvedByTier).reduce((a, b) => a + b, 0);
    const prog = aside.querySelector('.prog');
    if (c) {
      const p = document.createElement('p');
      p.className = 'prog';
      p.textContent = `完成 ${c} 張地圖（最好星等 初${bestStars.l ?? 0} 中${bestStars.m ?? 0} 高${bestStars.h ?? 0}）`;
      prog ? prog.replaceWith(p) : aside.appendChild(p);
    } else prog?.remove();
  }

  offer.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-k]');
    if (!b) return;
    st = step(st, { type: 'select', k: Number((b as HTMLElement).dataset.k) });
    draw();
  });
  board.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-i]');
    if (!b || over(st)) return;
    const i = Number((b as HTMLElement).dataset.i);
    const before = st.turn;
    st = step(st, { type: 'place', i });
    if (st.turn === before) return;
    if (over(st)) {
      const c = check(st)!;
      const S = scoreOf(st.level, st.g);
      const st2 = S.total >= Math.ceil(st.par * 1.12) ? 3 : S.total >= st.par ? 2 : 1;
      solvedByTier[tier] = (solvedByTier[tier] ?? 0) + 1;
      bestStars[tier] = Math.max(bestStars[tier] ?? 0, st2);
      save();
      setMsg(c.text, 'good');
    } else {
      const d = st.diff ?? 0;
      setMsg(d > 0 ? `+${d} 分` : d < 0 ? `${d} 分` : '', d >= 0 ? 'good' : 'bad');
    }
    draw();
  });
  undoBtn.addEventListener('click', () => {
    st = step(st, { type: 'undo' });
    setMsg('');
    draw();
  });
  hintBtn.addEventListener('click', () => {
    st = step(st, { type: 'hint' });
    setMsg(hintText(st));
    draw();
  });
  newBtn.addEventListener('click', () => start());

  start();
}
