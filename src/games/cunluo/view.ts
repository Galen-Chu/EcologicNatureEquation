// 五元村落畫面：房屋列、類別選單、可劃掉的線索清單（自原型移植）。
import { el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { CATN, init, isSolved, step } from './rules';
import { generate, type Clue, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}


export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('cunluo');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let open: [number, number] | null = null;

  const save = () => storeSave('cunluo', { lastTier: tier, path: { solvedByTier } });

  const seg = segmented<Tier>(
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
  seg.id = 'tiers';

  const title = document.createElement('h2');
  title.id = 'title';
  const meta = document.createElement('span');
  meta.id = 'meta';
  const head = document.createElement('div');
  head.className = 'qhead';
  head.append(title, meta);

  const village = document.createElement('div');
  village.className = 'village';
  village.id = 'village';

  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.id = 'menu';
  menu.hidden = true;

  const msg = msgLine();
  const checkBtn = mkBtn('檢查', 'checkBtn');
  const hintBtn = mkBtn('提示一格', 'hintBtn');
  const clearBtn = mkBtn('全部清空', 'clearBtn');
  const newBtn = mkBtn('換一村', 'newBtn', true);
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(checkBtn, hintBtn, clearBtn, newBtn);

  const main = document.createElement('div');
  main.append(head, village, menu, msg, actions);

  const clueH = document.createElement('h3');
  clueH.textContent = '線索';
  const clues = document.createElement('ul');
  clues.className = 'clues';
  clues.id = 'clues';
  const playH = document.createElement('h3');
  playH.textContent = '玩法';
  const playUl = document.createElement('ul');
  for (const t of [
    '村子裡有幾戶人家排成一排，從左到右是第 1 戶到最後一戶。',
    '每一戶都有一種守護元素、一樣特產，中階以上還有固定的作息時間，彼此都不重複。',
    '依照下方的線索，推理出每一戶的組合。點格子會出現選單；點線索可以把用過的劃掉。',
    '「左邊」不一定相鄰；「緊鄰在左邊」才是隔壁；「鄰居」左右都算。',
  ]) {
    const li = document.createElement('li');
    li.textContent = t;
    playUl.appendChild(li);
  }
  const note = document.createElement('p');
  note.textContent =
    '每個村子都由程式先排好答案，再一條一條加入線索，直到答案只剩一種，最後把多餘的線索刪掉。所以每條線索都有用，答案也只有一個。';
  const aside = document.createElement('div');
  aside.append(clueH, clues, playH, playUl, note);

  const shell = buildShell({
    title: '五元村落',
    sub: '每戶人家有守護元素與特產，依文字線索推出誰住在哪裡。',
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
    open = null;
    setMsg('');
    draw();
  }

  function chip(c: number, v: number): DocumentFragment {
    const f = document.createDocumentFragment();
    const x = st.level.vals[c][v];
    if (c < 2) {
      f.appendChild(elementToken(x));
      const s = document.createElement('span');
      s.textContent = el(x).name;
      f.appendChild(s);
    } else {
      const s = document.createElement('span');
      s.className = 'time';
      s.textContent = x;
      f.appendChild(s);
    }
    return f;
  }

  function who(c: number, v: number): DocumentFragment {
    const f = document.createDocumentFragment();
    const x = st.level.vals[c][v];
    if (c === 0) {
      f.appendChild(elementToken(x, { style: 'width:22px;height:22px;font-size:11px' }));
      f.append(document.createTextNode(`${el(x).name}之家`));
    } else if (c === 1) {
      f.append(document.createTextNode('產'));
      f.appendChild(elementToken(x, { style: 'width:22px;height:22px;font-size:11px' }));
      f.append(document.createTextNode(`${el(x).name}的人家`));
    } else {
      f.append(document.createTextNode(`${x}活動的人家`));
    }
    return f;
  }

  function clueText(cl: Clue): DocumentFragment {
    const f = document.createDocumentFragment();
    const A = who(cl.a[0], cl.a[1]);
    const B = cl.b ? who(cl.b[0], cl.b[1]) : null;
    const put = (t: string): void => f.append(document.createTextNode(t));
    switch (cl.t) {
      case 'same':
        f.append(A);
        put('，就是');
        f.append(B!);
        put('。');
        break;
      case 'not':
        f.append(A);
        put('和');
        f.append(B!);
        put('不是同一戶。');
        break;
      case 'pos':
        f.append(A);
        put(`住在第 ${cl.p! + 1} 戶。`);
        break;
      case 'left':
        f.append(A);
        put('在');
        f.append(B!);
        put('的左邊（不一定相鄰）。');
        break;
      case 'imm':
        f.append(A);
        put('緊鄰在');
        f.append(B!);
        put('的左邊。');
        break;
      case 'next':
        f.append(A);
        put('和');
        f.append(B!);
        put('是鄰居。');
        break;
      case 'end':
        f.append(A);
        put('住在村子的最左邊或最右邊。');
        break;
    }
    return f;
  }

  function draw(): void {
    syncSegmented(seg, tier);
    const { k, C } = st.level;
    title.textContent = `${k} 戶人家・${st.level.clues.length} 條線索`;
    meta.textContent = `村號 ${tier}-${seed}`;
    village.style.setProperty('--k', String(k));
    village.replaceChildren();
    const corner = document.createElement('div');
    village.appendChild(corner);
    for (let x = 0; x < k; x++) {
      const house = document.createElement('div');
      house.className = 'house';
      const roof = document.createElement('i');
      roof.className = 'roof';
      const hd = document.createElement('span');
      hd.className = 'hd';
      hd.textContent = `第 ${x + 1} 戶`;
      house.append(roof, hd);
      village.appendChild(house);
    }
    for (let c = 0; c < C; c++) {
      const rl = document.createElement('div');
      rl.className = 'rl';
      rl.textContent = CATN[c];
      village.appendChild(rl);
      const seen: Record<number, number> = {};
      st.ent[c].forEach((v) => {
        if (v >= 0) seen[v] = (seen[v] ?? 0) + 1;
      });
      for (let x = 0; x < k; x++) {
        const v = st.ent[c][x];
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `pick${v >= 0 ? ' set' : ''}${v >= 0 && seen[v] > 1 ? ' dup' : ''}${
          st.wrong.has(`${c},${x}`) ? ' wrong' : ''
        }${st.hl === `${c},${x}` ? ' hl' : ''}`;
        b.dataset.c = String(c);
        b.dataset.x = String(x);
        b.setAttribute('aria-label', `第 ${x + 1} 戶的${CATN[c]}`);
        if (v >= 0) b.appendChild(chip(c, v));
        else b.textContent = '？';
        village.appendChild(b);
      }
    }
    if (open) {
      const [c, x] = open;
      const used = new Set(st.ent[c]);
      menu.hidden = false;
      menu.replaceChildren();
      const lbl = document.createElement('span');
      lbl.className = 'menu-label';
      lbl.textContent = `第 ${x + 1} 戶的${CATN[c]}：`;
      menu.appendChild(lbl);
      st.level.vals[c].forEach((_, v) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.v = String(v);
        if (used.has(v) && st.ent[c][x] !== v) b.className = 'used';
        b.appendChild(chip(c, v));
        menu.appendChild(b);
      });
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.dataset.v = '-1';
      clear.textContent = '清除';
      menu.appendChild(clear);
    } else menu.hidden = true;

    clues.replaceChildren(
      ...st.level.clues.map((cl, i) => {
        const li = document.createElement('li');
        li.className = st.off.has(i) ? 'off' : '';
        li.dataset.i = String(i);
        const no = document.createElement('span');
        no.className = 'no';
        no.textContent = `${i + 1}.`;
        const body = document.createElement('span');
        body.appendChild(clueText(cl));
        li.append(no, body);
        return li;
      }),
    );
    hintBtn.disabled = isSolved(st);
    const c2 = Object.values(solvedByTier).reduce((a, b) => a + b, 0);
    const prog = aside.querySelector('.prog');
    if (c2) {
      const p = document.createElement('p');
      p.className = 'prog';
      p.textContent = `共解開 ${c2} 村（初 ${solvedByTier.l ?? 0}／中 ${solvedByTier.m ?? 0}／高 ${solvedByTier.h ?? 0}）`;
      prog ? prog.replaceWith(p) : aside.appendChild(p);
    } else prog?.remove();
  }

  village.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-c]');
    if (!b) return;
    const c = Number((b as HTMLElement).dataset.c);
    const x = Number((b as HTMLElement).dataset.x);
    open = open && open[0] === c && open[1] === x ? null : [c, x];
    st = { ...st, hl: '' };
    draw();
  });
  menu.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-v]');
    if (!b || !open) return;
    const v = Number((b as HTMLElement).dataset.v);
    const before = JSON.stringify(st.ent);
    st = step(st, { type: 'set', c: open[0], x: open[1], v });
    open = null;
    if (isSolved(st)) {
      solvedByTier[tier] = (solvedByTier[tier] ?? 0) + 1;
      save();
      setMsg('全村的組合都對了！', 'good');
    } else if (JSON.stringify(st.ent) !== before) setMsg('');
    draw();
  });
  clues.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest('[data-i]');
    if (!li) return;
    st = step(st, { type: 'toggleClue', i: Number((li as HTMLElement).dataset.i) });
    draw();
  });
  checkBtn.addEventListener('click', () => {
    st = step(st, { type: 'check' });
    setMsg(
      st.wrong.size ? `有 ${st.wrong.size} 格不對（紅框）。` : '目前填的都對。',
      st.wrong.size ? 'bad' : '',
    );
    draw();
  });
  hintBtn.addEventListener('click', () => {
    const before = JSON.stringify(st.ent);
    st = step(st, { type: 'hint' });
    if (JSON.stringify(st.ent) === before) return;
    open = null;
    if (isSolved(st)) {
      solvedByTier[tier] = (solvedByTier[tier] ?? 0) + 1;
      save();
      setMsg('全村的組合都對了！', 'good');
    } else setMsg('幫你填了一格（發亮的那格）。');
    draw();
  });
  clearBtn.addEventListener('click', () => {
    st = step(st, { type: 'clear' });
    open = null;
    setMsg('');
    draw();
  });
  newBtn.addEventListener('click', () => start());

  start();
}
