import type { GameState } from './types.js';

export function createRng(seed: number): { next: () => number; get state(): number } {
  let state = seed >>> 0;
  return {
    get state() {
      return state;
    },
    next(): number {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0x100000000;
    },
  };
}

export function shuffle<T>(items: T[], rng: { next: () => number }): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

export function nextInstanceId(state: GameState): { id: string; state: GameState } {
  const next = state.instanceCounter + 1;
  return {
    id: `inst_${next}`,
    state: { ...state, instanceCounter: next },
  };
}

export function getArcaneForTurn(turn: number): number {
  if (turn <= 3) {
    return turn + 2;
  }
  return Math.min(turn + 2, 10);
}

export function getOpponent(playerId: 0 | 1): 0 | 1 {
  return playerId === 0 ? 1 : 0;
}
