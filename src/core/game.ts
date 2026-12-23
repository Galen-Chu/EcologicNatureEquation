// 每款遊戲必須實作的介面（docs/04 §3）。tiers 用 l/m/h 或自訂（固定題組遊戲如五元合成用關卡代號）。

export type Tier = 'l' | 'm' | 'h';

export interface VerifyResult {
  ok: boolean;
  /** 未通過時的原因，供批次驗證報表 */
  reason?: string;
  /** 求解器算出的最少步數（若遊戲有求解器） */
  par?: number;
}

export interface Hint<Action> {
  action: Action;
  reason: string;
}

export interface GameModule<Level, State, Action> {
  key: string;
  generatorVersion: number;
  /** 'l'|'m'|'h' 或自訂代號（如關卡編號） */
  tiers: readonly string[];
  generate(tier: string, seed: string): Level;
  verify(level: Level): VerifyResult;
  init(level: Level): State;
  step(state: State, action: Action): State;
  status(state: State): 'playing' | 'won' | 'stuck';
  hint(state: State): Hint<Action> | null;
}

/** 批次驗證腳手架（階段 1）：對任一 GameModule 產生 N 關並驗證 */
export interface BatchReport {
  gameKey: string;
  tier: string;
  total: number;
  failed: number;
  dupSeeds: number;
  msPerLevel: number;
  failures: { seed: string; reason: string }[];
}

export function batchValidate<L, S, A>(
  mod: GameModule<L, S, A>,
  tier: string,
  seeds: string[],
): BatchReport {
  const t0 = performance.now();
  const seen = new Set<string>();
  const failures: { seed: string; reason: string }[] = [];
  for (const seed of seeds) {
    let level: L;
    try {
      level = mod.generate(tier, seed);
    } catch (err) {
      failures.push({ seed, reason: `產生例外：${(err as Error).message}` });
      continue;
    }
    const v = mod.verify(level);
    if (!v.ok) failures.push({ seed, reason: v.reason ?? '未知原因' });
    if (seen.has(seed)) continue;
    seen.add(seed);
  }
  const ms = (performance.now() - t0) / seeds.length;
  return {
    gameKey: mod.key,
    tier,
    total: seeds.length,
    failed: failures.length,
    dupSeeds: seeds.length - seen.size,
    msPerLevel: ms,
    failures: failures.slice(0, 5),
  };
}
