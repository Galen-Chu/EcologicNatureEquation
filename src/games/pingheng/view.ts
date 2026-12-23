// 五元平衡畫面：3×3 方陣＋行列五點成分指示＋托盤（自原型移植）。
import { BASE_IDS, composition, el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, init, step } from './rules';
import { LINES, allSolutions, generate, lineInfo, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}

const TIER_NAME: Record<Tier, string> = { l: '初階', m: '中階', h: '高階' };
const CYC = BASE_IDS;

const compG = (id: string): string =>
  composition(id).length > 1 ? composition(id).map((b) => el(b).glyph).join('') : '';

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('pingheng');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let solved = false;

  const save = () => storeSave('pingheng', { lastTier: tier, path: { solvedByTier } });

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
    title: '五元平衡',
    sub: '把元素拆成基本成分後，每一行、每一列都要剛好有太陽、海洋、雨、大地、森林各一個。',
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
    const g = st.nodes;
    const bal = document.createElement('div');
    bal.className = 'bal';
    const cell = (i: number): HTMLButtonElement => {
      const v = g[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `sq${v ? ' full' : ''}${st.level.lock[i] ? ' lock' : ''}${st.hl === i ? ' hl' : ''}`;
      b.dataset.node = String(i);
      b.setAttribute(
        'aria-label',
        `第 ${Math.floor(i / 3) + 1} 行第 ${(i % 3) + 1} 格${v ? `：${el(v).name}` : '：空'}${st.level.lock[i] ? '（固定）' : ''}`,
      );
      if (v) {
        b.appendChild(elementToken(v));
        const small = document.createElement('small');
        small.textContent = compG(v) || '\u00A0';
        b.appendChild(small);
      }
      return b;
    };
    const ind = (l: number[], vertical: boolean): HTMLDivElement => {
      const x = lineInfo(l.map((i) => g[i]));
      const d = document.createElement('div');
      d.className = `ind${vertical ? ' v' : ''}${x.full ? ' ok' : x.over ? ' over' : ''}`;
      d.setAttribute('aria-label', x.full ? '平衡' : x.over ? '有重複的成分' : '尚未平衡');
      for (const b of CYC) {
        const i = document.createElement('i');
        const cnt = x.c[b] ?? 0;
        if (cnt > 1) i.className = 'dup';
        if (cnt) {
          i.style.background = el(b).color;
          i.style.borderColor = el(b).color;
        }
        d.appendChild(i);
      }
      return d;
    };
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) bal.appendChild(cell(r * 3 + c));
      bal.appendChild(ind(LINES[r], true));
    }
    for (let c = 0; c < 3; c++) bal.appendChild(ind(LINES[3 + c], false));
    const corner = document.createElement('span');
    bal.appendChild(corner);
    stage.replaceChildren(bal);
  }

  function drawTray(): void {
    below.replaceChildren();
    const label = document.createElement('p');
    label.className = 'label';
    label.textContent = `手上的元素：先點一個，再點空格。點格子裡的元素可以拿回來。小字是它的成分。${
      st.level.spare ? `其中有 ${st.level.spare} 個用不到。` : ''
    }`;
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
      const small = document.createElement('small');
      small.textContent = compG(id) || el(id).name;
      b.appendChild(small);
      tray.appendChild(b);
    });
    below.append(label, tray);
  }

  function buildIntro(): HTMLParagraphElement {
    const p = document.createElement('p');
    p.textContent = '把元素拆成基本成分後，每一行、每一列都要剛好有太陽、海洋、雨、大地、森林各一個。';
    return p;
  }

  function buildRules(): HTMLDivElement {
    const box = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = '規則';
    const ul = document.createElement('ul');
    for (const t of [
      '每個元素都能拆回基本元素，例如雲＝太陽＋海洋，雷＝太陽＋海洋＋雨。',
      '每一行、每一列拆開後，五種基本元素都要剛好出現一次。',
      '旁邊的五個小圓點會即時顯示這條線湊到了哪些成分，綠框代表平衡，紅框代表有成分重複。',
      '底色較深的格子是固定的。每一陣只有一種正確的填法。',
    ]) {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    }
    const h32 = document.createElement('h3');
    h32.textContent = '為什麼沒有對角線？';
    const p2 = document.createElement('p');
    p2.textContent = `我用程式把所有擺法都跑過一遍：只要求行和列，有 ${allSolutions().length} 種擺法；連兩條對角線也要求平衡的話，一種都沒有。所以這個方陣只看行和列。`;
    const h33 = document.createElement('h3');
    h33.textContent = '難度';
    const ul3 = document.createElement('ul');
    for (const t of [
      '初階給 5 格，手上的元素剛好用完。',
      '中階給 3 格，多 2 個用不到的元素。',
      '高階只給最少的格子，多 3 個干擾元素。',
    ]) {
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
      setMsg('填好了一格（發亮的那格）。', '');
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
