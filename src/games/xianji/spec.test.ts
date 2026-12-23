// 五元獻祭：構造可解、重現性、玩法規則（docs/08 §3）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { xianji } from './module';
import { generate, sameTally, tally, type Tier } from './generator';
import { check, init, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;
const TIERS: Tier[] = ['l', 'm', 'h'];

describe('構造可解（批次驗證）', () => {
  for (const t of TIERS) {
    it(`${t} 難度 ${N} 陣：計畫拆解＝目標成分、庫存夠用`, () => {
      const seeds = Array.from({ length: N }, (_, i) => `o${t}${i}`);
      const rep = batchValidate(xianji, t, seeds);
      expect(rep.failed, rep.failures.map((f) => f.reason).join(';')).toBe(0);
    });
  }
  it('儀式數與空位隨難度', () => {
    expect(generate('l', 'st1').targets.length).toBe(2);
    expect(generate('m', 'st1').targets.length).toBe(3);
    expect(generate('h', 'st1').targets.length).toBe(3);
    expect(generate('l', 'st2').slack).toBe(1);
    expect(generate('h', 'st2').slack).toBe(0);
  });
});

describe('重現性與迴歸', () => {
  it('同種子＝同儀式', () => {
    for (const t of TIERS) {
      const a = generate(t, 'same5');
      const b = generate(t, 'same5');
      expect(a.targets).toEqual(b.targets);
      expect(a.plans).toEqual(b.plans);
      expect(a.inv).toEqual(b.inv);
    }
  });
  it('迴歸種子的陣指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [key, want] of Object.entries(reg)) {
      const [t, seed] = key.split(':');
      const lv = generate(t as Tier, seed);
      const fp = hashString(JSON.stringify([lv.targets, lv.plans, lv.inv]));
      expect(fp, key).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('祭品放上祭壇、拿回、庫存計數正確', () => {
    let s = init(generate('l', 'of1'));
    const id = Object.keys(s.inv)[0];
    const c0 = s.inv[id];
    s = step(s, { type: 'offer', id });
    expect(s.slots[0]).toBe(id);
    expect(s.inv[id]).toBe(c0 - 1);
    s = step(s, { type: 'take', slot: 0 });
    expect(s.slots[0]).toBeNull();
    expect(s.inv[id]).toBe(c0);
  });
  it('成分不對會被拒絕並指出多寡', () => {
    let s = init(generate('l', 'bad2'));
    const someId = Object.keys(s.inv)[0];
    s = step(s, { type: 'offer', id: someId });
    s = step(s, { type: 'go' });
    expect(s.cur).toBe(0);
    const c = check(s);
    expect(c).not.toBeNull();
    expect(c!.ok).toBe(false);
    expect(c!.text).toContain('成分不對');
  });
  it('退回上一場：祭品全額返還', () => {
    let s = init(generate('m', 'un1'));
    const inv0 = { ...s.inv };
    s = step(s, { type: 'hint' });
    s = step(s, { type: 'go' });
    expect(s.cur).toBe(1);
    s = step(s, { type: 'undo' });
    expect(s.cur).toBe(0);
    expect(s.inv).toEqual(inv0);
  });
});

describe('只靠提示能解完（三難度各 2 陣）', () => {
  it('每場提示→啟動法陣，直到所有儀式完成', () => {
    for (const t of TIERS) {
      for (let k = 0; k < 2; k++) {
        let s = init(generate(t, `hs${t}${k}`));
        let guard = 0;
        while (status(s) !== 'won') {
          const h = xianji.hint(s);
          expect(h, `${t} 提示不應中斷`).not.toBeNull();
          s = step(s, h!.action);
          s = step(s, { type: 'go' });
          if (++guard > 6) throw new Error(`${t} 儀式場數異常`);
        }
        expect(check(s)!.ok).toBe(true);
        expect(s.done.length).toBe(s.level.targets.length);
      }
    }
  });
  it('提示的組合拆解後與目標成分一致', () => {
    const lv = generate('h', 'pl1');
    lv.plans.forEach((p, i) => {
      expect(sameTally(tally(p), tally([lv.targets[i]]))).toBe(true);
    });
  });
});
