// 本機存檔（C-07）：鍵名 five.{gameKey}.v1；讀寫都包 try/catch，失敗不影響遊玩。

export interface GameSave {
  lastTier?: string;
  best?: Record<string, number>;
  stars?: Record<string, number>;
  path?: Record<string, unknown>;
}

export function saveKey(gameKey: string): string {
  return `five.${gameKey}.v1`;
}

export function loadSave(gameKey: string): GameSave {
  try {
    const v = localStorage.getItem(saveKey(gameKey));
    return v === null ? {} : (JSON.parse(v) as GameSave);
  } catch {
    return {};
  }
}

export function storeSave(gameKey: string, save: GameSave): void {
  try {
    localStorage.setItem(saveKey(gameKey), JSON.stringify(save));
  } catch {
    /* 存檔失敗可略：遊玩不受影響 */
  }
}

/** 全域設定（主題等）的存取 */
export function loadPref(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function storePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* 同上 */
  }
}
