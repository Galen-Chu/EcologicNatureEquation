// 五元推石的背景生成／提示 Worker（docs/04：原型用函式字串建 Worker，正式版改檔案）。
import { generate, hintFor } from './core';
import type { Level } from './core';

onmessage = (e: MessageEvent) => {
  const d = e.data as {
    id: number;
    hint?: number;
    L?: Level;
    blk?: Int8Array;
    p?: number;
    cap?: number;
    tier?: string;
    seed?: string;
  };
  if (d.hint) {
    postMessage({ id: d.id, out: hintFor(d.L!, d.blk!, d.p!, d.cap!) });
  } else {
    postMessage({ id: d.id, out: generate(d.tier!, d.seed!) });
  }
};
