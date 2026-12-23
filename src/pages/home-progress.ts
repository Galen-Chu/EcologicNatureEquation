// 大廳的每款進度摘要：讀各自的 five.{key}.v1 存檔（存檔形狀見各遊戲 view 的 storeSave）。
// 純函式、不碰 DOM，方便單元測試；顯示不出任何有意義數字時回 null（不亮徽章）。
import type { GameSave } from '../core/storage';
import { ELEMENTS } from '../core/elements';

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

const rec = (v: unknown): Record<string, number> => {
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>).filter(
      ([, x]) => typeof x === 'number' && Number.isFinite(x),
    ) as [string, number][],
  );
};

const sum = (r: Record<string, number>): number =>
  Object.values(r).reduce((a, b) => a + b, 0);

/** 分母是各款文件上的總數（data/games.json 的 tiers）：合成 6 關、矩陣 8 題、復育路線 14 關 */
export function progressOf(key: string, save: GameSave): string | null {
  const path = save.path ?? {};
  switch (key) {
    // path.solvedByTier：各難度已解關數加總
    case 'cunluo':
    case 'daoliu':
    case 'huanzhen':
    case 'oula':
    case 'pingheng':
    case 'shuilu':
    case 'xianji':
    case 'xingzhen':
    case 'yinshui': {
      const n = sum(rec(path.solvedByTier));
      return n > 0 ? `已解 ${n} 關` : null;
    }
    // 另記各難度最佳星等
    case 'fanpai':
    case 'pindi': {
      const n = sum(rec(path.solvedByTier));
      const stars = Math.max(0, ...Object.values(rec(path.bestStars)));
      return n > 0 ? `已解 ${n} 副${stars > 0 ? `・最好 ★${stars}` : ''}` : null;
    }
    case 'fuyu': {
      const best = rec(path.best);
      const done = Object.keys(best).filter((k) => best[k] > 0).length;
      const stars = sum(best);
      return done > 0 ? `路線 ${done}/14・★${stars}` : null;
    }
    case 'hecheng': {
      const cleared = Array.isArray(path.cleared) ? path.cleared.length : 0;
      const disc = Array.isArray(path.disc) ? path.disc.length : 0;
      return cleared > 0 || disc > 0
        ? `關卡 ${cleared}/6・圖鑑 ${disc}/${ELEMENTS.length}`
        : null;
    }
    case 'juzhen': {
      const f = num(save.best?.first);
      return f !== null && f > 0 ? `首次答對 ${f}/8` : null;
    }
    case 'shuzhi': {
      const n = num(path.solved);
      return n ? `已收集 ${n} 幅風景` : null;
    }
    case 'wujin': {
      const n = num(path.count);
      return n ? `已答 ${n} 題` : null;
    }
    case 'heliu': {
      const vals = Object.values(rec(save.best));
      const m = vals.length ? Math.max(...vals) : 0;
      return m > 0 ? `最高 ${m} 分` : null;
    }
    // 這三款 best 是「越低越好」
    case 'tuishi':
    case 'xunhuo':
    case 'zhuanpan': {
      const vals = Object.values(rec(save.best));
      if (!vals.length) return null;
      const m = Math.min(...vals);
      return key === 'xunhuo' ? `最少失誤 ${m}` : key === 'tuishi' ? `最少 ${m} 推` : `最少 ${m} 步`;
    }
    default:
      return null;
  }
}
