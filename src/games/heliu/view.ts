// 五元合流畫面：石盤、下一個預告、任務卡、配方表、滑動操作（滑鼠方向鍵、觸控滑動、鍵盤）。
import { RECIPES, el, isTerminal } from '../../core/elements';
import { randomSeed } from '../../core/rng';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { actionsRow, buildShell, msgLine, qhead } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import type { Tier } from './rules';
import { init, status, step } from './rules';
import { generate, greedyPick } from './robot';
import './game.css';
import '../../core/ui/base.css';

const TIER_LABEL: Record<Tier, string> = { l: '初階 5×5', m: '中階 4×4', h: '高階 4×4' };

export function mount(app: HTMLElement): void {
  initTheme();
  const save = loadSave('heliu');
  let tier = (['l', 'm', 'h'] as const).includes(save.lastTier as Tier) ? (save.lastTier as Tier) : 'l';
  let level = generate(tier, randomSeed());
  let st = init(level);

  const q = qhead('');
  const taskBox = document.createElement('div');
  taskBox.className = 'task';
  taskBox.id = 'task';
  const stage = document.createElement('div');
  stage.className = 'stage';
  const board = document.createElement('div');
  board.className = 'board';
  board.id = 'board';
  stage.appendChild(board);
  const count = document.createElement('div');
  count.className = 'count';
  const scoreEl = document.createElement('span');
  const movesEl = document.createElement('span');
  const nextEl = document.createElement('span');
  count.append(scoreEl, movesEl, nextEl);
  const msg = msgLine();
  const undoBtn = mkBtn('復原（3 次）', 'undoBtn');
  const resetBtn = mkBtn('重來', 'resetBtn');
  const hintBtn = mkBtn('提示一步', 'hintBtn');
  const newBtn = mkBtn('換一盤', 'newBtn', true);
  const actions = actionsRow([hintBtn, undoBtn, resetBtn, newBtn]);
  const main = document.createElement('div');
  main.append(q.box, taskBox, stage, count, msg, actions);

  const aside2 = document.createElement('div');
  const h3 = document.createElement('h3');
  h3.textContent = '玩法與配方';
  const ul = document.createElement('ul');
  ul.innerHTML = `
<li>往四個方向滑動，整盤元素一起滑；<b>有配房的兩個相撞會合成</b>（每個元素每次只合一次）。</li>
<li>合成得分＝成分數；做出<b>末端元素（島嶼、蘑菇、花園、綠洲、蝴蝶）當場收成</b>，得分＝成分×10，並清出空格。</li>
<li>完成任務卡上的收成目標即過關（可繼續刷分）；盤面滿且無法合成即結束，每局可復原 3 次。</li>
<li>鍵盤：<kbd>方向鍵</kbd>／<kbd>WASD</kbd> 滑動、<kbd>Z</kbd> 復原、<kbd>R</kbd> 重來。</li>`;
  const recipeBox = document.createElement('div');
  recipeBox.className = 'recipes';
  aside2.append(h3, ul, recipeBox);

  const seg = segmented(
    (['l', 'm', 'h'] as Tier[]).map((v) => ({ v, t: TIER_LABEL[v] })),
    tier,
    (v) => changeTier(v),
  );
  const shell = buildShell({ title: '五元合流', sub: '2048 式滑動合成；做出末端元素即收成得分。', tiers: seg, main, aside: aside2 });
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
  function newGame(): void {
    level = generate(tier, randomSeed());
    st = init(level);
    setMsg('');
    draw();
  }
  function changeTier(v: Tier): void {
    tier = v;
    save.lastTier = v;
    storeSave('heliu', save);
    newGame();
  }
  function doMove(d: 0 | 1 | 2 | 3): void {
    const before = st;
    st = step(st, { type: 'move', d });
    if (st === before) {
      setMsg('這個方向滑不動。', 'bad');
      return;
    }
    if (status(st) === 'won') {
      const best = save.best?.[tier];
      if (best === undefined || st.score > best) {
        save.best = { ...save.best, [tier]: st.score };
        storeSave('heliu', save);
      }
      setMsg(`任務完成！得分 ${st.score}。可以繼續滑，或按「換一盤」再來。`, 'good');
    } else if (status(st) === 'stuck') {
      setMsg(`盤面滿了，無法再合成。得分 ${st.score}。按「重來」或「換一盤」。`, 'bad');
    } else setMsg('');
    draw();
  }

  // 滑鼠：四個方向鈕（手機也可用）
  const pad = document.createElement('div');
  pad.className = 'pad';
  const PAD_DIRS: (0 | 1 | 2 | 3)[] = [0, 3, 1, 2]; // 上左下右格
  pad.append(
    ...PAD_DIRS.map((d, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'padb';
      b.dataset.d = String(d);
      b.setAttribute('aria-label', `往${['上', '下', '左', '右'][d]}滑`);
      b.textContent = ['↑', '←', '↓', '→'][k];
      b.addEventListener('click', () => doMove(d));
      return b;
    }),
  );
  stage.after(pad);

  // 觸控滑動
  let ts: { x: number; y: number } | null = null;
  app.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    ts = { x: t.clientX, y: t.clientY };
  });
  app.addEventListener('touchend', (e) => {
    if (!ts) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - ts.x;
    const dy = t.clientY - ts.y;
    ts = null;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? 3 : 2);
    else doMove(dy > 0 ? 1 : 0);
  });

  document.addEventListener('keydown', (e) => {
    const map: Record<string, 0 | 1 | 2 | 3> = {
      ArrowUp: 0, w: 0, W: 0,
      ArrowDown: 1, s: 1, S: 1,
      ArrowLeft: 2, a: 2, A: 2,
      ArrowRight: 3, d: 3, D: 3,
    };
    if (map[e.key] !== undefined) {
      e.preventDefault();
      doMove(map[e.key]);
    } else if (e.key === 'z' || e.key === 'Z') undoBtn.click();
    else if (e.key === 'r' || e.key === 'R') resetBtn.click();
  });

  undoBtn.addEventListener('click', () => {
    st = step(st, { type: 'undo' });
    setMsg('已復原。');
    draw();
  });
  resetBtn.addEventListener('click', () => {
    st = step(st, { type: 'reset' });
    setMsg('');
    draw();
  });
  hintBtn.addEventListener('click', () => {
    const h = status(st) === 'playing' ? greedyPick(st) : null;
    if (h === null) return;
    setMsg(`提示：往${['上', '下', '左', '右'][h]}滑。`);
    doMove(h);
  });
  newBtn.addEventListener('click', newGame);

  function draw(): void {
    syncSegmented(seg, tier);
    q.h2.textContent = `${level.n}×${level.n} 石盤`;
    const best = save.best?.[tier];
    q.meta.textContent = `盤號 ${tier}-${level.seed}${best !== undefined ? `・最佳 ${best} 分` : ''}`;
    // 任務卡
    taskBox.replaceChildren(
      ...Object.entries(level.tasks).map(([e, need]) => {
        const chip = document.createElement('span');
        chip.className = 'tchip';
        chip.append(elementToken(e, { style: 'width:26px;height:26px;font-size:13px' }));
        const t = document.createElement('span');
        const got = st.harvested[e] ?? 0;
        t.textContent = `${el(e).name} ${Math.min(got, need)}/${need}`;
        if (got >= need) chip.classList.add('done');
        chip.appendChild(t);
        return chip;
      }),
    );
    // 盤面
    board.style.setProperty('--n', String(level.n));
    board.replaceChildren(
      ...st.cells.map((c) => {
        const d = document.createElement('div');
        d.className = 'cell';
        if (c) {
          const t = elementToken(c.e, { style: 'width:100%;height:100%;font-size:calc(78cqi/var(--n)*0.9)' });
          d.appendChild(t);
          d.setAttribute('aria-label', el(c.e).name);
        }
        return d;
      }),
    );
    scoreEl.innerHTML = `得分 <b id="score">${st.score}</b>`;
    movesEl.innerHTML = `步數 <b>${st.moves}</b>`;
    nextEl.replaceChildren(document.createTextNode('下一個 '), elementToken(st.next, { style: 'width:24px;height:24px;font-size:12px' }));
    undoBtn.disabled = !st.hist.length || st.undosLeft <= 0;
    // 配方表（末端金底）
    if (!recipeBox.childElementCount) {
      const harvestIds = new Set(Object.keys(level.tasks));
      for (const r of RECIPES) {
        const row = document.createElement('div');
        row.className = 'rrow' + (isTerminal(r.result) || harvestIds.has(r.result) ? ' gold' : '');
        row.append(
          elementToken(r.a, { style: 'width:22px;height:22px;font-size:11px' }),
          document.createTextNode('＋'),
          elementToken(r.b, { style: 'width:22px;height:22px;font-size:11px' }),
          document.createTextNode('＝'),
          elementToken(r.result, { style: 'width:22px;height:22px;font-size:11px' }),
        );
        row.setAttribute('aria-label', `${el(r.a).name}＋${el(r.b).name}＝${el(r.result).name}`);
        recipeBox.appendChild(row);
      }
    }
  }

  newGame();
}
