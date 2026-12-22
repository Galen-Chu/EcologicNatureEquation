// ElementToken（C-02）：所有元素顯示都經過它，確保顏色、字與無障礙一致。
// 狀態（淡化/高亮/彈出）以 class 表達，遊戲 CSS 定義外觀；顏色與文字永遠來自 data/。
import { el } from '../elements';

export interface TokenOpts {
  cls?: string;
  style?: string;
}

export function elementToken(id: string, opts: TokenOpts = {}): HTMLSpanElement {
  const d = el(id);
  const s = document.createElement('span');
  s.className = `tok ${opts.cls ?? ''}`.trim();
  s.style.background = d.color;
  s.style.color = d.text_color;
  if (opts.style) s.setAttribute('style', `${s.getAttribute('style')};${opts.style}`);
  s.textContent = d.glyph;
  s.setAttribute('aria-hidden', 'true');
  return s;
}
