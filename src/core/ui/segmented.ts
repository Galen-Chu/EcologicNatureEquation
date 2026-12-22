// Segmented（難度切換，C-04）：aria-pressed 標示目前選項。
export interface SegItem<T extends string> {
  v: T;
  t: string;
}

export function segmented<T extends string>(
  items: SegItem<T>[],
  cur: T,
  onPick: (v: T) => void,
  label = '難度',
): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'seg';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', label);
  for (const it of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.t = it.v;
    b.textContent = it.t;
    b.setAttribute('aria-pressed', String(it.v === cur));
    b.addEventListener('click', () => onPick(it.v));
    box.appendChild(b);
  }
  return box;
}

export function syncSegmented(box: HTMLDivElement, cur: string): void {
  for (const b of box.querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(b.dataset.t === cur));
  }
}
