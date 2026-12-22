// 輸入（C-08）：格子鍵盤導覽與事件代理。點擊／觸控由按鈕原生行為處理（最小 44px 由 CSS 保證）。

/** 讓 [data-i] 按鈕群組支援方向鍵移動焦點（格子類） */
export function gridKeyboardNav(root: HTMLElement, n: number): void {
  root.addEventListener('keydown', (e) => {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (!keys.includes(e.key)) return;
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (!btn || !root.contains(btn)) return;
    e.preventDefault();
    const i = Number(btn.dataset.i);
    const r = Math.floor(i / n);
    const c = i % n;
    const nr = e.key === 'ArrowUp' ? Math.max(0, r - 1) : e.key === 'ArrowDown' ? Math.min(n - 1, r + 1) : r;
    const nc = e.key === 'ArrowLeft' ? Math.max(0, c - 1) : e.key === 'ArrowRight' ? Math.min(n - 1, c + 1) : c;
    const next = root.querySelector<HTMLElement>(`[data-i="${nr * n + nc}"]`);
    next?.focus();
  });
}

/** 點擊代理：root 內點到帶 data-{attr} 的元素時呼叫 cb */
export function delegateClick(root: HTMLElement, attr: string, cb: (el: HTMLElement) => void): void {
  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>(`[data-${attr}]`);
    if (t && root.contains(t)) cb(t);
  });
}
