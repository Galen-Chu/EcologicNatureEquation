// 五元獻祭畫面：儀式隊列、祭壇格子、成分計量、庫存（自原型移植）。
import { BASE_IDS, ELEMENTS, composition, el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, init, step } from './rules';
import { generate, ringPos, tally, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}

const TIER_NAME: Record<Tier, string> = { l: '初階', m: '中階', h: '高階' };
const BASE = BASE_IDS;
const DERIVED = ELEMENTS.map((e) => e.id).filter((x) => !BASE.includes(x));

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('xianji');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let solved = false;

  const save = () => storeSave('xianji', { lastTier: tier, path: { solvedByTier } });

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
  const goBtn = mkBtn('啟動法陣', 'goBtn', true);
  goBtn.id = 'goBtn';
  const undoBtn = mkBtn('退回上一場儀式', 'undoBtn');
  const newBtn = mkBtn('換一場儀式', 'newBtn');
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(hintBtn, goBtn, undoBtn, newBtn);

  const main = document.createElement('div');
  main.append(head, stage, below, msg, actions);

  const rules = document.createElement('div');
  rules.id = 'rules';
  const aside = document.createElement('div');
  aside.append(rules);

  const shell = buildShell({
    title: '五元獻祭',
    sub: '每場儀式要召喚陣心的元素。放進祭壇的祭品，拆成基本元素後的總和，必須和目標的成分完全相同。',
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
    drawStage();
    drawBelow();
    rules.replaceChildren(buildIntro(), buildRules());
    hintBtn.disabled = solved;
    goBtn.disabled = solved;
    undoBtn.disabled = solved || !st.cur;
    const n = Object.values(solvedByTier).reduce((a, b) => a + b, 0);
    if (n) {
      const p = document.createElement('p');
      p.className = 'prog';
      p.textContent = `共解開 ${n} 場（初 ${solvedByTier.l ?? 0}／中 ${solvedByTier.m ?? 0}／高 ${solvedByTier.h ?? 0}）`;
      rules.appendChild(p);
    }
  }

  function drawStage(): void {
    stage.replaceChildren();
    // 儀式隊列
    const rits = document.createElement('div');
    rits.className = 'rits';
    st.level.targets.forEach((T, i) => {
      const s = document.createElement('span');
      s.className = `rit${i < st.cur ? ' done' : i === st.cur ? ' cur' : ''}`;
      s.appendChild(elementToken(T));
      const small = document.createElement('small');
      small.textContent = i < st.cur ? '完成' : i === st.cur ? '進行中' : '等待';
      s.appendChild(small);
      rits.appendChild(s);
      if (i < st.level.targets.length - 1) {
        const arrow = document.createElement('i');
        arrow.className = 'arrow';
        arrow.textContent = '→';
        rits.appendChild(arrow);
      }
    });
    stage.appendChild(rits);
    if (st.cur >= st.level.targets.length) {
      const p = document.createElement('p');
      p.className = 'label center';
      p.textContent = '所有儀式都完成了。';
      stage.appendChild(p);
      return;
    }
    const T = st.level.targets[st.cur];
    const n = st.slots.length;
    const pos = ringPos(n, 34);
    const board = document.createElement('div');
    board.className = 'board';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    const outer = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    outer.setAttribute('cx', '50');
    outer.setAttribute('cy', '50');
    outer.setAttribute('r', '34');
    outer.setAttribute('fill', 'none');
    outer.setAttribute('stroke', 'var(--accent)');
    outer.setAttribute('stroke-width', '0.5');
    svg.appendChild(outer);
    const inner = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    inner.setAttribute('cx', '50');
    inner.setAttribute('cy', '50');
    inner.setAttribute('r', '17');
    inner.setAttribute('fill', 'var(--surface)');
    inner.setAttribute('stroke', 'var(--clash)');
    inner.setAttribute('stroke-width', '0.5');
    inner.setAttribute('stroke-dasharray', '1.5 1');
    svg.appendChild(inner);
    pos.forEach((p2) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', '50');
      line.setAttribute('y1', '50');
      line.setAttribute('x2', String(p2.x));
      line.setAttribute('y2', String(p2.y));
      line.setAttribute('stroke', 'var(--line)');
      line.setAttribute('stroke-width', '0.35');
      svg.appendChild(line);
    });
    board.appendChild(svg);
    const altar = document.createElement('div');
    altar.className = 'altar';
    altar.appendChild(elementToken(T));
    const b = document.createElement('b');
    b.textContent = el(T).name;
    altar.appendChild(b);
    board.appendChild(altar);
    st.slots.forEach((v, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `node${v ? ' full' : ''}`;
      btn.style.left = `${pos[i].x}%`;
      btn.style.top = `${pos[i].y}%`;
      btn.style.setProperty('--ns', '15cqi');
      btn.dataset.slot = String(i);
      btn.setAttribute('aria-label', `祭品位置 ${i + 1}${v ? `：${el(v).name}` : '：空'}`);
      if (v) btn.appendChild(elementToken(v));
      board.appendChild(btn);
    });
    stage.appendChild(board);
  }

  function drawBelow(): void {
    below.replaceChildren();
    if (st.cur >= st.level.targets.length) return;
    const need = tally([st.level.targets[st.cur]]);
    const have = tally(st.slots.filter(Boolean) as string[]);
    const label = document.createElement('p');
    label.className = 'label';
    label.textContent = '成分：放入的祭品 / 目標需要';
    const meter = document.createElement('div');
    meter.className = 'meter';
    for (const b of BASE) {
      if (!need[b] && !have[b]) continue;
      const h = have[b] ?? 0;
      const q2 = need[b] ?? 0;
      const s = document.createElement('span');
      s.className = `mt${h === q2 ? ' ok' : h > q2 ? ' over' : ''}`;
      s.appendChild(elementToken(b, { style: 'width:28px;height:28px;font-size:14px' }));
      const bb = document.createElement('b');
      bb.textContent = `${h} / ${q2}`;
      s.appendChild(bb);
      meter.appendChild(s);
    }
    const label2 = document.createElement('p');
    label2.className = 'label';
    label2.textContent = '祭品庫存：點一下放上祭壇，點祭壇上的祭品可以拿回來。小字是它的成分。';
    const inv = document.createElement('div');
    inv.className = 'inv';
    const ids = ELEMENTS.map((e) => e.id).filter((id) => (st.inv[id] ?? 0) > 0);
    if (!ids.length) {
      const s = document.createElement('span');
      s.className = 'label';
      s.textContent = '庫存用完了';
      inv.appendChild(s);
    }
    for (const id of ids) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.dataset.inv = id;
      b.setAttribute('aria-label', `${el(id).name}，剩 ${st.inv[id]} 個`);
      b.appendChild(elementToken(id));
      const small = document.createElement('small');
      small.textContent = BASE.includes(id) ? el(id).name : composition(id).map((x) => el(x).glyph).join('');
      b.appendChild(small);
      const em = document.createElement('em');
      em.textContent = `×${st.inv[id]}`;
      b.appendChild(em);
      inv.appendChild(b);
    }
    below.append(label, meter, label2, inv);
  }

  function buildIntro(): HTMLParagraphElement {
    const p = document.createElement('p');
    p.textContent = '每場儀式要召喚陣心的元素。放進祭壇的祭品，拆成基本元素後的總和，必須和目標的成分完全相同。';
    return p;
  }

  function buildRules(): HTMLDivElement {
    const box = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = '規則';
    const ul = document.createElement('ul');
    for (const t of [
      '每個合成元素都可以拆回基本元素，例如雪＝雲＋山＝太陽、海洋、森林、大地。',
      '祭品拆開後的基本元素，數量要和目標完全一樣，多一個少一個都不行。',
      '祭壇的位置有限，常常得用合成元素才放得下。',
      '庫存是幾場儀式共用的，前面用錯了，後面可能就不夠。',
    ]) {
      const li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    }
    const h32 = document.createElement('h3');
    h32.textContent = '成分表';
    const ul2 = document.createElement('ul');
    for (const x of DERIVED) {
      const li = document.createElement('li');
      li.textContent = `${el(x).name}：${composition(x).map((b) => el(b).name).join('、')}`;
      ul2.appendChild(li);
    }
    const h33 = document.createElement('h3');
    h33.textContent = '難度';
    const ul3 = document.createElement('ul');
    for (const t of [
      '初階兩場儀式，祭壇多一個空位。',
      '中階三場。',
      '高階三場，目標更複雜，祭壇剛好放得下最精簡的組合，還有更多干擾的祭品。',
    ]) {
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
      setMsg(c.text + '　按「換一場儀式」繼續。', 'good');
    } else if (c && !c.ok) setMsg(c.text, c.cls ?? 'bad');
    else if (!solved) setMsg('');
    draw();
  }

  stage.addEventListener('click', (e) => {
    if (solved) return;
    const sl = (e.target as HTMLElement).closest('[data-slot]');
    if (!sl) return;
    st = step(st, { type: 'take', slot: Number((sl as HTMLElement).dataset.slot) });
    after();
  });
  below.addEventListener('click', (e) => {
    if (solved) return;
    const iv = (e.target as HTMLElement).closest('[data-inv]');
    if (!iv) return;
    st = step(st, { type: 'offer', id: (iv as HTMLElement).dataset.inv! });
    after();
  });
  goBtn.addEventListener('click', () => {
    if (solved) return;
    st = step(st, { type: 'go' });
    after();
  });
  undoBtn.addEventListener('click', () => {
    if (solved) return;
    st = step(st, { type: 'undo' });
    after();
  });
  hintBtn.addEventListener('click', () => {
    if (solved) return;
    st = step(st, { type: 'hint' });
    after();
  });
  newBtn.addEventListener('click', () => start());

  start();
}
