// 遊戲外殼：標題、難度切換、規則側欄、主區與動作列的固定版面（docs/06 §7）。
// 主區內容由各遊戲自組；本檔只負責框架與主題切換按鈕。

import { cycleTheme } from './theme';

export interface ShellCfg {
  title: string;
  sub: string;
  tiers: HTMLElement;
  main: HTMLElement;
  aside: HTMLElement;
}

export interface Shell {
  root: HTMLElement;
  mainPanel: HTMLElement;
}

export function buildShell(cfg: ShellCfg): Shell {
  const root = document.createElement('div');
  root.className = 'wrap';

  const header = document.createElement('header');
  const headLeft = document.createElement('div');
  const h1 = document.createElement('h1');
  h1.textContent = cfg.title;
  const sub = document.createElement('p');
  sub.className = 'sub';
  sub.textContent = cfg.sub;
  headLeft.append(h1, sub);
  const headRight = document.createElement('div');
  headRight.style.display = 'flex';
  headRight.style.gap = '8px';
  headRight.style.alignItems = 'center';
  const themeBtn = document.createElement('button');
  themeBtn.className = 'btn';
  themeBtn.type = 'button';
  themeBtn.id = 'themeBtn';
  themeBtn.textContent = '主題';
  themeBtn.setAttribute('aria-label', '切換深色或淺色主題');
  themeBtn.addEventListener('click', () => cycleTheme());
  headRight.append(cfg.tiers, themeBtn);
  header.append(headLeft, headRight);

  const layout = document.createElement('div');
  layout.className = 'layout';
  const mainPanel = document.createElement('main');
  mainPanel.className = 'panel';
  mainPanel.appendChild(cfg.main);
  const aside = document.createElement('aside');
  aside.className = 'panel';
  aside.appendChild(cfg.aside);
  layout.append(mainPanel, aside);

  root.append(header, layout);
  return { root, mainPanel };
}

/** 動作列 */
export function actionsRow(buttons: HTMLButtonElement[]): HTMLDivElement {
  const row = document.createElement('div');
  row.className = 'actions';
  row.append(...buttons);
  return row;
}

/** 狀態訊息列（aria-live） */
export function msgLine(): HTMLParagraphElement {
  const p = document.createElement('p');
  p.className = 'msg';
  p.id = 'msg';
  p.setAttribute('aria-live', 'polite');
  return p;
}

/** 標題列：h2＋meta */
export function qhead(title: string): { box: HTMLDivElement; h2: HTMLHeadingElement; meta: HTMLSpanElement } {
  const box = document.createElement('div');
  box.className = 'qhead';
  const h2 = document.createElement('h2');
  h2.id = 'title';
  h2.textContent = title;
  const meta = document.createElement('span');
  meta.id = 'meta';
  box.append(h2, meta);
  return { box, h2, meta };
}
