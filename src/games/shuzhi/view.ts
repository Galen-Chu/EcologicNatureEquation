// 五元數織畫面：線索邊欄、粗格線、調色盤、拖曳填色、完成去格線（自原型移植）。
import { el } from '../../core/elements';
import { randomSeed } from '../../core/rng';
import { loadSave, storeSave } from '../../core/storage';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { actionsRow, buildShell, msgLine, qhead } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import type { Tier } from './generator';
import { generate } from './generator';
import { init, step, wrongCells } from './module';
import type { NonoState } from './module';
import { clueOf, single, solveGrid } from './solver';
import './game.css';
import '../../core/ui/base.css';

const TIER_LABEL: Record<Tier, string> = { l: '初階 6×6', m: '中階 8×8', h: '高階 10×10' };

export function mount(app: HTMLElement): void {
  initTheme();
  const save = loadSave('shuzhi');
  let tier = (['l', 'm', 'h'] as const).includes(save.lastTier as Tier) ? (save.lastTier as Tier) : 'l';
  let st: NonoState;
  let wrongSet = new Set<number>();
  let hl = -1;
  let dragVal: number | null = null;
  let painted = new Set<number>();

  const q = qhead('');
  const stage = document.createElement('div');
  stage.className = 'stage';
  const board = document.createElement('div');
  board.id = 'board';
  stage.appendChild(board);
  const msg = msgLine();
  const pal = document.createElement('div');
  pal.className = 'pal';
  pal.id = 'pal';
  const checkBtn = mkBtn('檢查錯誤', 'checkBtn');
  const hintBtn = mkBtn('提示一格', 'hintBtn');
  const undoBtn = mkBtn('復原', 'undoBtn');
  const clearBtn = mkBtn('清空', 'clearBtn');
  const newBtn = mkBtn('換一幅', 'newBtn', true);
  const main = document.createElement('div');
  main.append(q.box, stage, msg, pal, actionsRow([checkBtn, hintBtn, undoBtn, clearBtn, newBtn]));

  const aside = document.createElement('div');
  const h3a = document.createElement('h3');
  h3a.textContent = '怎麼讀提示';
  const ul1 = document.createElement('ul');
  ul1.innerHTML = `
<li>每一行左邊、每一列上方的數字，是這條線上<b>依序</b>出現的色塊長度，顏色就是元素。</li>
<li><b>同色</b>的兩個色塊之間，至少隔一個空格；<b>不同色</b>的色塊可以緊貼在一起。</li>
<li>一條線填對了，它的數字會變淡。</li>`;
  const ex = document.createElement('div');
  ex.className = 'ex';
  ex.id = 'ex';
  const h3b = document.createElement('h3');
  h3b.textContent = '操作';
  const ul2 = document.createElement('ul');
  ul2.innerHTML = `
<li>選一種元素，點格子填入；按住拖曳可以一次填一整排。</li>
<li>用「✕」標記確定是空白的格子，幫助自己推理。</li>
<li>點同一格同一種顏色，可以清掉。</li>
<li>格子中間有小白點的是送你的線索，不能改。</li>`;
  const pNote = document.createElement('p');
  pNote.textContent = '每一幅都是程式隨機畫出的風景，並用解題程式確認：只靠邏輯推理就能解開，完全不用猜。推理不下去的地方，會直接送你幾格線索。';
  aside.append(h3a, ul1, ex, h3b, ul2, pNote);

  const seg = segmented(
    (['l', 'm', 'h'] as Tier[]).map((v) => ({ v, t: TIER_LABEL[v] })),
    tier,
    (v) => {
      tier = v;
      save.lastTier = v;
      storeSave('shuzhi', save);
      newGame();
    },
  );
  const shell = buildShell({ title: '五元數織', sub: '依每行每列的彩色數字填入元素，解開後出現一幅自然風景。', tiers: seg, main, aside });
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
  const colorOf = (v: number) => el(st.level.used[v - 1]!);
  function newGame(): void {
    st = init(generate(tier, randomSeed()));
    wrongSet = new Set();
    hl = -1;
    setMsg('');
    draw();
  }

  function applyAt(i: number): void {
    if (st.level.giv.has(i) || painted.has(i)) return;
    painted.add(i);
    st = step(st, { type: 'paint', i, val: dragVal! });
  }

  board.addEventListener('pointerdown', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!c || st.done) return;
    e.preventDefault();
    const i = Number(c.dataset.i);
    if (st.level.giv.has(i)) return;
    st = { ...st, hist: [...st.hist, [...st.cur]] };
    wrongSet = new Set();
    hl = -1;
    dragVal = st.cur[i] === st.tool ? 0 : st.tool;
    painted = new Set();
    applyAt(i);
    draw();
    (board.firstElementChild as HTMLElement).setPointerCapture?.(e.pointerId);
  });
  board.addEventListener('pointermove', (e) => {
    if (dragVal === null) return;
    const elm = document.elementFromPoint(e.clientX, e.clientY);
    const c = elm && (elm as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!c) return;
    applyAt(Number(c.dataset.i));
    draw();
  });
  const endDrag = () => {
    if (dragVal === null) return;
    dragVal = null;
    if (st.hist.length && st.hist[st.hist.length - 1]!.every((v, k) => v === st.cur[k])) {
      st = { ...st, hist: st.hist.slice(0, -1) };
    }
    if (st.done) onDone();
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  function onDone(): void {
    setMsg(`完成了！這是一幅「${st.level.name}」。${st.helps ? `（用了 ${st.helps} 次檢查或提示）` : ''}`, 'good');
    const solved = ((save.path?.solved as number | undefined) ?? 0) + 1;
    storeSave('shuzhi', { lastTier: tier, path: { solved } });
    save.path = { solved };
  }

  pal.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
    if (!b) return;
    st = step(st, { type: 'tool', v: Number(b.dataset.v) });
    draw();
  });
  undoBtn.addEventListener('click', () => {
    st = step(st, { type: 'undo' });
    wrongSet = new Set();
    draw();
  });
  clearBtn.addEventListener('click', () => {
    st = step(st, { type: 'clear' });
    wrongSet = new Set();
    setMsg('');
    draw();
  });
  checkBtn.addEventListener('click', () => {
    st = { ...st, helps: st.helps + 1 };
    wrongSet = new Set(wrongCells(st));
    setMsg(wrongSet.size ? `有 ${wrongSet.size} 格填錯了（紅框）。` : '目前填的都沒錯，繼續加油。', wrongSet.size ? 'bad' : '');
    draw();
  });
  hintBtn.addEventListener('click', () => {
    const wrong = wrongCells(st);
    st = { ...st, hist: [...st.hist, [...st.cur]], helps: st.helps + 1 };
    if (wrong.length) {
      const i = wrong[0]!;
      st = step(st, { type: 'reveal', i, v: st.level.sol[i]! || -1 });
      hl = i;
      setMsg('修正了一格填錯的地方（發亮的那格）。');
      if (st.done) onDone();
      draw();
      return;
    }
    const giv = new Map<number, number>(st.level.giv);
    st.cur.forEach((v, i) => {
      if (v > 0) giv.set(i, v);
      else if (v < 0) giv.set(i, 0);
    });
    const full = (1 << (st.level.used.length + 1)) - 1;
    const m = st.level ? solveGrid(st.level.n, st.level.rows, st.level.cols, full, giv) : null;
    const cand = m ? [...st.cur.keys()].filter((i) => st.cur[i] === 0 && st.level.sol[i]! > 0 && single(m[i]!)) : [];
    const pool = cand.length ? cand : [...st.cur.keys()].filter((i) => st.cur[i] === 0 && st.level.sol[i]! > 0);
    if (!pool.length) {
      setMsg('有色的格子都填好了，剩下的全部是空白。');
      st = { ...st, hist: st.hist.slice(0, -1) };
      return;
    }
    const i = pool[0]!;
    st = step(st, { type: 'reveal', i, v: st.level.sol[i]! });
    hl = i;
    setMsg(cand.length ? '填了一格目前就能推出來的格子（發亮的那格），想想看為什麼。' : '填了一格（發亮的那格）。');
    if (st.done) onDone();
    draw();
  });
  newBtn.addEventListener('click', newGame);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      e.preventDefault();
      undoBtn.click();
    }
  });

  function draw(): void {
    syncSegmented(seg, tier);
    const { n, rows, cols, used, giv } = st.level;
    q.h2.textContent = st.done ? st.level.name : '這幅畫的是什麼？';
    const filled = st.cur.filter((v) => v > 0).length;
    const need = st.level.sol.filter((v) => v).length;
    const solved = (save.path?.solved as number | undefined) ?? 0;
    q.meta.textContent = `已填 ${filled} / ${need}・送你 ${giv.size} 格・畫號 ${tier}-${st.level.seed}${solved ? `・已收集 ${solved} 幅` : ''}`;
    const lineVals = (idx: number[]) => idx.map((i) => (st.cur[i]! > 0 ? st.cur[i]! : 0));
    const same = (a: [number, number][], b: [number, number][]) => a.length === b.length && a.every((x, i) => x[0] === b[i]![0] && x[1] === b[i]![1]);
    const nono = document.createElement('div');
    nono.className = `nono${st.done ? ' done' : ''}`;
    nono.style.setProperty('--n', String(n));
    const corner = document.createElement('div');
    nono.appendChild(corner);
    for (let c = 0; c < n; c++) {
      const cc = document.createElement('div');
      cc.className = `cc${same(clueOf(lineVals([...Array(n).keys()].map((r) => r * n + c))), cols[c]!) ? ' ok' : ''}`;
      for (const [col, len] of cols[c]!) cc.appendChild(chip(col, len));
      if (!cols[c]!.length) cc.appendChild(zeroChip());
      nono.appendChild(cc);
    }
    for (let r = 0; r < n; r++) {
      const rc = document.createElement('div');
      rc.className = `rc${same(clueOf(lineVals([...Array(n).keys()].map((c) => r * n + c))), rows[r]!) ? ' ok' : ''}`;
      for (const [col, len] of rows[r]!) rc.appendChild(chip(col, len));
      if (!rows[r]!.length) rc.appendChild(zeroChip());
      nono.appendChild(rc);
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        const v = st.cur[i]!;
        const cell = document.createElement('div');
        const cls = ['cell', r === 0 ? 't' : '', c === 0 ? 'l' : '', c % 5 === 4 && c < n - 1 ? 'b5' : '', r % 5 === 4 && r < n - 1 ? 'r5' : '', v < 0 ? 'x' : '', giv.has(i) ? 'given' : '', wrongSet.has(i) ? 'wrong' : '', i === hl ? 'hl' : ''];
        cell.className = cls.filter(Boolean).join(' ');
        cell.dataset.i = String(i);
        if (v > 0) cell.style.background = colorOf(v).color;
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-label', `第 ${r + 1} 行第 ${c + 1} 列：${v > 0 ? colorOf(v).name : v < 0 ? '空白' : '未填'}`);
        nono.appendChild(cell);
      }
    }
    board.replaceChildren(nono);
    pal.replaceChildren(
      ...used.map((u, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.v = String(k + 1);
        b.setAttribute('aria-pressed', String(st.tool === k + 1));
        const sw = document.createElement('span');
        sw.className = 'sw';
        const d = el(u);
        sw.style.background = d.color;
        sw.style.color = d.text_color;
        sw.textContent = d.glyph;
        b.append(sw, document.createTextNode(d.name));
        return b;
      }),
      (() => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.v = '-1';
        b.setAttribute('aria-pressed', String(st.tool === -1));
        const sw = document.createElement('span');
        sw.className = 'sw xm';
        sw.textContent = '✕';
        b.append(sw, document.createTextNode('空白'));
        return b;
      })(),
    );
    undoBtn.disabled = !st.hist.length || st.done;
    checkBtn.disabled = st.done;
    hintBtn.disabled = st.done;
    clearBtn.disabled = st.done;
    if (!ex.childElementCount) {
      const a = el(used[0]!);
      const b2 = el(used[1] ?? used[0]!);
      const chips = document.createElement('span');
      chips.append(chip(1, 2), chip(1, 1), chip(2, 2));
      const row = document.createElement('div');
      row.className = 'row';
      for (const x of ['a', 'a', '', 'a', 'b', 'b', '', '']) {
        const i2 = document.createElement('i');
        if (x) i2.style.background = x === 'a' ? a.color : b2.color;
        row.appendChild(i2);
      }
      const note = document.createElement('span');
      note.textContent = '同色要隔開，不同色可相連';
      ex.append(chips, row, note);
    }
  }
  function chip(col: number, len: number): HTMLSpanElement {
    const s = document.createElement('span');
    s.className = 'k';
    const d = colorOf(col);
    s.style.background = d.color;
    s.style.color = d.text_color;
    s.textContent = String(len);
    return s;
  }
  function zeroChip(): HTMLSpanElement {
    const s = document.createElement('span');
    s.className = 'k';
    s.style.color = 'var(--muted)';
    s.textContent = '0';
    return s;
  }

  newGame();
}
