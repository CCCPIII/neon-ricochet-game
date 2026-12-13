const KEY = 'neon_ricochet_best_v1';

export interface ArcadeBest {
  bestScore: number;
  bestWave: number;
  maxCombo: number;
}

const EMPTY: ArcadeBest = { bestScore: 0, bestWave: 1, maxCombo: 0 };

export function loadArcadeBest(): ArcadeBest {
  if (typeof window === 'undefined') return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as ArcadeBest;
    return parsed && typeof parsed.bestScore === 'number' ? parsed : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function updateArcadeBest(score: number, wave: number, maxCombo: number): ArcadeBest {
  const prev = loadArcadeBest();
  const next: ArcadeBest = {
    bestScore: Math.max(prev.bestScore, score),
    bestWave: Math.max(prev.bestWave, wave),
    maxCombo: Math.max(prev.maxCombo, maxCombo),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}
