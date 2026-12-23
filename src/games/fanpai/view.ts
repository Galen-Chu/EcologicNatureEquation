// 五元翻牌畫面：3D 翻牌、訂單進度、偷看一眼（自原型移植）。
import { el } from '../../core/elements';
import { loadSave, storeSave } from '../../core/storage';
import { elementToken } from '../../core/ui/token';
import { buildShell, msgLine } from '../../core/ui/shell';
import { initTheme } from '../../core/ui/theme';
import { segmented, syncSegmented } from '../../core/ui/segmented';
import { randomSeed } from '../../core/rng';
import type { GameState } from './rules';
import { check, init, stars, step } from './rules';
import { LEAF, generate, type Tier } from './generator';
import './game.css';
import '../../core/ui/base.css';

const nameOf = (id: string): string => (id === LEAF ? '枯葉' : el(id).name);

function cardFace(id: string): HTMLSpanElement {
  if (id === LEAF) {
    const s = document.createElement('span');
    s.className = 'tok leaf';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = '葉';
    return s;
  }
  return elementToken(id);
}

export function mount(app: HTMLElement): void {
  initTheme();
  const save0 = loadSave('fanpai');
  const solvedByTier: Record<string, number> = {
    ...((save0.path?.solvedByTier as Record<string, number> | undefined) ?? {}),
  };
  const bestStars: Record<string, number> = {
    ...((save0.path?.bestStars as Record<string, number> | undefined) ?? {}),
  };
  let tier: Tier = (save0.lastTier as Tier) ?? 'l';
  if (tier !== 'l' && tier !== 'm' && tier !== 'h') tier = 'l';
  let seed = randomSeed();
  let st: GameState = init(generate(tier, seed));

  const save = () =>
    storeSave('fanpai', { lastTier: tier, path: { solvedByTier, bestStars } });

  const seg = segmented<Tier>(
    [
      { v: 'l', t: '初階 12 張' },
      { v: 'm', t: '中階 16 張' },
      { v: 'h', t: '高階 20 張' },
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
  const deck = document.createElement('div');
  deck.className = 'deck';
  deck.id = 'deck';
  stage.appendChild(deck);

  const count = document.createElement('div');
  count.className = 'count';
  function stat(before: string, after: string, id: string): HTMLElement {
    const span = document.createElement('span');
    span.append(document.createTextNode(before));
    const b = document.createElement('b');
    b.id = id;
    b.textContent = '0';
    span.append(b, document.createTextNode(after));
    count.appendChild(span);
    return b;
  }
  const movesB = stat('翻了 ', ' 次', 'moves');
  const pairsB = stat('配對 ', '', 'pairs');
  const peeksB = stat('偷看 ', ' 次', 'peeks');

  const msg = msgLine();
  const hintBtn = document.createElement('button');
  hintBtn.type = 'button';
  hintBtn.className = 'btn';
  hintBtn.id = 'hintBtn';
  hintBtn.textContent = '偷看一眼';
  const newBtn = document.createElement('button');
  newBtn.type = 'button';
  newBtn.className = 'btn primary';
  newBtn.id = 'newBtn';
  newBtn.textContent = '重新洗牌';
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(hintBtn, newBtn);

  const gotLabel = document.createElement('p');
  gotLabel.className = 'label';
  gotLabel.textContent = '訂單：要合成出這些元素';
  const got = document.createElement('div');
  got.className = 'got';
  got.id = 'got';

  const main = document.createElement('div');
  main.append(head, stage, count, msg, actions, gotLabel, got);

  const playH = document.createElement('h3');
  playH.textContent = '玩法';
  const playUl = document.createElement('ul');
  for (const t of [
    '每次翻開兩張牌。兩張牌有配方，而且合成出的元素是訂單需要的，才算配對成功。',
    '配不成的兩張牌會再蓋回去，記住它們的位置。',
    '小心：配對的方式不只一種。太陽可以配海洋，也可以配大地……如果亂配，最後可能剩下幾張怎麼都配不起來。',
    '牌堆裡混了幾張枯葉，它們什麼都配不了，翻到就是浪費一次。',
    '訂單全部完成就過關。翻牌次數在配對組數兩倍以內三顆星，三倍半以內兩顆星。「偷看一眼」會把所有牌亮一秒，用了就拿不到三顆星。',
  ]) {
    const li = document.createElement('li');
    li.textContent = t;
    playUl.appendChild(li);
  }
  const recH = document.createElement('h3');
  recH.textContent = '訂單上元素的配方';
  const recUl = document.createElement('ul');
  recUl.id = 'recipes';
  const note = document.createElement('p');
  note.textContent = '每一副牌都是從一組配方拆成的，所以一定有辦法全部配完。';
  const prog = document.createElement('p');
  prog.className = 'prog';
  const aside = document.createElement('div');
  aside.append(playH, playUl, recH, recUl, note, prog);

  const shell = buildShell({
    title: '五元翻牌',
    sub: '翻開兩張牌，有配方就能配對合成。記住每張牌的位置，也要想好怎麼配，別讓最後幾張配不起來。',
    tiers: seg,
    main,
    aside,
  });
  app.appendChild(shell.root);

  function setMsg(t: string, cls = ''): void {
    msg.textContent = t;
    msg.className = `msg ${cls}`.trim();
  }

  function start(newSeed = true): void {
    if (newSeed) seed = randomSeed();
    st = init(generate(tier, seed));
    setMsg('');
    draw();
  }

  function draw(): void {
    syncSegmented(seg, tier);
    const { cards, c } = st.level;
    title.textContent = `${cards.length} 張牌・${st.level.need.length} 組配對`;
    meta.textContent = `牌號 ${tier}-${seed}`;
    deck.style.setProperty('--c', String(c));
    deck.replaceChildren(
      ...cards.map((e, i) => {
        const isUp = st.up.includes(i) || st.peek;
        const isGone = st.gone.includes(i);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `card${isUp ? ' up' : ''}${isGone ? ' gone' : ''}${st.miss.includes(i) ? ' miss' : ''}`;
        b.dataset.i = String(i);
        b.setAttribute('aria-label', isUp || isGone ? nameOf(e) : '蓋著的牌');
        const inn = document.createElement('span');
        inn.className = 'in';
        const back = document.createElement('span');
        back.className = 'face back';
        const front = document.createElement('span');
        front.className = 'face front';
        front.appendChild(cardFace(e));
        const small = document.createElement('small');
        small.textContent = nameOf(e);
        front.appendChild(small);
        inn.append(back, front);
        b.appendChild(inn);
        return b;
      }),
    );
    movesB.textContent = String(st.moves);
    pairsB.textContent = `${st.gone.length / 2} / ${st.level.need.length}`;
    peeksB.textContent = String(st.peeks);
    const cnt: Record<string, number> = {};
    st.level.need.forEach((x) => (cnt[x] = (cnt[x] ?? 0) + 1));
    const gc: Record<string, number> = {};
    st.got.forEach((x) => (gc[x] = (gc[x] ?? 0) + 1));
    got.replaceChildren(
      ...Object.entries(cnt).map(([e, n]) => {
        const s = document.createElement('span');
        s.className = `ord${(gc[e] ?? 0) >= n ? ' ok' : ''}`;
        s.appendChild(elementToken(e));
        s.append(`${el(e).name} `);
        const b = document.createElement('b');
        b.textContent = `${gc[e] ?? 0}/${n}`;
        s.appendChild(b);
        return s;
      }),
    );
    recUl.replaceChildren(
      ...st.level.chosen.map((r) => {
        const li = document.createElement('li');
        li.textContent = `${el(r.result).name}＝${el(r.a).name}＋${el(r.b).name}`;
        return li;
      }),
    );
    hintBtn.disabled = st.over || st.peek || st.up.length > 0;
    const total = Object.values(solvedByTier).reduce((a, b) => a + b, 0);
    prog.textContent = total
      ? `共完成 ${total} 副（最好星等 初${bestStars.l ?? 0} 中${bestStars.m ?? 0} 高${bestStars.h ?? 0}）`
      : '';
  }

  deck.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-i]');
    if (!b || st.over || st.peek || st.up.length >= 2) return;
    const i = Number((b as HTMLElement).dataset.i);
    st = step(st, { type: 'flip', i });
    if (st.lastMsg) {
      setMsg(st.lastMsg.text, st.lastMsg.cls);
      if (st.over) {
        const c = check(st);
        if (c) {
          setMsg(c.text, c.ok ? 'good' : 'bad');
          if (c.ok) {
            solvedByTier[tier] = (solvedByTier[tier] ?? 0) + 1;
            bestStars[tier] = Math.max(bestStars[tier] ?? 0, stars(st));
            save();
          }
        }
      }
      draw();
      if (!st.over && st.miss.length) {
        window.setTimeout(() => {
          st = step(st, { type: 'flipBack' });
          draw();
        }, 900);
      }
      return;
    }
    setMsg('');
    draw();
  });
  hintBtn.addEventListener('click', () => {
    st = step(st, { type: 'peek' });
    if (st.peek) {
      setMsg('偷看一眼……（用了就拿不到三顆星）');
      draw();
      window.setTimeout(() => {
        st = step(st, { type: 'peekEnd' });
        draw();
      }, 1000);
    }
  });
  newBtn.addEventListener('click', () => start());

  start();
}
