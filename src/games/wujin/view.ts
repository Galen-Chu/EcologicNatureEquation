// 五元無盡畫面：無限題目、成績統計、規則答對率與出題器檢查面板（自原型移植）。
import { CYCLE, ELEMENTS, RECIPES, el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState, Mode, Stats } from './rules';
import { TIER_NAME, freshStats, init, step, tierNow } from './rules';
import { make, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  mode?: Mode;
  stats?: Stats;
  count?: number;
}

function loadProgress(): { mode: Mode; stats: Stats; count: number } {
  const p = (loadSave('wujin').path ?? {}) as Partial<Save>;
  const stats = p.stats ? { ...freshStats(), ...p.stats, per: p.stats.per ?? {} } : freshStats();
  const mode: Mode =
    p.mode === 'l' || p.mode === 'm' || p.mode === 'h' || p.mode === 'auto' ? p.mode : 'auto';
  return { mode, stats, count: typeof p.count === 'number' ? p.count : 0 };
}

function say(ids: string[]): string {
  const c = new Map<string, number>();
  for (const x of ids) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c.entries()].map(([k, v]) => el(k).name + (v > 1 ? `×${v}` : '')).join('、');
}

export function mount(app: HTMLElement): void {
  initTheme();
  const progress = loadProgress();
  let mode: Mode = progress.mode;
  let stats = progress.stats;
  let count = progress.count;
  let st: GameState = init(make('l', randomSeed()), mode, stats, count + 1);

  const save = () => storeSave('wujin', { lastTier: mode, path: { mode, stats, count } });

  // ── 版面 ──
  const modes = segmented<Mode>(
    [
      { v: 'l', t: '初階' },
      { v: 'm', t: '中階' },
      { v: 'h', t: '高階' },
      { v: 'auto', t: '自動調整' },
    ],
    mode,
    (m) => {
      mode = m;
      st = step(st, { type: 'setMode', mode: m });
      save();
      nextQ();
    },
    '難度',
  );
  modes.id = 'modes';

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
  const skipBtn = mkBtn('跳過這題', 'skipBtn');
  const nextBtn = mkBtn('下一題', 'nextBtn', true);
  nextBtn.hidden = true;
  const seedSpan = document.createElement('span');
  seedSpan.className = 'seed';
  seedSpan.id = 'seed';
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(hintBtn, skipBtn, nextBtn, seedSpan);

  const main = document.createElement('div');
  main.append(head, sheet, legend, optLabel, opts, msg, reveal, hintText, actions);

  // ── 側欄：成績 ──
  const asideH = document.createElement('h2');
  asideH.textContent = '成績';
  const statsBox = document.createElement('div');
  statsBox.className = 'stats';
  const mkStat = (id: string, label: string): void => {
    const d = document.createElement('div');
    d.className = 'stat';
    const b = document.createElement('b');
    b.id = id;
    const small = document.createElement('small');
    small.textContent = label;
    d.append(b, small);
    statsBox.appendChild(d);
  };
  mkStat('sSolved', '已解題數');
  mkStat('sFirst', '一次答對率');
  mkStat('sStreak', '連續答對');

  const barsLabel = document.createElement('p');
  barsLabel.className = 'label';
  barsLabel.textContent = '各規則的一次答對率';
  const bars = document.createElement('div');
  bars.className = 'bars';
  bars.id = 'bars';

  const refBox = document.createElement('details');
  const refSum = document.createElement('summary');
  refSum.textContent = '配方與循環參考';
  const cycP = document.createElement('p');
  cycP.textContent = `生態循環：${CYCLE.map((x) => el(x).name).join(' → ')} → 回到${el(CYCLE[0]).name}`;
  const recUl = document.createElement('ul');
  recUl.className = 'recipes';
  recUl.id = 'recipes';
  for (const r of RECIPES) {
    const li = document.createElement('li');
    li.textContent = `${el(r.a).name}＋${el(r.b).name}＝${el(r.result).name}`;
    recUl.appendChild(li);
  }
  refBox.append(refSum, cycP, recUl);

  const labBox = document.createElement('details');
  labBox.id = 'labBox';
  const labSum = document.createElement('summary');
  labSum.textContent = '出題器檢查';
  const labP = document.createElement('p');
  labP.textContent =
    '一次產生大量題目，檢查每題是否只有一個正確答案、選項有沒有重複，以及題目重複的比例。這是給設計者看的。';
  const labBtn = mkBtn('各難度產生 300 題來檢查', 'labBtn');
  const labOut = document.createElement('div');
  labOut.className = 'scroll';
  labOut.id = 'labOut';
  labBox.append(labSum, labP, labBtn, labOut);

  const resetBtn = mkBtn('清除成績', 'resetBtn');
  const aside = document.createElement('div');
  aside.append(asideH, statsBox, barsLabel, bars, refBox, labBox, resetBtn);

  const shell = buildShell({
    title: '五元無盡',
    sub: '每一題都是隨機生成的。找出規則，選出問號那一格。',
    tiers: modes,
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

  function nextQ(tier: Tier = tierNow(st), seed: string = randomSeed()): void {
    st = init(make(tier, seed), mode, stats, st.count + 1);
    try {
      history.replaceState(null, '', `#${tier}-${seed}`);
    } catch {
      /* 無 history 環境可略 */
    }
    hintText.hidden = true;
    setMsg('');
    draw();
  }

  function choose(k: number): void {
    if (st.done || st.wrong.includes(k)) return;
    if (k !== 0) {
      st = step(st, { type: 'choose', opt: k });
      matrix.classList.remove('shake');
      void matrix.offsetWidth;
      matrix.classList.add('shake');
      setMsg(
        st.wrong.length >= 2 && !st.hinted ? '不是這個。卡住的話可以看提示。' : '不是這個。再看看每一列有什麼共同點。',
        'bad',
      );
      draw();
      return;
    }
    const first = st.wrong.length === 0;
    st = step(st, { type: 'choose', opt: 0 });
    stats = st.stats;
    count = st.count;
    save();
    setMsg((first ? '一次就答對了！' : '答對了！') + st.note, 'good');
    draw();
    nextBtn.focus();
  }

  hintBtn.addEventListener('click', () => {
    st = step(st, { type: 'hint' });
    hintText.textContent = st.level.hint;
    hintText.hidden = false;
    draw();
  });
  skipBtn.addEventListener('click', () => {
    st = step(st, { type: 'skip' });
    stats = st.stats;
    save();
    nextQ();
  });
  nextBtn.addEventListener('click', () => nextQ());
  resetBtn.addEventListener('click', () => {
    st = step(st, { type: 'resetStats' });
    stats = st.stats;
    count = 0;
    save();
    draw();
  });
  opts.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('.opt');
    if (b) choose(Number((b as HTMLElement).dataset.k));
  });
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).closest('input,textarea')) return;
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= st.level.order.length) choose(st.level.order[n - 1]);
    if (e.key === 'Enter' && st.done) nextQ();
  });

  labBtn.addEventListener('click', () => {
    const rowsHtml: string[] = [];
    const ruleCount: Record<string, number> = {};
    for (const t of ['l', 'm', 'h'] as Tier[]) {
      let bad = 0;
      let tries = 0;
      const keys = new Set<string>();
      for (let i = 0; i < 300; i++) {
        const q = make(t, randomSeed());
        tries += q.tries;
        keys.add(JSON.stringify(q.rows));
        const ks = q.opts.map((o) => [...o].sort().join(','));
        if (new Set(ks).size !== ks.length || q.opts.length !== (t === 'h' ? 5 : 4) || ks[0] !== [...q.ans].sort().join(',')) bad++;
        ruleCount[q.rule] = (ruleCount[q.rule] ?? 0) + 1;
      }
      rowsHtml.push(`<tr><td>${TIER_NAME[t]}</td><td>300</td><td>${keys.size}</td><td>${bad}</td><td>${(tries / 300).toFixed(2)}</td></tr>`);
    }
    const rulesHtml = Object.entries(ruleCount)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`)
      .join('');
    labOut.innerHTML = `<table><thead><tr><th>難度</th><th>產生</th><th>不重複題目</th><th>有問題</th><th>平均重試</th></tr></thead><tbody>${rowsHtml.join('')}</tbody></table>
      <table><thead><tr><th>規則</th><th>出現次數</th></tr></thead><tbody>${rulesHtml}</tbody></table>
      <p>「平均重試」是出題器為了避開有兩種解釋的題目而重新抽的次數。</p>`;
  });

  function draw(): void {
    syncSegmented(modes, mode);
    const tierChip = document.createElement('span');
    tierChip.className = 'tier';
    tierChip.textContent = TIER_NAME[st.level.tier];
    qTitle.replaceChildren(document.createTextNode(`第 ${st.count} 題`), tierChip);
    qMeta.textContent = mode === 'auto' ? `自動調整中・目前${TIER_NAME[st.stats.lv]}` : '';

    matrix.replaceChildren(
      ...st.level.rows
        .flat()
        .map((a, i) =>
          i < 8
            ? mkCell(a)
            : st.done
              ? mkCell(st.level.ans, 'solved pop')
              : mkCell(null),
        ),
    );

    const used: string[] = [];
    for (const row of st.level.rows) for (const c of row) for (const id of c) if (!used.includes(id)) used.push(id);
    for (const o of st.level.opts) for (const id of o) if (!used.includes(id)) used.push(id);
    legend.replaceChildren(
      ...used
        .sort((x, y) => ELEMENTS.findIndex((e) => e.id === x) - ELEMENTS.findIndex((e) => e.id === y))
        .map((id) => {
          const s = document.createElement('span');
          const dot = elementToken(id, { style: 'width:18px;height:18px;font-size:10px' });
          s.append(dot, el(id).name);
          return s;
        }),
    );

    opts.replaceChildren(
      ...st.level.order.map((k, n) => {
        const b = document.createElement('button');
        b.type = 'button';
        const stCls = st.done && k === 0 ? 'right' : st.wrong.includes(k) ? 'wrong' : '';
        b.className = `opt ${stCls}`.trim();
        b.dataset.k = String(k);
        b.setAttribute('aria-label', `選項 ${n + 1}：${say(st.level.opts[k])}`);
        if (st.done || st.wrong.includes(k)) b.setAttribute('aria-disabled', 'true');
        b.append(mkCell(st.level.opts[k]));
        const small = document.createElement('small');
        small.textContent = String(n + 1);
        b.appendChild(small);
        return b;
      }),
    );

    reveal.hidden = !st.done;
    rvRule.textContent = `規則：${st.level.rule}`;
    rvText.textContent = st.level.ex;
    hintText.textContent = st.level.hint;
    hintBtn.hidden = st.done;
    skipBtn.hidden = st.done;
    nextBtn.hidden = !st.done;
    seedSpan.textContent = `題號 ${st.level.tier}-${st.level.seed}`;

    const s = st.stats;
    const q = (id: string, v: string): void => {
      const elm = document.getElementById(id);
      if (elm) elm.textContent = v;
    };
    q('sSolved', String(s.solved));
    q('sFirst', s.solved ? `${Math.round((s.first / s.solved) * 100)}%` : '–');
    q('sStreak', String(s.streak));
    const per = Object.entries(s.per);
    bars.replaceChildren(
      ...(per.length
        ? per
            .sort((a, b) => b[1].n - a[1].n)
            .map(([k, v]) => {
              const p = Math.round((v.f / v.n) * 100);
              const row = document.createElement('div');
              row.className = 'bar';
              const nm = document.createElement('span');
              nm.textContent = k;
              const track = document.createElement('div');
              track.className = 'track';
              const fill = document.createElement('div');
              fill.className = 'fill';
              fill.style.width = `${p}%`;
              track.appendChild(fill);
              const ct = document.createElement('span');
              ct.textContent = `${v.f}/${v.n}`;
              row.append(nm, track, ct);
              return row;
            })
        : (() => {
            const p2 = document.createElement('p');
            p2.className = 'empty';
            p2.textContent = '解開第一題後，這裡會顯示每種規則你答得多好。';
            return [p2];
          })()),
    );
  }

  function mkCell(a: string[] | null, cls = ''): HTMLDivElement {
    const d = document.createElement('div');
    if (a) {
      d.className = `cell n${Math.min(a.length, 6)} ${cls}`.trim();
      d.setAttribute('aria-label', say(a));
      const inn = document.createElement('div');
      inn.className = 'in';
      inn.append(...a.map((id) => elementToken(id)));
      d.appendChild(inn);
    } else {
      d.className = `cell q ${cls}`.trim();
      d.setAttribute('aria-label', '問號');
      const inn = document.createElement('div');
      inn.className = 'in';
      inn.textContent = '？';
      d.appendChild(inn);
    }
    return d;
  }

  // 開場：網址 hash 可重現同一題（#tier-seed）
  const h = /^#([lmh])-([0-9a-z]{1,8})$/.exec(location.hash);
  if (h) st = init(make(h[1] as Tier, h[2]), mode, stats, count + 1);
  draw();
}
