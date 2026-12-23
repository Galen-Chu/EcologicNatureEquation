// 五元引水畫面：SVG 水管、水流著色、農田土→林（自原型移植）。
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, init, isField, step } from './rules';
import { DIRB, flow, generate, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

interface Save {
  solvedByTier?: Record<string, number>;
}


function pipeSvg(mask: number, wet: boolean): SVGSVGElement {
  const col = wet ? '#4C8FD6' : 'var(--line2)';
  const w = wet ? 17 : 13;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  const ends: [number, number][] = [
    [50, 0],
    [100, 50],
    [50, 100],
    [0, 50],
  ];
  for (let d = 0; d < 4; d++) {
    if (!(mask & DIRB[d])) continue;
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', '50');
    line.setAttribute('y1', '50');
    line.setAttribute('x2', String(ends[d][0]));
    line.setAttribute('y2', String(ends[d][1]));
    line.setAttribute('stroke', col);
    line.setAttribute('stroke-width', String(w));
    line.setAttribute('stroke-linecap', 'butt');
    svg.appendChild(line);
  }
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('cx', '50');
  dot.setAttribute('cy', '50');
  dot.setAttribute('r', String(w / 2));
  dot.setAttribute('fill', col);
  svg.appendChild(dot);
  return svg;
}

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('yinshui');
  const solvedByTier: Record<string, number> = { ...((save0.path as Partial<Save>)?.solvedByTier ?? {}) };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));
  let won = false;

  const save = () => storeSave('yinshui', { lastTier: tier, path: { solvedByTier } });

  const seg = segmented<Tier>(
    [
      { v: 'l', t: '初階 4×4' },
      { v: 'm', t: '中階 5×5' },
      { v: 'h', t: '高階 6×6' },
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

  const stage = document.createElement('div');
  stage.className = 'stage';
  const pipes = document.createElement('div');
  pipes.className = 'pipes';
  pipes.id = 'pipes';
  stage.appendChild(pipes);

  const stat = document.createElement('p');
  stat.className = 'stat';
  stat.id = 'stat';
  const msg = msgLine();
  const hintBtn = mkBtn('提示一格', 'hintBtn');
  const resetBtn = mkBtn('重頭轉一次', 'resetBtn');
  const newBtn = mkBtn('換一片田', 'newBtn', true);
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(hintBtn, resetBtn, newBtn);

  const main = document.createElement('div');
  main.append(head, stage, stat, msg, actions);

  const playH = document.createElement('h3');
  playH.textContent = '玩法';
  const playUl = document.createElement('ul');
  for (const t of [
    '點水管順時針轉、右鍵（或長按）逆時針轉，把海洋的水引到每一塊農田。',
    '藍色代表有水；接到水的大地會長成森林。',
    '所有格子都有水、而且沒有開口漏水，就完成。',
    '高階有岩石固定的水管不能轉，是推理的起點。',
  ]) {
    const li = document.createElement('li');
    li.textContent = t;
    playUl.appendChild(li);
  }
  const note = document.createElement('p');
  note.textContent = '每一片田都是程式先從海洋長出一棵連到每一格的水管網，再把每格隨機轉亂，所以一定能全部接通。';
  const aside = document.createElement('div');
  aside.append(playH, playUl, note);

  const shell = buildShell({
    title: '五元引水',
    sub: '轉動水管，把海洋的水引到每塊農田；接到水的大地長成森林。',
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
    won = false;
    setMsg('');
    draw();
  }

  function draw(): void {
    syncSegmented(seg, tier);
    const { n, src } = st.level;
    const F = flow(n, st.cur, src);
    title.textContent = `${n}×${n} 農地`;
    meta.textContent = `田號 ${tier}-${seed}`;
    const fields = st.cur.map((_, i) => i).filter((i) => isField(st, i));
    stat.textContent = `灌溉 ${fields.filter((i) => F.wet.has(i)).length} / ${fields.length}・轉了 ${st.turns} 次`;
    pipes.style.setProperty('--n', String(n));
    pipes.className = `pipes${won ? ' won' : ''}`;
    pipes.replaceChildren(
      ...st.cur.map((m, i) => {
        const wet = F.wet.has(i);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `p${st.level.locks.includes(i) ? ' lock' : ''}${st.hl === i ? ' hl' : ''}`;
        b.dataset.i = String(i);
        b.setAttribute(
          'aria-label',
          `第 ${Math.floor(i / n) + 1} 行第 ${(i % n) + 1} 格${i === src ? '，水源' : isField(st, i) ? '，農田' : ''}${
            wet ? '，有水' : ''
          }${st.level.locks.includes(i) ? '，固定' : ''}`,
        );
        b.appendChild(pipeSvg(m, wet));
        if (i === src) b.appendChild(elementToken('sea'));
        else if (isField(st, i)) b.appendChild(elementToken(wet ? 'forest' : 'earth'));
        return b;
      }),
    );
    hintBtn.disabled = won;
    const c = Object.values(solvedByTier).reduce((a, b) => a + b, 0);
    const prog = aside.querySelector('.prog');
    if (c) {
      const p = document.createElement('p');
      p.className = 'prog';
      p.textContent = `共灌溉 ${c} 片田（初 ${solvedByTier.l ?? 0}／中 ${solvedByTier.m ?? 0}／高 ${solvedByTier.h ?? 0}）`;
      prog ? prog.replaceWith(p) : aside.appendChild(p);
    } else prog?.remove();
  }

  function after(): void {
    const c = check(st);
    if (c?.ok && !won) {
      won = true;
      solvedByTier[tier] = (solvedByTier[tier] ?? 0) + 1;
      save();
      setMsg(c.text, 'good');
    } else if (!won) setMsg('');
    draw();
  }

  function turn(i: number, k: number): void {
    if (won) return;
    st = step(st, { type: 'turn', i, k });
    after();
  }

  pipes.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-i]');
    if (b) turn(Number((b as HTMLElement).dataset.i), 1);
  });
  pipes.addEventListener('contextmenu', (e) => {
    const b = (e.target as HTMLElement).closest('[data-i]');
    if (!b) return;
    e.preventDefault();
    turn(Number((b as HTMLElement).dataset.i), 3);
  });
  hintBtn.addEventListener('click', () => {
    const before = st.cur.join();
    st = step(st, { type: 'hint' });
    if (st.cur.join() === before) return;
    setMsg('把發亮的那格轉到正確的方向了。', '');
    after();
  });
  resetBtn.addEventListener('click', () => {
    st = step(st, { type: 'reset' });
    won = false;
    setMsg('');
    draw();
  });
  newBtn.addEventListener('click', () => start());

  start();
}
