// 首頁：20 款遊戲列表。全部已開發正式版，連到 /pages/。
import gamesJson from '../../data/games.json';
import { elementToken } from '../core/ui/token';
import { initTheme } from '../core/ui/theme';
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
list.className = 'games';
for (const g of gamesJson.games as GameMeta[]) {
  const card = document.createElement(READY.has(g.key) ? 'a' : 'div');
  card.className = `card ${READY.has(g.key) ? 'ready' : ''}`;
  if (READY.has(g.key)) {
    (card as HTMLAnchorElement).href = `/pages/${g.key}.html`;
  }
  const top = document.createElement('div');
  top.className = 'top';
  const num = document.createElement('span');
  num.className = 'no';
  num.textContent = String(g.no).padStart(2, '0');
  const cat = document.createElement('span');
  cat.className = 'cat';
  cat.textContent = g.cat;
  top.append(num, cat);
  const h2 = document.createElement('h2');
  h2.textContent = g.name;
  const role = document.createElement('p');
  role.textContent = READY.has(g.key) ? g.pitch : `${g.role}（尚未開發）`;
  card.append(top, h2, role);
  list.appendChild(card);
}

wrap.append(header, list);
app.appendChild(wrap);

// 標題旁的五個基本元素（顏色與文字永遠來自 data/）
const deco = document.createElement('div');
deco.className = 'deco';
for (const id of ['sun', 'sea', 'rain', 'earth', 'forest']) deco.appendChild(elementToken(id));
header.appendChild(deco);
