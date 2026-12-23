// 五元合成畫面：合成台、背包、圖鑑、關卡切換與過關對話框（自原型移植）。
import { BASE_IDS, ELEMENTS, RECIPES, el, react } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { LEVELS, SANDBOX } from './levels';
import type { GameState } from './rules';
import { generate, init, status, step } from './rules';
import { solve } from './solver';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  cleared: number[];
  disc: string[];
}

function loadProgress(): Save {
  const p = (loadSave('hecheng').path ?? {}) as Partial<Save>;
  const disc = (p.disc ?? BASE_IDS).filter((id) => ELEMENTS.some((e) => e.id === id));
  return { cleared: p.cleared ?? [], disc };
}

export function mount(app: HTMLElement): void {
  initTheme();
  const progress = loadProgress();
  let cleared = new Set(progress.cleared);
  let st: GameState = init(generate('0'), progress.disc);
  let locked = false;

  const save = () => {
    cleared = new Set([...cleared, ...(st.level.tier !== SANDBOX && st.done ? [Number(st.level.tier)] : [])]);
    storeSave('hecheng', { path: { cleared: [...cleared], disc: [...st.disc] } });
  };

  // ── 版面 ──
  const chips = document.createElement('nav');
  chips.className = 'levels';
  chips.id = 'levels';
  chips.setAttribute('aria-label', '關卡');

  const lvName = document.createElement('h2');
  lvName.id = 'lvName';
  const lvIntro = document.createElement('p');
  lvIntro.id = 'lvIntro';
  const targetBox = document.createElement('div');
  targetBox.className = 'target';
  targetBox.id = 'targetBox';
  const lvHead = document.createElement('div');
  lvHead.className = 'lv-head';
  const headLeft = document.createElement('div');
  headLeft.append(lvName, lvIntro);
  lvHead.append(headLeft, targetBox);

  const slotA = mkSlot('slotA', '第一個元素（點擊清除）');
  const slotB = mkSlot('slotB', '第二個元素（點擊清除）');
  const slotR = mkSlot('slotR', '合成結果', true);
  const op1 = document.createElement('span');
  op1.className = 'op';
  op1.textContent = '＋';
  const op2 = document.createElement('span');
  op2.className = 'op';
  op2.textContent = '＝';
  const mixer = document.createElement('div');
  mixer.className = 'mixer';
  mixer.setAttribute('aria-label', '合成台');
  mixer.append(slotA, op1, slotB, op2, slotR);

  const msg = msgLine();
  const invLabel = document.createElement('p');
  invLabel.className = 'label';
  invLabel.textContent = '手上的元素';
  const inv = document.createElement('div');
  inv.className = 'inv';
  inv.id = 'inv';

  const undoBtn = mkBtn('復原一步', 'undoBtn');
  const resetBtn = mkBtn('重新開始', 'resetBtn');
  const hintBtn = mkBtn('看提示', 'hintBtn');
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(undoBtn, resetBtn, hintBtn);
  const hintText = document.createElement('p');
  hintText.className = 'hint';
  hintText.id = 'hint';
  hintText.hidden = true;

  const main = document.createElement('div');
  main.append(lvHead, mixer, msg, invLabel, inv, actions, hintText);

  const codexHead = document.createElement('h2');
  codexHead.textContent = '元素圖鑑';
  const prog = document.createElement('p');
  prog.className = 'prog';
  prog.id = 'prog';
  const cx = document.createElement('div');
  cx.className = 'cx';
  cx.id = 'cx';
  const aside = document.createElement('div');
  aside.append(codexHead, prog, cx);

  const shell = buildShell({
    title: '五元合成',
    sub: '太陽、雨、森林、大地、海洋。點兩個元素，看它們會變成什麼。',
    tiers: chips,
    main,
    aside,
  });
  app.appendChild(shell.root);

  // ── 過關對話框 ──
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.id = 'winBox';
  overlay.hidden = true;
  const winCard = document.createElement('div');
  winCard.className = 'win';
  winCard.setAttribute('role', 'dialog');
  winCard.setAttribute('aria-modal', 'true');
  const winTitle = document.createElement('h2');
  winTitle.id = 'winTitle';
  winTitle.textContent = '過關';
  const winText = document.createElement('p');
  winText.id = 'winText';
  const nextBtn = mkBtn('下一關', 'nextBtn', true);
  const stayBtn = mkBtn('留在這關', 'stayBtn');
  winCard.append(winTitle, winText, nextBtn, stayBtn);
  overlay.appendChild(winCard);
  app.appendChild(overlay);

  // ── 行為 ──
  function mkSlot(id: string, label: string, result = false): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `slot${result ? ' result' : ''}`;
    b.id = id;
    b.setAttribute('aria-label', label);
    return b;
  }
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
  function fillSlot(elm: HTMLButtonElement, id: string | null): void {
    elm.replaceChildren();
    if (id) {
      elm.appendChild(elementToken(id, { cls: 'pop' }));
      elm.classList.add('filled');
    } else {
      elm.classList.remove('filled');
    }
  }
  const clearSlots = () => {
    fillSlot(slotA, null);
    fillSlot(slotB, null);
    fillSlot(slotR, null);
  };

  function loadLevel(tier: string): void {
    st = init(generate(tier), st?.disc ?? progress.disc);
    locked = false;
    hintText.hidden = true;
    setMsg(tier === SANDBOX ? '沒有數量限制。把所有組合都找出來吧。' : '');
    clearSlots();
    draw();
  }

  function pick(id: string): void {
    if (locked) return;
    let next = st;
    if (st.sel.length === 2) {
      next = step(st, { type: 'clearSlot', i: 0 });
      next = step(next, { type: 'clearSlot', i: 0 });
      clearSlots();
    }
    if (next.level.inv !== null && next.sel.length === 1 && next.sel[0] === id && (next.inv[id] ?? 0) < 2) {
      st = next;
      setMsg(`只有一個${el(id).name}，不能跟自己合成。`, 'bad');
      return;
    }
    st = step(next, { type: 'pick', id });
    fillSlot(st.sel.length === 1 ? slotA : slotB, id);
    fillSlot(slotR, null);
    if (st.sel.length === 1) setMsg('再選一個元素。');
    draw();
    if (st.sel.length === 2) {
      locked = true;
      window.setTimeout(combine, 320);
    }
  }

  function combine(): void {
    const [a, b] = st.sel;
    const r = react(a, b);
    if (!r) {
      mixer.classList.remove('shake');
      void mixer.offsetWidth;
      mixer.classList.add('shake');
      setMsg(`${el(a).name}和${el(b).name}沒有產生反應。元素沒有消耗，再試試別的組合。`, 'bad');
      st = step(st, { type: 'combine' });
      locked = false;
      window.setTimeout(() => {
        if (!st.sel.length) clearSlots();
      }, 700);
      draw();
      return;
    }
    const discBefore = st.disc.size;
    st = step(st, { type: 'combine' });
    const isNew = st.disc.size > discBefore;
    fillSlot(slotR, r);
    setMsg(`${el(a).name}＋${el(b).name}＝${el(r).name}${isNew ? '　新發現！' : ''}`, 'good');
    locked = false;
    draw();
    if (status(st) === 'won') {
      save();
      window.setTimeout(showWin, 550);
    } else if (status(st) === 'stuck') {
      window.setTimeout(() => setMsg('已經沒有能合成的組合了。按「復原一步」或「重新開始」。', 'bad'), 900);
    }
  }

  function showWin(): void {
    const tierNum = Number(st.level.tier);
    const target = st.level.target!;
    winCard.replaceChildren();
    winCard.append(
      (() => {
        const t = elementToken(target, { cls: 'pop', style: 'width:76px;height:76px;font-size:36px' });
        t.id = 'winTok';
        t.setAttribute('aria-hidden', 'false');
        return t;
      })(),
      winTitle,
      winText,
      nextBtn,
      stayBtn,
    );
    winText.textContent =
      tierNum < LEVELS.length - 1
        ? `你做出了${el(target).name}。`
        : `全部 ${LEVELS.length} 關完成！接下來去自由實驗，把圖鑑填滿。`;
    nextBtn.textContent = tierNum < LEVELS.length - 1 ? '下一關' : '前往自由實驗';
    overlay.hidden = false;
    nextBtn.focus();
  }

  function draw(): void {
    // 關卡列
    chips.replaceChildren(
      ...LEVELS.map((L, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.id = `lv${i}`;
        b.setAttribute('aria-pressed', String(String(i) === st.level.tier));
        const t = document.createElement('span');
        t.textContent = `${i + 1}. ${L.name}`;
        b.appendChild(t);
        if (cleared.has(i)) {
          const d = document.createElement('span');
          d.className = 'done';
          d.textContent = '✓';
          b.appendChild(d);
        }
        b.addEventListener('click', () => loadLevel(String(i)));
        return b;
      }),
      (() => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.id = `lv${LEVELS.length}`;
        b.setAttribute('aria-pressed', String(st.level.tier === SANDBOX));
        b.textContent = '自由實驗';
        b.addEventListener('click', () => loadLevel(SANDBOX));
        return b;
      })(),
    );

    const sand = st.level.inv === null;
    lvName.textContent = st.level.name;
    lvIntro.textContent = st.level.intro;
    if (sand) {
      targetBox.hidden = true;
      hintBtn.hidden = true;
      undoBtn.hidden = true;
      resetBtn.hidden = true;
    } else {
      targetBox.hidden = false;
      targetBox.replaceChildren(elementToken(st.level.target!, { style: 'width:38px;height:38px;font-size:19px' }));
      const w = document.createElement('div');
      const small = document.createElement('small');
      small.textContent = '目標';
      const b = document.createElement('b');
      b.textContent = el(st.level.target!).name;
      w.append(small, b);
      targetBox.appendChild(w);
      hintBtn.hidden = false;
      undoBtn.hidden = false;
      resetBtn.hidden = false;
      undoBtn.disabled = !st.hist.length;
    }

    // 背包
    const pool = sand ? ELEMENTS.map((e) => e.id).filter((id) => st.disc.has(id)) : ELEMENTS.map((e) => e.id).filter((id) => (st.inv[id] ?? 0) > 0);
    inv.replaceChildren(
      ...pool.map((id) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `item${st.sel.includes(id) ? ' sel' : ''}`;
        b.setAttribute('aria-label', el(id).name + (sand ? '' : `，剩 ${st.inv[id]} 個`));
        b.appendChild(elementToken(id));
        const n = document.createElement('span');
        n.className = 'nm';
        n.textContent = el(id).name;
        b.appendChild(n);
        if (!sand) {
          const c = document.createElement('span');
          c.className = 'ct';
          c.textContent = `×${st.inv[id]}`;
          b.appendChild(c);
        }
        b.addEventListener('click', () => pick(id));
        return b;
      }),
    );

    // 圖鑑
    prog.textContent = `已發現 ${st.disc.size} / ${ELEMENTS.length}`;
    cx.replaceChildren(
      ...ELEMENTS.map((e) => {
        const known = st.disc.has(e.id);
        const row = document.createElement('div');
        row.className = `cx-row${known ? '' : ' unk'}`;
        const t = known
          ? elementToken(e.id, { style: 'width:32px;height:32px;font-size:16px' })
          : (() => {
              const s = elementToken(e.id, { style: 'width:32px;height:32px;font-size:16px' });
              s.textContent = '？';
              return s;
            })();
        row.appendChild(t);
        const who = document.createElement('span');
        who.className = 'who';
        who.textContent = known ? e.name : '？？';
        const how = document.createElement('span');
        how.className = 'how';
        if (BASE_IDS.includes(e.id)) how.textContent = '基本元素';
        else if (known) {
          how.textContent = RECIPES.filter((r) => r.result === e.id)
            .filter((r) => st.disc.has(r.a) && st.disc.has(r.b))
            .map((r) => `${el(r.a).name}＋${el(r.b).name}`)
            .join('、');
        } else how.textContent = '尚未發現';
        row.append(who, how);
        return row;
      }),
    );
  }

  ([slotA, slotB] as const).forEach((s2, i) => {
    s2.addEventListener('click', () => {
      if (locked || !st.sel[i]) return;
      st = step(st, { type: 'clearSlot', i });
      fillSlot(slotA, st.sel[0] ?? null);
      fillSlot(slotB, st.sel[1] ?? null);
      setMsg('');
      draw();
    });
  });
  undoBtn.addEventListener('click', () => {
    st = step(st, { type: 'undo' });
    clearSlots();
    setMsg('已復原。');
    draw();
  });
  resetBtn.addEventListener('click', () => loadLevel(st.level.tier));
  hintBtn.addEventListener('click', () => {
    const path = st.level.inv !== null && st.level.target ? solve(st.inv, st.level.target) : null;
    hintText.textContent = path
      ? `${st.level.hint}（還要 ${path.length} 步）`
      : (st.level.hint ?? '');
    hintText.hidden = !hintText.hidden;
  });
  nextBtn.addEventListener('click', () => {
    overlay.hidden = true;
    const next = Number(st.level.tier) + 1;
    loadLevel(next >= LEVELS.length ? SANDBOX : String(next));
  });
  stayBtn.addEventListener('click', () => {
    overlay.hidden = true;
    draw();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlay.hidden) {
      overlay.hidden = true;
      draw();
    }
  });

  loadLevel('0');
}
