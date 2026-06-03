// services/storage/sudokuProgressStorage.ts

import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  deserializeNotes,
  type SavedSudokuSnapshot,
} from "@/domain/sudoku/sudokuProgress";
import { resolveConfig } from "@/services/config";
import { printSnapshotDiff } from "@/services/debug/snapshotDebug";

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
    if (!data.activeProgress) return null;

    printSnapshotDiff("GET ACTIVE PROGRESS", data.activeProgress);

    const deserialized = {
      ...data.activeProgress,
      notes: deserializeNotes(data.activeProgress.notes),
    };

    console.log(
      "Deserialized notes sample (row 0, col 0):",
      Array.from(deserialized.notes[0]?.[0] ?? []),
    );

    return deserialized;
  },

  async setActiveProgress(snapshot: SavedSudokuSnapshot): Promise<boolean> {
    const hasAtLeastOneFilledCell = snapshot.board.some((row, rowIndex) =>
      row.some(
        (cell, colIndex) =>
          snapshot.puzzle[rowIndex]?.[colIndex] === 0 && cell !== 0,
      ),
    );

    if (!hasAtLeastOneFilledCell) {
      console.log("⏭️ Skipping save — no valid moves made yet");
      return false; // ← signals that nothing was written
    }

    snapshot = {
      ...snapshot,
      paused: false,
    };

    printSnapshotDiff("SET ACTIVE PROGRESS", snapshot);

    const data = await readStorage();
    await writeStorage({ ...data, activeProgress: snapshot });
    console.log("✅ Write to storage COMPLETE — seconds:", snapshot.seconds);

    return true; // ← signals that write happened
  },

  async clearActiveProgress(): Promise<void> {
    console.log("🗑️ clearActiveProgress called");
    const data = await readStorage();
    await writeStorage({ ...data, activeProgress: null });
    console.log("🗑️ clearActiveProgress DONE");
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

    console.log("⏱️ updateBestTime:", {
      key,
      current,
      new: seconds,
      wouldImprove: current === undefined || current > seconds,
    });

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

  async forceUpdateBestTime(
    difficultyLabel: string,
    seconds: number,
  ): Promise<void> {
    const key = difficultyLabel.toLowerCase();
    const data = await readStorage();
    await writeStorage({
      ...data,
      bestTimes: { ...data.bestTimes, [key]: seconds },
    });
  },
};
