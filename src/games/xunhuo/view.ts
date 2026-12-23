// 五元尋火畫面：苔蘚格、感應範圍框、翻開/標記模式、右鍵與長按插旗、提示黑框（自原型移植）。
import { el, SENSING } from '../../core/elements';
import { randomSeed } from '../../core/rng';
import { loadSave, storeSave } from '../../core/storage';
import { gridKeyboardNav } from '../../core/input';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { actionsRow, buildShell, msgLine, qhead } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import type { Tier } from './rules';
import { area, init, status, step } from './rules';
import { generate } from './generator';
import { deduce } from './solver';
import './game.css';
import '../../core/ui/base.css';

const TIER_LABEL: Record<Tier, string> = { l: '初階 6×6', m: '中階 8×8', h: '高階 9×9' };
const WHY: Record<string, string> = {
  forest: '樹枝往四個斜角伸展',
  rain: '雨水往十字流開',
  sea: '海浪包圍四周',
  sun: '陽光一路照到邊',
  earth: '地脈往四方延伸兩格',
};
const TIER_ELS: Record<Tier, string[]> = { l: ['forest', 'rain', 'sea'], m: ['forest', 'rain', 'sea', 'sun'], h: ['forest', 'rain', 'sea', 'sun', 'earth'] };

export function mount(app: HTMLElement): void {
  initTheme();
  const save = loadSave('xunhuo');
  let tier = (['l', 'm', 'h'] as const).includes(save.lastTier as Tier) ? (save.lastTier as Tier) : 'l';
  let st = init(generate(tier, randomSeed()));
  let mode: 'dig' | 'flag' = 'dig';
  let sel = -1;
  let hlCell = -1;
  let src: number[] = [];

  const q = qhead('');
  const stats = document.createElement('div');
  stats.className = 'stats';
  const leftEl = document.createElement('span');
  const missEl = document.createElement('span');
  stats.append(leftEl, missEl);
  q.box.append(stats);
  const stage = document.createElement('div');
  stage.className = 'stage';
  const board = document.createElement('div');
  board.id = 'board';
  stage.appendChild(board);
  const msg = msgLine();
  const modeSeg = segmented(
    [
      { v: 'dig', t: '翻開' },
      { v: 'flag', t: '標記火種' },
    ],
    mode,
    (m) => {
      mode = m as 'dig' | 'flag';
      draw();
    },
    '點擊時',
  );
  modeSeg.id = 'modeSeg';
  const hintBtn = document.createElement('button');
  hintBtn.type = 'button';
  hintBtn.className = 'btn';
  hintBtn.id = 'hintBtn';
  hintBtn.textContent = '提示一步';
  const newBtn = document.createElement('button');
  newBtn.type = 'button';
  newBtn.className = 'btn primary';
  newBtn.id = 'newBtn';
  newBtn.textContent = '換一片林地';
  const ctl = document.createElement('div');
  ctl.className = 'ctl';
  ctl.append(modeSeg, actionsRow([hintBtn, newBtn]));
  const main = document.createElement('div');
  main.append(q.box, stage, msg, ctl);

  const aside = document.createElement('div');
  const h3 = document.createElement('h3');
  h3.textContent = '感應範圍';
  const p1 = document.createElement('p');
  p1.innerHTML = '翻開的格子會顯示一種元素和一個數字：數字是它<b>感應範圍</b>內有幾個火種。點一下翻開的格子，盤面上會框出它的範圍。';
  const shapes = document.createElement('div');
  shapes.className = 'shapes';
  shapes.id = 'shapes';
  const h3b = document.createElement('h3');
  h3b.textContent = '玩法';
  const ul = document.createElement('ul');
  ul.innerHTML = `
<li>翻開你確定安全的格子。翻到火種算一次失誤，那個火種會被撲滅並留在盤面上。</li>
<li>確定是火種的格子，用「標記火種」模式插上記號。電腦可以按右鍵，手機可以長按。</li>
<li>翻開所有安全的格子就完成了。失誤越少越好。</li>
<li>「提示一步」會告訴你下一格能推出什麼，以及是靠哪一格的線索推出來的。</li>`;
  const p2 = document.createElement('p');
  p2.textContent = '每一局都由程式先完整推理過一遍，確認只要從一開始翻開的格子出發，就能一路推理到底，完全不必用猜的。';
  aside.append(h3, p1, shapes, h3b, ul, p2);

  const seg = segmented(
    (['l', 'm', 'h'] as Tier[]).map((v) => ({ v, t: TIER_LABEL[v] })),
    tier,
    (v) => {
      tier = v;
      save.lastTier = v;
      storeSave('xunhuo', save);
      newGame();
    },
  );
  const shell = buildShell({ title: '五元尋火', sub: '林地藏著火種，翻開安全格；每種元素用自己的範圍感應火種數量。', tiers: seg, main, aside });
  app.appendChild(shell.root);
  gridKeyboardNav(board, st.level.n);

  function setMsg(t: string, cls = ''): void {
    msg.textContent = t;
    msg.className = `msg ${cls}`.trim();
  }
  function newGame(): void {
    st = init(generate(tier, randomSeed()));
    mode = 'dig';
    sel = -1;
    hlCell = -1;
    src = [];
    setMsg(`一開始先幫你翻開了 ${st.level.giv.length} 格。點一下有數字的格子，看看它的感應範圍。`);
    draw();
  }

  function reveal(i: number): void {
    const before = st;
    st = step(st, { type: 'reveal', i });
    if (st === before) return;
    if (st.level.fire[i] && st.miss > before.miss) setMsg('那裡是火種！已經撲滅，算一次失誤。', 'bad');
    else setMsg('');
    if (status(st) === 'won') {
      const prev = save.best?.[tier];
      if (prev === undefined || st.miss < prev) {
        save.best = { ...save.best, [tier]: st.miss };
        storeSave('xunhuo', save);
      }
      setMsg(
        `林地安全了！失誤 ${st.miss} 次${st.helps ? `，用了 ${st.helps} 次提示` : ''}。${st.miss === 0 && !st.helps ? '完美的推理！' : ''}`,
        'good',
      );
    }
  }

  function onCell(i: number, asFlag: boolean): void {
    if (st.done) return;
    hlCell = -1;
    src = [];
    if (st.st[i] === 1) {
      sel = sel === i ? -1 : i;
      draw();
      return;
    }
    if (st.st[i] === 2) return;
    if (asFlag || mode === 'flag') st = step(st, { type: 'flag', i });
    else reveal(i);
    draw();
  }

  board.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!b) return;
    if (longPressed) {
      longPressed = false;
      return;
    }
    onCell(Number(b.dataset.i), false);
  });
  board.addEventListener('contextmenu', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!b) return;
    e.preventDefault();
    onCell(Number(b.dataset.i), true);
  });
  let lp: number | undefined;
  let longPressed = false;
  board.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!b) return;
    longPressed = false;
    const i = Number(b.dataset.i);
    lp = window.setTimeout(() => {
      longPressed = true;
      onCell(i, true);
      navigator.vibrate?.(20);
    }, 450);
  });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const)
    board.addEventListener(t, () => window.clearTimeout(lp));

  hintBtn.addEventListener('click', () => {
    if (st.done) return;
    st = { ...st, helps: st.helps + 1 };
    const s2 = [...st.st];
    st.flags.forEach((f, i) => {
      if (f && st.level.fire[i]) s2[i] = 2;
    });
    const d = deduce(st.level, s2);
    if (!d) {
      const g = st.st.findIndex((v, i) => !st.level.fire[i] && v !== 1);
      st = step(st, { type: 'reveal', i: g });
      hlCell = g;
      sel = -1;
      src = [];
      setMsg('幫你翻開了一格。');
      if (status(st) === 'won') setMsg(`林地安全了！失誤 ${st.miss} 次。`, 'good');
      draw();
      return;
    }
    hlCell = d.cell;
    src = d.src;
    sel = d.src.length === 1 ? d.src[0] : -1;
    if (d.fire) {
      st = step(st, { type: 'flag', i: d.cell });
      setMsg(
        d.src.length
          ? `發亮的那格一定是火種，已幫你標記。看看${d.src.length > 1 ? '這兩格黑框線索放在一起' : '黑框那格的線索'}就知道為什麼。`
          : '剩下的格子全部都是火種。',
      );
    } else {
      reveal(d.cell);
      if (!st.done)
        setMsg(
          d.src.length
            ? `發亮的那格一定安全，已幫你翻開。依據是${d.src.length > 1 ? '這兩格黑框線索放在一起看' : '黑框那格的線索'}。`
            : '火種已經全部找到，剩下的都安全。',
        );
    }
    draw();
  });
  newBtn.addEventListener('click', newGame);

  function draw(): void {
    syncSegmented(seg, tier);
    for (const b of modeSeg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.t === mode));
    const { n, el: els, num, fire } = st.level;
    q.h2.textContent = `${TIER_LABEL[tier].split(' ')[0]}・${n}×${n}`;
    const best = save.best?.[tier];
    q.meta.textContent = `盤號 ${tier}-${st.level.seed}${best !== undefined ? `・最佳失誤 ${best} 次` : ''}`;
    const ar = new Set(sel >= 0 ? area(n, els[sel], sel) : []);
    const known = st.st.filter((v) => v === 2).length + st.flags.filter(Boolean).length;
    leftEl.innerHTML = `剩餘火種 <b id="left">${st.level.total - known}</b>`;
    missEl.innerHTML = `失誤 <b id="miss">${st.miss}</b>`;
    const grid = document.createElement('div');
    grid.className = 'board';
    grid.style.setProperty('--n', String(n));
    for (let i = 0; i < n * n; i++) {
      const b = document.createElement('button');
      const cls = ['t'];
      let lab: string;
      if (st.st[i] === 1) {
        cls.push('open', 'clue');
        const e = el(els[i]);
        const g = document.createElement('span');
        g.className = 'g';
        g.textContent = e.glyph;
        const numEl = document.createElement('span');
        numEl.className = 'num';
        numEl.style.background = e.color;
        numEl.style.color = e.text_color;
        numEl.textContent = String(num[i]);
        b.append(g, numEl);
        lab = `${e.name}，感應到 ${num[i]} 個火種`;
      } else if (st.st[i] === 2) {
        cls.push('boom');
        lab = '翻到的火種';
      } else if (st.done && fire[i]) {
        cls.push('fire-end');
        lab = '火種';
      } else {
        cls.push('hid');
        if (st.flags[i]) cls.push('flag');
        lab = st.flags[i] ? '標記為火種' : '未翻開';
      }
      if (ar.has(i)) cls.push('area');
      if (i === sel) cls.push('src');
      if (src.includes(i) && i !== sel) cls.push('src');
      if (i === hlCell) cls.push('hl');
      if (st.done && st.flags[i] && !fire[i]) cls.push('wrongflag');
      b.className = cls.join(' ');
      b.dataset.i = String(i);
      b.setAttribute('aria-label', `第 ${Math.floor(i / n) + 1} 行第 ${(i % n) + 1} 格：${lab}`);
      grid.appendChild(b);
    }
    board.replaceChildren(grid);
    // 感應範圍圖例
    if (!shapes.childElementCount) {
      for (const k of TIER_ELS[tier]) shapes.appendChild(shapeCard(k));
    }
    hintBtn.disabled = st.done;
  }

  function shapeCard(k: string): HTMLDivElement {
    const e = el(k);
    const card = document.createElement('div');
    card.className = 'shape';
    const mini = document.createElement('div');
    mini.className = 'mini';
    mini.setAttribute('aria-hidden', 'true');
    const offsets = SENSING[k].offsets;
    for (let r = -3; r <= 3; r++)
      for (let c = -3; c <= 3; c++) {
        const on =
          k === 'sun' ? (!r || !c) && (r || c) : Array.isArray(offsets) && offsets.some(([a, b2]) => a === r && b2 === c);
        const i = document.createElement('i');
        if (on) i.className = 'on';
        if (!r && !c) {
          i.className = 'me';
          i.style.background = e.color;
        }
        mini.appendChild(i);
      }
    const info = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = e.name;
    const s = document.createElement('span');
    s.innerHTML = `${SENSING[k].label}<br>${WHY[k]}`;
    info.append(b, s);
    card.append(mini, info);
    return card;
  }

  newGame();
}
