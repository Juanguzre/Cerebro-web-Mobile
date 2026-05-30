// services/storage/sudokuProgressStorage.ts

import AsyncStorage from "@react-native-async-storage/async-storage";

import { type SavedSudokuSnapshot } from "@/domain/sudoku/sudokuProgress";
import { resolveConfig } from "@/services/config";

export type LocalSudokuStorage = {
  activeProgress: SavedSudokuSnapshot | null;
  bestTimes: Record<string, number>;
};

export type SudokuProgressStorage = typeof sudokuProgressStorage;

const EMPTY_STORAGE: LocalSudokuStorage = {
  activeProgress: null,
  bestTimes: {},
};

function getStorageKey() {
  const config = resolveConfig();
  return `${config.AUTH_STORAGE_KEY}_sudoku_progress`;
}

async function readStorage(): Promise<LocalSudokuStorage> {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey());
    if (!raw) return { ...EMPTY_STORAGE, bestTimes: {} };

    const parsed = JSON.parse(raw) as Partial<LocalSudokuStorage>;
    return {
      activeProgress: parsed.activeProgress ?? null,
      bestTimes: parsed.bestTimes ?? {},
    };
  } catch {
    return { ...EMPTY_STORAGE, bestTimes: {} };
  }
}

async function writeStorage(data: LocalSudokuStorage): Promise<void> {
  try {
    await AsyncStorage.setItem(getStorageKey(), JSON.stringify(data));
  } catch {
    // Si falla el storage local no debe bloquear el juego
  }
}

export const sudokuProgressStorage = {
  async getActiveProgress(): Promise<SavedSudokuSnapshot | null> {
    const data = await readStorage();
    return data.activeProgress;
  },

  async setActiveProgress(snapshot: SavedSudokuSnapshot): Promise<void> {
    console.log("Saving active progress to storage", snapshot);
    const data = await readStorage();
    await writeStorage({ ...data, activeProgress: snapshot });
  },

  async clearActiveProgress(): Promise<void> {
    const data = await readStorage();
    await writeStorage({ ...data, activeProgress: null });
  },

  async getBestTimes(): Promise<Record<string, number>> {
    const data = await readStorage();
    return data.bestTimes;
  },

  async updateBestTime(
    difficultyLabel: string,
    seconds: number,
  ): Promise<boolean> {
    const key = difficultyLabel.toLowerCase();
    const data = await readStorage();
    const current = data.bestTimes[key];

    if (current !== undefined && current <= seconds) return false;

    await writeStorage({
      ...data,
      bestTimes: { ...data.bestTimes, [key]: seconds },
    });

    return true;
  },

  async clearAll(): Promise<void> {
    await writeStorage({ ...EMPTY_STORAGE, bestTimes: {} });
  },

  async getAll(): Promise<LocalSudokuStorage> {
    return readStorage();
  },
};
