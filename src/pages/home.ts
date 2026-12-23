// 首頁（大廳）：20 款依類型分組、各自進度徽章（讀 five.{key}.v1 存檔）。
import gamesJson from '../../data/games.json';
import { elementToken } from '../core/ui/token';
import { initTheme } from '../core/ui/theme';
import { loadSave } from '../core/storage';
import { progressOf } from './home-progress';
import '../core/ui/base.css';
import './home.css';

interface GameMeta {
  no: number;
  name: string;
  key: string;
  folder: string;
  cat: string;
  skill: string;
  role: string;
  pitch: string;
}

const READY = new Set([
  'juzhen', 'wujin', 'xingzhen', 'huanzhen', 'daoliu', 'xianji', 'pingheng', 'oula', 'shuilu',
  'pindi', 'cunluo', 'yinshui', 'fanpai', 'hecheng', 'heliu', 'xunhuo', 'fuyu', 'shuzhi',
  'tuishi', 'zhuanpan',
]);

// 部署到 GitHub Pages 時整站掛在 /EcologicNatureEquation/ 前綴下（vite base）
const BASE = import.meta.env.BASE_URL;

initTheme();

const app = document.getElementById('app')!;
const wrap = document.createElement('div');
wrap.className = 'wrap';

const header = document.createElement('header');
const h1 = document.createElement('h1');
h1.textContent = '五元益智解謎';
const sub = document.createElement('p');
sub.className = 'sub';
sub.textContent = '以太陽、雨、森林、大地、海洋為核心的小遊戲合集（20 款正式版全部上線）';
header.append(h1, sub);

const list = document.createElement('div');
list.className = 'lobby';

// 依類型分組，組內維持 games.json 的編號順序
const sections: { cat: string; games: GameMeta[] }[] = [];
for (const g of gamesJson.games as GameMeta[]) {
  const sec = sections.find((s) => s.cat === g.cat);
  if (sec) sec.games.push(g);
  else sections.push({ cat: g.cat, games: [g] });
}

for (const { cat, games: gs } of sections) {
  const h2 = document.createElement('h2');
  h2.className = 'cat';
  h2.textContent = `${cat}（${gs.length} 款）`;
  const grid = document.createElement('div');
  grid.className = 'games';
  for (const g of gs) {
    const ready = READY.has(g.key);
    const card = document.createElement(ready ? 'a' : 'div');
    card.className = `card ${ready ? 'ready' : ''}`;
    if (ready) (card as HTMLAnchorElement).href = `${BASE}pages/${g.key}.html`;
    const top = document.createElement('div');
    top.className = 'top';
    const numSpan = document.createElement('span');
    numSpan.className = 'no';
    numSpan.textContent = String(g.no).padStart(2, '0');
    const catSpan = document.createElement('span');
    catSpan.className = 'cat-tag';
    catSpan.textContent = g.skill;
    top.append(numSpan, catSpan);
    const h3 = document.createElement('h3');
    h3.textContent = g.name;
    const role = document.createElement('p');
    role.textContent = ready ? g.pitch : `${g.role}（尚未開發）`;
    card.append(top, h3, role);
    if (ready) {
      const prog = progressOf(g.key, loadSave(g.key));
      if (prog) {
        const p = document.createElement('p');
        p.className = 'prog';
        p.textContent = prog;
        card.appendChild(p);
      }
    }
    grid.appendChild(card);
  }
  list.append(h2, grid);
}

wrap.append(header, list);
app.appendChild(wrap);

// 標題旁的五個基本元素（顏色與文字永遠來自 data/）
const deco = document.createElement('div');
deco.className = 'deco';
for (const id of ['sun', 'sea', 'rain', 'earth', 'forest']) deco.appendChild(elementToken(id));
header.appendChild(deco);
