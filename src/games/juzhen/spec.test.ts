// 五元矩陣：題目完整性、洗牌重現性、玩法規則（docs/08；固定題組＋種子洗牌）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { batchValidate } from '../../core/game';
import { hashString } from '../../core/rng';
import { juzhen } from './module';
import { QUESTIONS } from './levels';
import { answerOf, generate, init, status, step } from './rules';

const N = process.env.FULL_BATCH === '1' ? 300 : 60;

describe('題目完整性', () => {
  it('8 題、每題 4 個以上選項、recipe 題由 data 推導', () => {
    expect(QUESTIONS.length).toBe(8);
    for (const q of QUESTIONS) {
      expect(q.wrong.length + 1).toBeGreaterThanOrEqual(4);
      expect(answerOf(q).length).toBeGreaterThan(0);
    }
    expect(answerOf(QUESTIONS[0])).toEqual(['rainbow']);
    expect(answerOf(QUESTIONS[6])).toEqual(['snow']);
  });
  it('verify 全數通過（batchValidate 腳手架）', () => {
    for (const tier of ['main']) {
      const rep = batchValidate(juzhen, tier, ['seed-a']);
      expect(rep.failed).toBe(0);
    }
  });
  it(`批次 ${N} 個種子：洗牌後的關卡全部通過驗證`, () => {
    const seeds = Array.from({ length: N }, (_, i) => `jb${i}`);
    const rep = batchValidate(juzhen, 'main', seeds);
    expect(rep.failed).toBe(0);
  });
});

describe('洗牌重現性與迴歸', () => {
  it('同種子＝同選項順序；不同種子通常不同', () => {
    const a = generate('main', 'abc');
    const b = generate('main', 'abc');
    expect(a.questions.map((q) => q.correct)).toEqual(b.questions.map((q) => q.correct));
    expect(a.questions.map((q) => q.options)).toEqual(b.questions.map((q) => q.options));
    let diff = 0;
    for (let i = 0; i < 40; i++) {
      const c = generate('main', `s${i}`);
      if (c.questions.some((q, k) => q.correct !== a.questions[k].correct)) diff++;
    }
    expect(diff).toBeGreaterThan(0);
  });
  it('迴歸種子的洗牌指紋不變', () => {
    const reg = JSON.parse(
      readFileSync(fileURLToPath(new URL('./regression.json', import.meta.url)), 'utf8'),
    ) as Record<string, string>;
    for (const [seed, want] of Object.entries(reg)) {
      const lv = generate('main', seed);
      const fp = hashString(JSON.stringify(lv.questions.map((q) => q.correct)));
      expect(fp, `種子 ${seed}`).toBe(want);
    }
  });
});

describe('玩法規則', () => {
  it('答對記錄一次答對／重試；答錯標記且不可重點', () => {
    let s = init(generate('main', 't1'));
    const wrong = s.level.questions[0].options.findIndex((_, k) => k !== s.level.questions[0].correct);
    s = step(s, { type: 'choose', opt: wrong });
    expect(s.qs[0].wrong).toEqual([wrong]);
    const again = step(s, { type: 'choose', opt: wrong });
    expect(again).toBe(s); // 已錯選項不可重點
    s = step(s, { type: 'choose', opt: s.level.questions[0].correct });
    expect(s.qs[0].solved).toBe(true);
    expect(status(s)).toBe('playing'); // 還有 7 題
  });
  it('提示標記會存進該題紀錄', () => {
    let s = init(generate('main', 't2'));
    s = step(s, { type: 'hint' });
    s = step(s, { type: 'choose', opt: s.level.questions[0].correct });
    expect(s.qs[0].hinted).toBe(true);
    expect(s.qs[0].solved).toBe(true);
  });
  it('切題重置答錯標記（原型行為）', () => {
    let s = init(generate('main', 't3'));
    const wrong = s.level.questions[0].options.findIndex((_, k) => k !== s.level.questions[0].correct);
    s = step(s, { type: 'choose', opt: wrong });
    s = step(s, { type: 'goto', i: 1 });
    s = step(s, { type: 'goto', i: 0 });
    expect(s.qs[0].wrong).toEqual([]);
  });
  it('restart 清空全部作答', () => {
    let s = init(generate('main', 't4'));
    s = step(s, { type: 'choose', opt: s.level.questions[0].correct });
    expect(s.qs[0].solved).toBe(true);
    s = step(s, { type: 'restart' });
    expect(s.qs.every((q) => !q.solved && q.wrong.length === 0)).toBe(true);
  });
});

describe('只靠提示＋作答能解完全部 8 題', () => {
  it('每題看提示後逐一嘗試選項直到答對', () => {
    let s = init(generate('main', 'play1'));
    for (let i = 0; i < QUESTIONS.length; i++) {
      s = step(s, { type: 'goto', i });
      const h = juzhen.hint(s);
      expect(h, `第 ${i + 1} 題提示不應中斷`).not.toBeNull();
      s = step(s, h!.action);
      const q = s.level.questions[i];
      let guard = 0;
      while (!s.qs[i].solved) {
        for (let k = 0; k < q.options.length && !s.qs[i].solved; k++) s = step(s, { type: 'choose', opt: k });
        if (++guard > 3) throw new Error(`第 ${i + 1} 題無法答對`);
      }
      expect(s.qs[i].hinted).toBe(true);
    }
    expect(status(s)).toBe('won');
  });
});
