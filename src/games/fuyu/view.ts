// 五元復育畫面：地塊、工具列、五階段播放、圖例、學習路線與星等（自原型移植）。
import { el } from '../../core/elements';
import { randomSeed } from '../../core/rng';
import { loadSave, storeSave } from '../../core/storage';
import { buildShell, msgLine, qhead } from '../../core/ui/shell';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { initTheme } from '../../core/ui/theme';
import { BARE, ICEA, ICEB, NEST, ROCK, SEA, WOOD, isIce } from './terrain';
import { PATH, TOOLS } from './levels';
import { generate, generatePath } from './generator';
import type { FuyuLevel } from './generator';
import { init, left, step } from './module';
import type { FuyuState } from './module';
import { judge, simulate } from './sim';
import './game.css';
import '../../core/ui/base.css';

type Mode = 'path' | 'l' | 'm' | 'h';
interface View {
  S: ReturnType<typeof simulate>;
  ph: number;
  cur: (string | null)[];
  fresh: Set<number>;
}

export function mount(app: HTMLElement): void {
  initTheme();
  const save = loadSave('fuyu');
  const savedPath = (save.path ?? {}) as { best?: Record<string, number>; mode?: string; lv?: number };
  let mode: Mode = savedPath.mode === 'l' || savedPath.mode === 'm' || savedPath.mode === 'h' ? savedPath.mode : 'path';
  let lvIdx = Math.min(Math.max(savedPath.lv ?? 0, 0), PATH.length - 1);
  let best: Record<string, number> = savedPath.best ?? {};
  let level: FuyuLevel;
  let st: FuyuState;
  let view: View | null = null;
  let running = false;
  let hl = -1;
  let timer: number | undefined;
  let solved = false;

  const saveAll = () => storeSave('fuyu', { path: { best, mode, lv: lvIdx } });
  const starsOf = (t: number) => (t <= 1 ? 3 : t <= 3 ? 2 : 1);
  const starTxt = (k: number) => '★'.repeat(k) + '☆'.repeat(3 - k);

  const q = qhead('');
  const intro = document.createElement('p');
  intro.className = 'intro';
  intro.id = 'intro';
  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.id = 'stage';
  const phase = document.createElement('div');
  phase.className = 'phase';
  phase.id = 'phase';
  phase.setAttribute('aria-hidden', 'true');
  const tools = document.createElement('div');
  tools.className = 'tools';
  tools.id = 'tools';
  const msg = msgLine();
  const runBtn = mkBtn('開始循環', 'runBtn', true);
  const backBtn = mkBtn('回到佈置', 'backBtn');
  const nextBtn = mkBtn('下一關', 'nextBtn', true);
  const hintBtn = mkBtn('提示一個', 'hintBtn');
  const clearBtn = mkBtn('清空', 'clearBtn');
  const newBtn = mkBtn('換一塊地', 'newBtn');
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(runBtn, backBtn, nextBtn, hintBtn, clearBtn, newBtn);
  const main = document.createElement('div');
  main.append(q.box, intro, stage, phase, tools, msg, actions);

  const aside = document.createElement('div');
  const pathBox = document.createElement('div');
  pathBox.id = 'pathBox';
  const h3a = document.createElement('h3');
  h3a.textContent = '學習路線';
  const pathProg = document.createElement('p');
  pathProg.id = 'pathProg';
  const lvs = document.createElement('div');
  lvs.className = 'lvs';
  lvs.id = 'lvs';
  pathBox.append(h3a, pathProg, lvs);
  const h3b = document.createElement('h3');
  h3b.textContent = '這塊地上有什麼';
  const legend = document.createElement('div');
  legend.className = 'legend';
  legend.id = 'legend';
  const h3c = document.createElement('h3');
  h3c.textContent = '一季的變化';
  const rules = document.createElement('ul');
  rules.id = 'rules';
  const h3d = document.createElement('h3');
  h3d.textContent = '過關條件';
  const goals = document.createElement('ul');
  goals.id = 'goals';
  const pStar = document.createElement('p');
  pStar.textContent = '星等看你按了幾次「開始循環」：一次成功三顆星，三次以內兩顆星。每一塊地都由程式先找到一組放法，再挑出目標，所以一定有解，但解法不一定只有一種。';
  aside.append(pathBox, h3b, legend, h3c, rules, h3d, goals, pStar);

  const seg = segmented(
    [
      { v: 'path', t: '學習路線' },
      { v: 'l', t: '隨機初階' },
      { v: 'm', t: '隨機中階' },
      { v: 'h', t: '隨機高階' },
    ],
    mode,
    (v) => {
      mode = v as Mode;
      load();
    },
    '模式',
  );
  const shell = buildShell({ title: '五元復育', sub: '佈置太陽、雨、大地、海洋，播放一季的變化，讓森林長到所有目標格。', tiers: seg, main, aside });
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
  function stop(): void {
    window.clearTimeout(timer);
    running = false;
  }
  function load(): void {
    stop();
    view = null;
    solved = false;
    hl = -1;
    setMsg('');
    if (mode === 'path') {
      const L = PATH[lvIdx];
      level = generatePath(L.seed, L.spec);
    } else {
      level = generate(mode, randomSeed());
    }
    st = init(level);
    saveAll();
    draw();
  }
  function present(): Record<string, boolean> {
    const s = new Set(level.ter);
    return {
      sea: s.has(SEA) || level.inv.sea > 0,
      ice: s.has(ICEA) || s.has(ICEB),
      wood: s.has(WOOD),
      nest: s.has(NEST),
      earth: level.inv.earth > 0,
      rock: s.has(ROCK),
    };
  }

  stage.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!b || view) return;
    const i = Number(b.dataset.i);
    if (level.ter[i] !== BARE) return;
    hl = -1;
    if (st.place.has(i)) st = step(st, { type: 'clear', i });
    else if (left(st, st.tool) > 0) st = step(st, { type: 'place', i, tool: st.tool });
    else {
      setMsg(`${el(st.tool).name}已經用完了。點一個已放的${el(st.tool).name}可以收回。`, 'bad');
      return;
    }
    setMsg('');
    draw();
  });
  tools.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tool]');
    if (!b || view) return;
    st = step(st, { type: 'tool', t: b.dataset.tool! });
    draw();
  });
  lvs.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-lv]');
    if (!b) return;
    lvIdx = Number(b.dataset.lv);
    mode = 'path';
    load();
  });
  runBtn.addEventListener('click', () => {
    if (view || running) return;
    st = step(st, { type: 'run' });
    const S = simulate(level.n, level.ter, st.place);
    view = { S, ph: 0, cur: Array<string | null>(level.n * level.n).fill(null), fresh: new Set() };
    hl = -1;
    setMsg('');
    const seq: (() => void)[] = [
      () => {
        view!.ph = 1;
      },
      () => {
        view!.ph = 2;
      },
      () => {
        view!.ph = 3;
        view!.cur = [...S.res];
        view!.fresh = new Set(S.res.map((v, i) => (v ? i : -1)).filter((i) => i >= 0));
      },
      ...S.waves.map((w) => () => {
        view!.ph = 4;
        w.forEach((i) => (view!.cur[i] = 'forest'));
        view!.fresh = new Set(w);
      }),
      ...S.burns.map((w) => () => {
        view!.ph = 5;
        w.forEach((i) => (view!.cur[i] = 'ash'));
        view!.fresh = new Set(w);
      }),
    ];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let k = 0;
    const tick = () => {
      seq[k++]();
      draw();
      if (k < seq.length) timer = window.setTimeout(tick, reduce ? 120 : k < 3 ? 650 : 420);
      else finish();
    };
    running = true;
    tick();
  });
  function finish(): void {
    running = false;
    view!.fresh = new Set();
    const j = judge(level, st.place);
    const S = j.S;
    if (j.ok) {
      solved = true;
      const s = starsOf(st.tries);
      if (mode === 'path') {
        best = { ...best, [lvIdx]: Math.max(best[lvIdx] ?? 0, s) };
        saveAll();
      }
      setMsg(
        `荒地復育成功！${starTxt(s)}　試了 ${st.tries} 次。${mode === 'path' && lvIdx === PATH.length - 1 ? '學習路線全部完成了！' : ''}`,
        'good',
      );
    } else {
      setMsg(
        [
          S.desert ? `${S.desert} 格被曬成沙漠` : '',
          S.fire ? `${S.fire} 塊枯木起火${S.ash ? `，燒掉了 ${S.ash} 格森林` : ''}` : '',
          S.scared ? `${S.scared} 個棲地被照到` : '',
          j.miss ? `還有 ${j.miss} 個目標沒長出森林` : '',
        ]
          .filter(Boolean)
          .join('，') + '。按「回到佈置」調整。',
        'bad',
      );
    }
    draw();
  }
  backBtn.addEventListener('click', () => {
    stop();
    view = null;
    st = step(st, { type: 'back' });
    setMsg('');
    draw();
  });
  nextBtn.addEventListener('click', () => {
    lvIdx++;
    load();
  });
  hintBtn.addEventListener('click', () => {
    if (view) return;
    let want: [number, string] | null = null;
    for (const [i, t] of level.sol)
      if (st.place.get(i) !== t) {
        want = [i, t];
        break;
      }
    if (!want) {
      setMsg('現在的佈置就是一組解法，按「開始循環」看看。');
      return;
    }
    st = step(st, { type: 'hintPlace', i: want[0], t: want[1] });
    hl = want[0];
    setMsg(`在發亮的格子放了${el(want[1]).name}。`);
    draw();
  });
  clearBtn.addEventListener('click', () => {
    st = step(st, { type: 'clearAll' });
    hl = -1;
    setMsg('');
    draw();
  });
  newBtn.addEventListener('click', load);

  function draw(): void {
    syncSegmented(seg, mode);
    const P = present();
    const { n, ter, tgt } = level;
    const tgtSet = new Set(tgt);
    if (mode === 'path') {
      const L = PATH[lvIdx];
      q.h2.textContent = `${lvIdx + 1}. ${L.name}`;
      intro.innerHTML = L.intro;
      q.meta.textContent = `已嘗試 ${st.tries} 次`;
    } else {
      q.h2.textContent = `隨機・${{ l: '初階', m: '中階', h: '高階' }[mode]}・${tgtSet.size} 個目標`;
      intro.innerHTML = '';
      q.meta.textContent = `地號 ${level.seed}・已嘗試 ${st.tries} 次`;
    }
    intro.hidden = mode !== 'path';
    const plot = document.createElement('div');
    plot.className = 'plot';
    plot.style.setProperty('--n', String(n));
    for (let i = 0; i < n * n; i++) {
      const t = ter[i];
      const p = st.place.get(i);
      const b = document.createElement('button');
      b.type = 'button';
      const cls = ['c'];
      cls.push(t === SEA ? 'sea' : t === ROCK ? 'rock' : isIce(t) ? `ice${t === ICEB ? ' b' : ''}` : t === WOOD ? 'wood' : t === NEST ? 'nest' : 'bare');
      if (p === 'sea') cls.push('placed-sea');
      if (view && view.ph >= 1 && view.S.lit[i] && (t === BARE || t === WOOD || t === NEST) && p !== 'sea') cls.push('lit');
      const lab =
        t === SEA ? '海洋' : t === ROCK ? '岩石' : isIce(t) ? '冰晶' : t === WOOD ? '枯木' : t === NEST ? '棲地' : `荒地${p ? `，放了${el(p).name}` : ''}${tgtSet.has(i) ? '，目標格' : ''}`;
      b.setAttribute('aria-label', `第 ${Math.floor(i / n) + 1} 行第 ${(i % n) + 1} 格：${lab}`);
      if (t !== BARE || view) b.tabIndex = -1;
      const inHtml: Node[] = [];
      const mark = (txt: string, style?: string) => {
        const s = document.createElement('span');
        s.className = 'mark';
        s.textContent = txt;
        if (style) s.setAttribute('style', style);
        return s;
      };
      if (t === WOOD) inHtml.push(mark('枯'));
      if (t === NEST && !(view && view.ph >= 3 && view.cur[i] === 'scare')) inHtml.push(mark('棲'));
      if (p) inHtml.push(tokEl(p));
      else if (view && view.ph >= 3) {
        const v = view.cur[i];
        if (v === 'scare') {
          inHtml.push(mark('棲', 'color:var(--warn)'));
          cls.push('bad');
        } else if (v) {
          inHtml.push(tokEl(v, `res ${view.fresh.has(i) ? 'wave' : ''}`));
          if (v === 'desert' || v === 'fire') cls.push('bad');
        }
      }
      if (view && view.ph >= 2 && view.S.wet[i] && t !== SEA && t !== ROCK && p !== 'sea') {
        const d = document.createElement('i');
        d.className = 'drop';
        inHtml.push(d);
      }
      if (tgtSet.has(i)) {
        cls.push('tgt');
        if (view && view.ph >= 3 && view.cur[i] === 'forest') cls.push('met');
        const r = document.createElement('i');
        r.className = 'ring';
        inHtml.push(r);
      }
      if (cls.includes('bad')) {
        const r2 = document.createElement('i');
        r2.className = 'ring2';
        inHtml.push(r2);
      }
      if (i === hl) cls.push('hl');
      b.className = cls.join(' ');
      b.dataset.i = String(i);
      b.append(...inHtml);
      plot.appendChild(b);
    }
    stage.replaceChildren(plot);
    tools.replaceChildren(
      ...TOOLS.filter((t) => level.inv[t]).map((t) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tool';
        b.dataset.tool = t;
        b.setAttribute('aria-pressed', String(st.tool === t));
        if (view) b.disabled = true;
        b.appendChild(tokEl(t));
        const s = document.createElement('span');
        s.textContent = el(t).name;
        const c = document.createElement('b');
        c.textContent = `× ${left(st, t)}`;
        b.append(s, c);
        return b;
      }),
    );
    const phNames = ['照光', '濕潤', '變化', '森林擴散'];
    if (view && view.S.burns.length) phNames.push('火勢');
    phase.replaceChildren(
      ...phNames.map((p, k) => {
        const s = document.createElement('span');
        if (view && view.ph === k + 1) s.className = 'on';
        s.textContent = `${k + 1} ${p}`;
        return s;
      }),
    );
    runBtn.hidden = !!view;
    backBtn.hidden = !view;
    backBtn.disabled = running;
    nextBtn.hidden = !(solved && !running && mode === 'path' && lvIdx < PATH.length - 1);
    hintBtn.disabled = !!view;
    clearBtn.disabled = !!view;
    newBtn.hidden = mode === 'path';
    pathBox.hidden = mode !== 'path';
    if (mode === 'path') {
      const done = PATH.filter((_, k) => best[k]).length;
      const totalStars = PATH.reduce((a, _, k) => a + (best[k] ?? 0), 0);
      pathProg.textContent = `已完成 ${done} / ${PATH.length} 關，共 ${totalStars} 顆星。`;
      lvs.replaceChildren(
        ...PATH.map((L, k) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'lv';
          b.dataset.lv = String(k);
          b.setAttribute('aria-current', String(k === lvIdx));
          b.setAttribute('aria-label', `第 ${k + 1} 關 ${L.name}${best[k] ? `，${best[k]} 顆星` : ''}`);
          b.textContent = String(k + 1);
          const s = document.createElement('small');
          s.textContent = best[k] ? '★'.repeat(best[k]) : '';
          b.appendChild(s);
          return b;
        }),
      );
    }
    // 圖例（只顯示本關出現的）
    legend.replaceChildren(...legendRows(P));
    const li = (html: string) => {
      const l = document.createElement('li');
      l.innerHTML = html;
      return l;
    };
    rules.replaceChildren(
      li(`<b>照光</b>：太陽照亮整行整列${P.ice ? '，碰到冰晶會轉彎' : ''}。`),
      li(`<b>濕潤</b>：雨濕潤十字五格${P.sea ? '，海洋濕潤周圍八格' : ''}。`),
      li('<b>變化</b>：有光有水 → 森林；有光沒水 → 沙漠；沒光有水 → 泥土。'),
      li('<b>森林擴散</b>：森林長進相連的泥土。'),
      ...(P.wood ? [li('<b>火勢</b>：起火的枯木會燒掉相連的森林。')] : []),
    );
    goals.replaceChildren(
      li('每個虛線圈都要變成森林。'),
      li('不能有任何沙漠。'),
      ...(P.wood ? [li('不能有枯木起火。')] : []),
      ...(P.nest ? [li('棲地不能被照到。')] : []),
    );
  }

  function tokEl(id: string, cls = ''): HTMLSpanElement {
    const d = el(id);
    const s = document.createElement('span');
    s.className = `tok ${cls}`.trim();
    s.style.background = d.color;
    s.style.color = d.text_color;
    s.textContent = d.glyph;
    s.setAttribute('aria-hidden', 'true');
    return s;
  }
  function legendRows(P: Record<string, boolean>): HTMLElement[] {
    const rows: HTMLElement[] = [];
    const row = (bg: string, inner: string, extra: string, desc: string) => {
      const r = document.createElement('div');
      r.className = 'lrow';
      const sw = document.createElement('span');
      sw.className = 'sw';
      sw.setAttribute('style', `background:${bg};${extra}`);
      sw.innerHTML = inner;
      const t = document.createElement('span');
      t.innerHTML = desc;
      r.append(sw, t);
      rows.push(r);
    };
    row('var(--bare)', '', '', '<b>荒地</b>：可以放東西，季末依光和水變化');
    row('var(--wall)', '', '', '<b>岩石</b>：擋光，不能放東西');
    if (P.sea) row('var(--water)', '<b style="color:var(--water2)">海</b>', '', '<b>海洋</b>：濕潤周圍八格，光可以穿過');
    if (P.ice) row('var(--ice)', '<b style="color:var(--ice2);font-size:22px">╱</b>', '', '<b>冰晶</b>：光碰到會沿著斜線轉 90 度');
    if (P.wood) row('var(--bare)', '<b style="color:#8A7357">枯</b>', '', '<b>枯木</b>：被照到又是乾的會起火，燒掉相連的森林');
    if (P.nest) row('var(--bare)', '<b style="color:var(--clash)">棲</b>', 'outline:2px dotted var(--clash);outline-offset:-4px', '<b>棲地</b>：不能被陽光照到');
    const toolDesc: Record<string, string> = {
      sun: '<b>太陽</b>：照亮整行整列，碰到岩石或山才停',
      rain: '<b>雨</b>：濕潤自己和上下左右',
      earth: '<b>大地</b>：在這格隆起成山，擋住光',
      sea: '<b>海洋</b>：放下後濕潤周圍八格，這格本身不長森林',
    };
    for (const t of TOOLS)
      if (level.inv[t]) {
        const d = el(t);
        const glyph = `<span class="tok" style="background:${d.color};color:${d.text_color}">${d.glyph}</span>`;
        row('transparent', glyph, '', toolDesc[t]);
      }
    return rows;
  }

  load();
}
