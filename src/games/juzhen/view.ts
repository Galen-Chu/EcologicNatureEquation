// 五元矩陣畫面：3×3 題面、選項列、規則清單與結算對話框（自原型移植）。
import { el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { randomSeed } from '../../core/rng';
import { QUESTIONS } from './levels';
import type { GameState } from './rules';
import { generate, init, step } from './rules';
import './game.css';
import '../../core/ui/base.css';

/** 每題的存檔結果（null＝未解開） */
interface QResult {
  st: 'first' | 'retry';
  tries: number;
  hinted: boolean;
}
interface Save {
  results: (QResult | null)[];
}

function loadProgress(): Save {
  const p = (loadSave('juzhen').path ?? {}) as Partial<Save>;
  const results = Array<QResult | null>(QUESTIONS.length).fill(null);
  if (Array.isArray(p.results)) {
    for (let i = 0; i < Math.min(p.results.length, results.length); i++) {
      const r = p.results[i];
      if (r && (r.st === 'first' || r.st === 'retry')) results[i] = { st: r.st, tries: r.tries, hinted: !!r.hinted };
    }
  }
  return { results };
}

function say(ids: string[]): string {
  const c = new Map<string, number>();
  for (const x of ids) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c.entries()].map(([k, v]) => el(k).name + (v > 1 ? `×${v}` : '')).join('、');
}

export function mount(app: HTMLElement): void {
  initTheme();
  const progress = loadProgress();
  const results = progress.results;
  let seed = randomSeed();
  let st: GameState = init(generate('main', seed));

  const save = () => {
    const first = results.filter((r) => r?.st === 'first').length;
    storeSave('juzhen', { lastTier: 'main', best: { first }, path: { results } });
  };

  // ── 版面 ──
  const pips = document.createElement('nav');
  pips.className = 'pips';
  pips.id = 'pips';
  pips.setAttribute('aria-label', '題目');

  const qTitle = document.createElement('h2');
  qTitle.id = 'qTitle';
  const qMeta = document.createElement('span');
  qMeta.id = 'qMeta';
  const head = document.createElement('div');
  head.className = 'qhead';
  head.append(qTitle, qMeta);

  const matrix = document.createElement('div');
  matrix.className = 'matrix';
  matrix.id = 'matrix';
  matrix.setAttribute('aria-label', '3×3 矩陣');
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.appendChild(matrix);

  const legend = document.createElement('div');
  legend.className = 'legend';
  legend.id = 'legend';

  const optLabel = document.createElement('p');
  optLabel.className = 'label';
  optLabel.textContent = '選項（也可以按鍵盤上的數字鍵）';
  const opts = document.createElement('div');
  opts.className = 'opts';
  opts.id = 'opts';

  const msg = msgLine();
  const rvRule = document.createElement('b');
  rvRule.id = 'rvRule';
  const rvText = document.createElement('p');
  rvText.id = 'rvText';
  const reveal = document.createElement('div');
  reveal.className = 'reveal';
  reveal.id = 'reveal';
  reveal.hidden = true;
  reveal.append(rvRule, rvText);

  const hintText = document.createElement('p');
  hintText.className = 'hint';
  hintText.id = 'hint';
  hintText.hidden = true;

  const hintBtn = mkBtn('看提示', 'hintBtn');
  const nextBtn = mkBtn('下一題', 'nextBtn', true);
  nextBtn.hidden = true;
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(hintBtn, nextBtn);

  const main = document.createElement('div');
  main.append(head, sheet, legend, optLabel, opts, msg, reveal, hintText, actions);

  const asideH = document.createElement('h2');
  asideH.textContent = '規則清單';
  const prog = document.createElement('p');
  prog.className = 'prog';
  prog.id = 'prog';
  const rules = document.createElement('ul');
  rules.className = 'rules';
  rules.id = 'rules';
  const notes = document.createElement('div');
  notes.className = 'notes';
  const notesH = document.createElement('h3');
  notesH.textContent = '怎麼玩';
  const notesUl = document.createElement('ul');
  for (const t of [
    '八種規則由淺入深：觀察前兩列，找出每一列共同的規則。',
    '第 1、7 題用的就是「五元合成」的配方，玩過合成會更上手。',
    '答錯不扣分，但右邊會記錄是不是一次答對。',
  ]) {
    const li = document.createElement('li');
    li.textContent = t;
    notesUl.appendChild(li);
  }
  notes.append(notesH, notesUl);
  const aside = document.createElement('div');
  aside.append(asideH, prog, rules, notes);

  const shell = buildShell({
    title: '五元矩陣',
    sub: '每一列都藏著同一條規則。找出規則，選出問號那一格。',
    tiers: pips,
    main,
    aside,
  });
  app.appendChild(shell.root);

  // ── 結算對話框 ──
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.id = 'endBox';
  overlay.hidden = true;
  const win = document.createElement('div');
  win.className = 'win';
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-modal', 'true');
  win.setAttribute('aria-labelledby', 'endTitle');
  const endTitle = document.createElement('h2');
  endTitle.id = 'endTitle';
  endTitle.textContent = '全部完成';
  const endScore = document.createElement('div');
  endScore.className = 'big';
  endScore.id = 'endScore';
  const endText = document.createElement('p');
  endText.id = 'endText';
  const againBtn = mkBtn('從頭再玩一次', 'againBtn', true);
  const closeBtn = mkBtn('回去看題目', 'closeBtn');
  win.append(endTitle, endScore, endText, againBtn, closeBtn);
  overlay.appendChild(win);
  app.appendChild(overlay);

  // ── 行為 ──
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
  const solved = (i: number) => !!results[i];

  function load(i: number): void {
    st = step(st, { type: 'goto', i });
    hintText.hidden = true;
    setMsg(solved(i) ? '這題已經解開了，可以再看一次規則。' : '');
    draw();
  }

  function choose(k: number): void {
    const q = st.qs[st.cur];
    if (q.solved || q.wrong.includes(k)) return;
    if (k === st.level.questions[st.cur].correct) {
      st = step(st, { type: 'choose', opt: k });
      results[st.cur] = { st: q.wrong.length ? 'retry' : 'first', tries: q.wrong.length + 1, hinted: q.hinted };
      setMsg(q.wrong.length ? '答對了！' : '一次就答對了！', 'good');
      save();
      draw();
    } else {
      st = step(st, { type: 'choose', opt: k });
      matrix.classList.remove('shake');
      void matrix.offsetWidth;
      matrix.classList.add('shake');
      setMsg(
        q.wrong.length >= 1 && hintText.hidden ? '不是這個。卡住的話可以看提示。' : '不是這個。再看看每一列有什麼共同點。',
        'bad',
      );
      draw();
    }
  }

  hintBtn.addEventListener('click', () => {
    st = step(st, { type: 'hint' });
    hintText.textContent = st.level.questions[st.cur].hint;
    hintText.hidden = false;
  });
  nextBtn.addEventListener('click', () => {
    if (st.cur < QUESTIONS.length - 1) return load(st.cur + 1);
    const first = results.filter((r) => r?.st === 'first').length;
    endScore.textContent = `${first} / ${QUESTIONS.length}`;
    endText.textContent =
      first === QUESTIONS.length
        ? '每一題都一次答對。'
        : '一次答對的題數。右邊的規則清單記錄了每題試了幾次。';
    overlay.hidden = false;
    againBtn.focus();
  });
  againBtn.addEventListener('click', () => {
    seed = randomSeed();
    st = init(generate('main', seed));
    for (let i = 0; i < results.length; i++) results[i] = null;
    save();
    overlay.hidden = true;
    setMsg('');
    draw();
  });
  closeBtn.addEventListener('click', () => {
    overlay.hidden = true;
  });
  pips.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('.pip');
    if (b) load(Number((b as HTMLElement).dataset.i));
  });
  opts.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('.opt');
    if (b) choose(Number((b as HTMLElement).dataset.k));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlay.hidden) {
      overlay.hidden = true;
      return;
    }
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= st.level.questions[st.cur].options.length && overlay.hidden)
      choose(n - 1);
  });

  function draw(): void {
    const i = st.cur;
    const q = st.level.questions[i];
    const done = solved(i);

    pips.replaceChildren(
      ...QUESTIONS.map((_, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `pip${k === i ? ' cur' : ''}${results[k] ? ` ${results[k]!.st}` : ''}`;
        b.dataset.i = String(k);
        b.setAttribute('aria-label', `第 ${k + 1} 題`);
        b.textContent = String(k + 1);
        return b;
      }),
    );

    qTitle.textContent = `第 ${i + 1} 題`;
    qMeta.textContent = `${i + 1} / ${QUESTIONS.length}`;

    matrix.replaceChildren(
      ...q.grid.map((cell) => {
        const content = cell ?? (done ? q.options[q.correct] : null);
        const d = document.createElement('div');
        d.className = `cell n${Math.min(content?.length ?? 1, 4)}${cell === null ? (done ? ' solved pop' : ' q') : ''}`;
        d.setAttribute('aria-label', cell ? say(cell) : done ? say(q.options[q.correct]) : '問號');
        const inn = document.createElement('div');
        inn.className = 'in';
        if (content) inn.append(...content.map((id) => elementToken(id)));
        else inn.textContent = '？';
        d.appendChild(inn);
        return d;
      }),
    );

    const used: string[] = [];
    for (const cell of q.grid) if (cell) for (const id of cell) if (!used.includes(id)) used.push(id);
    for (const o of q.options) for (const id of o) if (!used.includes(id)) used.push(id);
    legend.replaceChildren(
      ...used.map((id) => {
        const s = document.createElement('span');
        const dot = elementToken(id, { style: 'width:18px;height:18px;font-size:10px' });
        s.append(dot, el(id).name);
        return s;
      }),
    );

    const qState = st.qs[i];
    opts.replaceChildren(
      ...q.options.map((o, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        const stCls = done && k === q.correct ? 'right' : qState.wrong.includes(k) ? 'wrong' : '';
        b.className = `opt ${stCls}`.trim();
        b.dataset.k = String(k);
        b.setAttribute('aria-label', `選項 ${k + 1}：${say(o)}`);
        if (done || qState.wrong.includes(k)) b.setAttribute('aria-disabled', 'true');
        const cell = document.createElement('div');
        cell.className = `cell n${Math.min(o.length, 4)}`;
        const inn = document.createElement('div');
        inn.className = 'in';
        inn.append(...o.map((id) => elementToken(id)));
        cell.appendChild(inn);
        const small = document.createElement('small');
        small.textContent = String(k + 1);
        b.append(cell, small);
        return b;
      }),
    );

    reveal.hidden = !done;
    rvRule.textContent = `規則：${q.rule}`;
    rvText.textContent = q.explain;
    hintBtn.hidden = done;
    nextBtn.hidden = !done;
    nextBtn.textContent = i < QUESTIONS.length - 1 ? '下一題' : '看結果';

    const n = results.filter(Boolean).length;
    const first = results.filter((x) => x?.st === 'first').length;
    prog.textContent = `已解開 ${n} / ${QUESTIONS.length}，一次答對 ${first} 題`;
    rules.replaceChildren(
      ...QUESTIONS.map((qq, k) => {
        const li = document.createElement('li');
        const x = results[k];
        li.className = x ? '' : 'unk';
        const no = document.createElement('span');
        no.className = 'no';
        no.textContent = String(k + 1);
        const nm = document.createElement('span');
        nm.className = 'nm';
        nm.textContent = x ? qq.rule : '尚未解開';
        li.append(no, nm);
        if (x) {
          const stx = document.createElement('span');
          stx.className = 'st';
          stx.textContent =
            (x.st === 'first' ? '一次答對' : `試了 ${x.tries} 次`) + (x.hinted ? '・看過提示' : '');
          li.appendChild(stx);
        }
        return li;
      }),
    );
  }

  // 開場：跳到第一題未解開的（全部解開則回第 1 題；不彈結算，自行按「看結果」）
  const firstOpen = results.findIndex((r) => !r);
  st = step(st, { type: 'goto', i: firstOpen < 0 ? 0 : firstOpen });
  setMsg(solved(st.cur) ? '這題已經解開了，可以再看一次規則。' : '');
  draw();
}
