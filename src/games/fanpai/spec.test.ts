// 五元翻牌：構造可解、重現性、翻牌規則（docs/08 §3）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { BASE_IDS, react } from '../../core/elements';
import { fanpai } from './module';
import { LEAF, generate, type Level, type Tier } from './generator';
import { check, init, needLeft, stars, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

const lv2of = (lv: Level) =>
  lv.chosen.filter((r) => !(BASE_IDS.includes(r.a) && BASE_IDS.includes(r.b))).length;

describe('構造可解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 副牌全數通過`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `fp${t}${i}`);
      const rep = batchValidate(fanpai, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    }, 600_000);
  }
  it('規格隨難度（牌數／枯葉／欄數／二階配方）', () => {
    expect(generate('l', 'st1').cards.length).toBe(12);
    expect(generate('m', 'st1').cards.length).toBe(16);
    expect(generate('h', 'st1').cards.length).toBe(20);
    expect(generate('l', 'st1').cards.filter((x) => x === LEAF).length).toBe(2);
    expect(generate('h', 'st1').cards.filter((x) => x === LEAF).length).toBe(2);
    expect(generate('l', 'st1').c).toBe(4);
    expect(generate('h', 'st1').c).toBe(5);
    expect(lv2of(generate('h', 'hv1'))).toBe(3);
    expect(lv2of(generate('l', 'lv1'))).toBe(0);
    expect(lv2of(generate('m', 'mv1'))).toBe(0);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同副牌', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same11');
      const b = generate(t, 'same11');
      expect(a.cards).toEqual(b.cards);
      expect(a.need).toEqual(b.need);
      expect(a.chosen).toEqual(b.chosen);
    }
  });
  it('迴歸種子的牌指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.cards, lv.c, lv.need]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('翻牌與配對規則', () => {
  it('完美配對：照訂單配方翻，全配完三星', () => {
    for (const t of TIERS) {
      let s = init(generate(t, 'pp1'));
      s = playPerfect(s);
      expect(status(s), t).toBe('won');
      expect([...s.got].sort()).toEqual([...s.level.need].sort());
      expect(s.moves).toBe(s.level.need.length);
      expect(stars(s)).toBe(3);
      expect(check(s)!.ok).toBe(true);
    }
  });
  it('枯葉互翻：沒有配方，miss 後蓋回', () => {
    let s = init(generate('l', 'lf1'));
    const leaves = s.level.cards.map((e, i) => (e === LEAF ? i : -1)).filter((i) => i >= 0);
    expect(leaves.length).toBe(2);
    s = step(s, { type: 'flip', i: leaves[0] });
    s = step(s, { type: 'flip', i: leaves[1] });
    expect(s.miss).toEqual(leaves);
    expect(s.moves).toBe(1);
    expect(s.lastMsg?.text).toContain('沒有配方');
    s = step(s, { type: 'flipBack' });
    expect(s.up).toEqual([]);
    expect(s.miss).toEqual([]);
    expect(status(s)).toBe('playing');
  });
  it('有配方但訂單不需要：只 miss 不配對', () => {
    let found = false;
    for (let k = 0; k < 20 && !found; k++) {
      let s = init(generate('m', `nn${k}`));
      const { cards, need } = s.level;
      outer: for (let i = 0; i < cards.length; i++)
        for (let j = i + 1; j < cards.length; j++) {
          const r0 = react(cards[i], cards[j]);
          if (!r0 || need.includes(r0)) continue;
          s = step(s, { type: 'flip', i });
          s = step(s, { type: 'flip', i: j });
          expect(s.lastMsg?.cls).toBe('bad');
          expect(s.lastMsg?.text).toContain('會變成');
          expect(s.gone).toEqual([]);
          found = true;
          break outer;
        }
    }
    expect(found).toBe(true);
  });
  it('重翻同一張、翻超過兩張：無效', () => {
    let s = init(generate('l', 'inv1'));
    const leaves = s.level.cards.map((e, i) => (e === LEAF ? i : -1)).filter((i) => i >= 0);
    s = step(s, { type: 'flip', i: leaves[0] });
    expect(step(s, { type: 'flip', i: leaves[0] })).toBe(s);
    s = step(s, { type: 'flip', i: leaves[1] });
    const other = s.level.cards.findIndex((_, k) => !leaves.includes(k));
    expect(step(s, { type: 'flip', i: other })).toBe(s);
  });
  it('手工關卡：剩牌配不起來時失敗收場', () => {
    const hand: Level = {
      tier: 'l',
      seed: 'hand1',
      cards: ['rain', 'earth', 'forest', 'leaf'],
      c: 4,
      chosen: [
        { a: 'rain', b: 'earth', result: 'mud' },
        { a: 'forest', b: 'sun', result: 'flower' },
      ],
      need: ['mud', 'flower'],
    };
    let s = init(hand);
    s = step(s, { type: 'flip', i: 0 });
    s = step(s, { type: 'flip', i: 1 });
    expect(status(s)).toBe('stuck');
    expect(s.stuckLeft).toEqual(['forest']);
    expect(check(s)!.ok).toBe(false);
    expect(check(s)!.text).toContain('森林');
    expect(step(s, { type: 'flip', i: 2 })).toBe(s);
  });
});

describe('偷看（提示）與星等', () => {
  it('偷看：全部亮起、計次、結束還原；翻著牌時不能偷看', () => {
    let s = init(generate('m', 'pk1'));
    s = step(s, { type: 'flip', i: 0 });
    expect(step(s, { type: 'peek' })).toBe(s);
    s = step(s, { type: 'flipBack' });
    const h = fanpai.hint(s);
    expect(h).not.toBeNull();
    s = step(s, h!.action);
    expect(s.peek).toBe(true);
    expect(s.peeks).toBe(1);
    s = step(s, { type: 'peekEnd' });
    expect(s.peek).toBe(false);
  });
  it('每組配對前都偷看一次也能完成全部訂單，但星等掉到二', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 2; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        for (const r of s.level.chosen) {
          const h = fanpai.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          expect(s.peek).toBe(true);
          s = step(s, { type: 'peekEnd' });
          let i = -1;
          let j = -1;
          s.level.cards.forEach((e, k2) => {
            if (s.gone.includes(k2)) return;
            if (i < 0 && e === r.a) i = k2;
            else if (j < 0 && e === r.b) j = k2;
          });
          s = step(s, { type: 'flip', i });
          s = step(s, { type: 'flip', i: j });
          expect(s.lastMsg?.cls).toBe('good');
        }
        expect(status(s), `${t}-${k}`).toBe('won');
        expect(s.peeks).toBe(s.level.need.length);
        expect(stars(s)).toBe(2);
        expect(needLeft(s)).toEqual([]);
      }
    }
  });
});

/** 照訂單配方順序翻牌（測試知道整副牌，模擬完美記憶） */
function playPerfect(s: ReturnType<typeof init>): ReturnType<typeof init> {
  for (const r of s.level.chosen) {
    let i = -1;
    let j = -1;
    s.level.cards.forEach((e, k) => {
      if (s.gone.includes(k)) return;
      if (i < 0 && e === r.a) i = k;
      else if (j < 0 && e === r.b) j = k;
    });
    expect(i, `找不到 ${r.a}`).toBeGreaterThanOrEqual(0);
    expect(j, `找不到 ${r.b}`).toBeGreaterThanOrEqual(0);
    s = step(s, { type: 'flip', i });
    s = step(s, { type: 'flip', i: j });
    expect(s.lastMsg?.cls, `配對應成功：${r.a}＋${r.b}`).toBe('good');
    expect(s.up).toEqual([]);
  }
  return s;
}
