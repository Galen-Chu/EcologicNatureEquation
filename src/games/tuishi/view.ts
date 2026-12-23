// 五元推石畫面：園子、方向操作（鍵盤/滑動/方向鈕）、Worker 背景生成與預取（自原型移植）。
import { el } from '../../core/elements';
import { randomSeed } from '../../core/rng';
import { loadSave, storeSave } from '../../core/storage';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { actionsRow, buildShell, msgLine, qhead } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { DIR, ID, FIRST_RECIPE, generate, hintFor } from './core';
import type { Level } from './core';
import { BASE_IDS } from '../../core/elements';
import { init, stepMove, step } from './module';
import type { GameState } from './module';
import './game.css';
import '../../core/ui/base.css';

const TIER_LABEL: Record<string, string> = { l: '初階', m: '中階', h: '高階' };

export function mount(app: HTMLElement): void {
  initTheme();
  const save = loadSave('tuishi');
  let tier = (['l', 'm', 'h'] as const).includes((save.lastTier ?? 'l') as 'l' | 'm' | 'h') ? ((save.lastTier ?? 'l') as string) : 'l';
  let st: GameState | null = null;
  let thinking = false;
  let startId = 0;

  // Worker（背景生成／提示；失敗退回主執行緒）
  let worker: Worker | null = null;
  const jobs = new Map<number, (out: unknown) => void>();
  let jobId = 0;
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; out: unknown }>) => {
      const j = jobs.get(e.data.id);
      jobs.delete(e.data.id);
      j?.(e.data.out);
    };
  } catch {
    worker = null;
  }
  function ask(job: { hint?: number; L?: Level; blk?: Int8Array; p?: number; cap?: number; tier?: string; seed?: string }, local: () => unknown): Promise<unknown> {
    return new Promise((res) => {
      if (!worker) {
        window.setTimeout(() => res(local()), 30);
        return;
      }
      const id = ++jobId;
      jobs.set(id, res as (out: unknown) => void);
      worker!.postMessage({ id, ...job });
    });
  }
  const genAsync = (t: string, seed: string) => ask({ tier: t, seed }, () => generate(t, seed));
  async function genLevel(t: string): Promise<Level | null> {
    for (let k = 0; k < 8; k++) {
      const seed = randomSeed();
      const lv = (await genAsync(t, seed)) as Level | null;
      if (lv) return { ...lv, seed };
    }
    return null;
  }
  const ready: Record<string, Level | null> = {};
  const pending: Record<string, Promise<Level | null> | null> = {};
  function prefetch(t: string): void {
    if (!ready[t] && !pending[t]) pending[t] = genLevel(t).then((lv) => (ready[t] = lv, lv));
  }

  const q = qhead('');
  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.id = 'stage';
  const count = document.createElement('div');
  count.className = 'count';
  const movesEl = document.createElement('span');
  const pushesEl = document.createElement('span');
  const parEl = document.createElement('span');
  count.append(movesEl, pushesEl, parEl);
  const msg = msgLine();
  const undoBtn = mkBtn('復原', 'undoBtn');
  const restartBtn = mkBtn('重來', 'restartBtn');
  const hintBtn = mkBtn('提示一步', 'hintBtn');
  const newBtn = mkBtn('換一關', 'newBtn', true);
  const pad = document.createElement('div');
  pad.className = 'pad';
  const PAD_DIRS: number[] = [0, 2, 1, 3];
  pad.append(
    ...PAD_DIRS.map((d, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'padb';
      b.dataset.d = String(d);
      b.setAttribute('aria-label', `往${['上', '下', '左', '右'][d]}推`);
      b.textContent = ['↑', '←', '↓', '→'][k];
      return b;
    }),
  );
  const main = document.createElement('div');
  main.append(q.box, stage, count, msg, actionsRow([hintBtn, undoBtn, restartBtn, newBtn]), pad);

  const aside = document.createElement('div');
  const goal = document.createElement('div');
  goal.className = 'goal';
  goal.id = 'goal';
  const hTree = document.createElement('h3');
  hTree.textContent = '需要的合成';
  const tree = document.createElement('div');
  tree.className = 'tree';
  tree.id = 'tree';
  const hR = document.createElement('h3');
  hR.textContent = '規則';
  const ul1 = document.createElement('ul');
  ul1.innerHTML = `
<li>走到元素旁邊往前走，就能推動它。一次只能推一個，也不能拉。</li>
<li>把元素推去撞另一個元素時，如果兩者有配方，就會合成出新元素，留在被撞的那一格。</li>
<li>沒有配方的兩個元素撞在一起推不動。小心別讓不該合成的元素撞在一起。</li>
<li>元素推進角落就再也推不出來了。推錯了可以按「復原」。</li>`;
  const hO = document.createElement('h3');
  hO.textContent = '操作';
  const ul2 = document.createElement('ul');
  ul2.innerHTML = `<li>方向鍵或 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移動，<kbd>Z</kbd> 復原，<kbd>R</kbd> 重來。</li><li>手機可以在盤面上滑動，或用下方的方向鈕。</li>`;
  const pNote = document.createElement('p');
  pNote.textContent = '每一關都由程式把所有推法搜尋過一遍，確認解得開，並算出最少要推幾次。';
  aside.append(goal, hTree, tree, hR, ul1, hO, ul2, pNote);

  const seg = segmented(
    (['l', 'm', 'h'] as string[]).map((v) => ({ v, t: `${TIER_LABEL[v]} ${v === 'l' ? '5×5' : v === 'm' ? '6×6' : '7×7'}` })),
    tier,
    (v) => {
      tier = v;
      save.lastTier = v;
      storeSave('tuishi', save);
      start();
    },
  );
  const shell = buildShell({ title: '五元推石', sub: '推箱子式解謎：推動元素撞擊合成，把目標元素送到發光格。', tiers: seg, main, aside });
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

  async function start(): Promise<void> {
    const my = ++startId;
    const want = tier;
    newBtn.disabled = true;
    while (!ready[want]) {
      q.h2.textContent = '正在生成關卡…';
      setMsg('程式正在搜尋一個解得開的佈局，高階可能要幾秒。');
      prefetch(want);
      await genLevel(want).then((lv) => {
        if (!ready[want]) ready[want] = lv;
      });
      if (my !== startId) return;
    }
    const lv = ready[want]!;
    ready[want] = null;
    st = init(lv);
    winAnnounced = false;
    setMsg('');
    draw();
    newBtn.disabled = false;
    prefetch(want);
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

  function draw(): void {
    if (!st) return;
    syncSegmented(seg, tier);
    const { W, wall, goal: g, target, tc } = st.level;
    q.h2.textContent = `${TIER_LABEL[tier]}・送出${el(target).name}`;
    const best = save.best?.[tier];
    q.meta.textContent = `關卡號 ${tier}-${st.level.seed}${best !== undefined ? `・最佳 ${best} 推` : ''}`;
    const plot = document.createElement('div');
    plot.className = 'plot';
    plot.style.setProperty('--w', String(W));
    for (let i = 0; i < W * st.level.H; i++) {
      const c = document.createElement('div');
      if (wall[i]) {
        c.className = 'c w';
      } else {
        const isGoal = i === g;
        const done = isGoal && st!.blk[i] === tc;
        c.className = `c f${isGoal ? ' g' : ''}${done ? ' done' : ''}`;
        if (isGoal) c.appendChild(tokEl(target, 'ghost'));
        if (st!.blk[i]) c.appendChild(tokEl(ID(st!.blk[i]!), i === st!.lastMerge ? 'pop' : i === st!.bumpAt ? 'bump' : ''));
        if (i === st!.p) {
          const me = document.createElement('span');
          me.className = 'me';
          me.setAttribute('aria-label', '你');
          me.textContent = '靈';
          c.appendChild(me);
        }
        c.dataset.i = String(i);
      }
      plot.appendChild(c);
    }
    stage.replaceChildren(plot);
    movesEl.innerHTML = `步數 <b id="moves">${st.moves}</b>`;
    pushesEl.innerHTML = `推動 <b id="pushes">${st.pushes}</b>`;
    parEl.innerHTML = `最少 <b id="par">${st.level.par}</b>`;
    undoBtn.disabled = !st.hist.length;
    hintBtn.disabled = st.won || thinking;
    goal.replaceChildren(
      tokEl(target, 'goalbig'),
      (() => {
        const d = document.createElement('div');
        const s1 = document.createElement('small');
        s1.textContent = '目標';
        const b = document.createElement('b');
        b.textContent = el(target).name;
        const s2 = document.createElement('small');
        s2.textContent = '推到虛線圈的格子上';
        d.append(s1, b, s2);
        return d;
      })(),
    );
    // 需要的合成（配方樹）
    const steps: [string, string, string][] = [];
    const walkTree = (id: string) => {
      if (BASE_IDS.includes(id)) return;
      const [a, b] = FIRST_RECIPE(id);
      walkTree(a);
      walkTree(b);
      steps.push([a, b, id]);
    };
    walkTree(target);
    tree.replaceChildren(
      ...steps.map(([a, b, r]) => {
        const row = document.createElement('div');
        row.append(tokEl(a), plus(), tokEl(b), plus(), tokEl(r));
        const nm = document.createElement('span');
        nm.textContent = el(r).name;
        row.appendChild(nm);
        return row;
      }),
    );
  }
  function plus(): HTMLElement {
    const i = document.createElement('i');
    i.textContent = '＋';
    return i;
  }

  let winAnnounced = false;
  function checkWin(): void {
    if (!st || winAnnounced) return;
    if (st.blk[st.level.goal] === st.level.tc) {
      winAnnounced = true;
      st.won = true;
      const d = st.pushes - st.level.par;
      const prev = save.best?.[tier];
      if (prev === undefined || st.pushes < prev) {
        save.best = { ...save.best, [tier]: st.pushes };
        storeSave('tuishi', save);
      }
      setMsg(
        `完成！推了 ${st.pushes} 次${d <= 0 ? '，就是最少的推法' : `，比最少多 ${d} 次`}${st.hintUsed ? '（用過提示）' : ''}。`,
        'good',
      );
    }
  }
  function move(di: number, fromHint = false): void {
    if (!st || st.won) return;
    const r = stepMove(st, di, fromHint);
    st = r.state;
    if (r.msg.text !== undefined && r.msg.text !== '') setMsg(r.msg.text, r.msg.cls ?? '');
    else if (!fromHint && r.msg.ok) setMsg('');
    checkWin();
    draw();
  }
  // 走到推動起點（提示用）
  function walkTo(target: number): number[] | null {
    if (!st) return null;
    const { W, wall } = st.level;
    const prev = new Int32Array(W * st.level.H).fill(-1);
    const q2 = [st.p];
    prev[st.p] = st.p;
    for (let k = 0; k < q2.length; k++) {
      const x = q2[k]!;
      if (x === target) break;
      for (let di = 0; di < 4; di++) {
        const [dr, dc] = DIR[di]!;
        const y = x + dr * W + dc;
        if (prev[y]! < 0 && !wall[y] && !st.blk[y]) {
          prev[y] = x;
          q2.push(y);
        }
      }
    }
    if (prev[target]! < 0) return null;
    const path: number[] = [];
    for (let x = target; x !== st.p; x = prev[x]!) path.unshift(x);
    return path.map((y, i) => {
      const x = i ? path[i - 1]! : st!.p;
      const d = y - x;
      return d === -st!.level.W ? 0 : d === st!.level.W ? 1 : d === -1 ? 2 : 3;
    });
  }

  pad.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-d]');
    if (b) move(Number(b.dataset.d));
  });
  undoBtn.addEventListener('click', () => {
    st = step(st!, { type: 'undo' });
    winAnnounced = false;
    setMsg('');
    draw();
  });
  restartBtn.addEventListener('click', () => {
    st = step(st!, { type: 'reset' });
    winAnnounced = false;
    setMsg('');
    draw();
  });
  newBtn.addEventListener('click', () => void start());
  hintBtn.addEventListener('click', async () => {
    if (!st || st.won || thinking) return;
    thinking = true;
    hintBtn.disabled = true;
    setMsg('正在搜尋解法…');
    const snapAt = st.hist.length;
    const r = (await ask({ hint: 1, L: st.level, blk: st.blk.slice(), p: st.p, cap: 150000 }, () =>
      hintFor(st!.level, st!.blk.slice(), st!.p, 150000),
    )) as { act?: [number, number]; left?: number; err?: string };
    thinking = false;
    hintBtn.disabled = st.won;
    if (st.hist.length !== snapAt) {
      setMsg('');
      return;
    }
    if (r.err) {
      setMsg(r.err === 'cap' ? '局面太複雜，暫時算不出提示。' : '現在這樣已經解不開了，按「復原」或「重來」。', 'bad');
      return;
    }
    const [b, di] = r.act!;
    const [dr, dc] = DIR[di]!;
    const s2 = dr * st.level.W + dc;
    const walk = walkTo(b - s2);
    st.hintUsed = true;
    for (const d of walk ?? []) move(d, true);
    move(di, true);
    if (!st.won) setMsg(`幫你推了一下${el(ID(st.blk[b + s2]!)).name}。照這個路線，還要再推 ${r.left} 次。`);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).closest('input,textarea')) return;
    const k = e.key.toLowerCase();
    const map: Record<string, number> = { arrowup: 0, w: 0, arrowdown: 1, s: 1, arrowleft: 2, a: 2, arrowright: 3, d: 3 };
    if (k in map) {
      e.preventDefault();
      move(map[k]!);
    } else if (k === 'z') undoBtn.click();
    else if (k === 'r') restartBtn.click();
  });
  let sx: number | null = null;
  let sy: number | null = null;
  stage.addEventListener('pointerdown', (e) => {
    sx = e.clientX;
    sy = e.clientY;
  });
  stage.addEventListener('pointerup', (e) => {
    if (sx === null || sy === null) return;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    sx = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : dy > 0 ? 1 : 0);
  });

  for (const t of ['l', 'm', 'h']) window.setTimeout(() => prefetch(t), 400);
  void start();
}
