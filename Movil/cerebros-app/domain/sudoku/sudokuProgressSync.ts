// domain/sudoku/sudokuProgressSync.ts

import { useCallback, useRef } from "react";

import {
  buildActiveProgressPayload,
  canPersistActiveProgress,
  normalizeProgressSnapshot,
  type ActiveProgressState,
  type SavedSudokuSnapshot,
} from "@/domain/sudoku/sudokuProgress";
import { type SudokuApi } from "@/services/api/sudokuApi";
import { type SudokuProgressStorage } from "@/services/storage/sudokuProgressStorage";

// ─── Progress comparison ─────────────────────────────────────────────────────

/**
 * Counts how many editable cells have been correctly filled.
 * A filled cell = non-zero in board where puzzle had 0.
 */
function countFilledCells(snapshot: SavedSudokuSnapshot): number {
  let count = 0;
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (
        snapshot.puzzle[row]?.[col] === 0 &&
        (snapshot.board[row]?.[col] ?? 0) !== 0
      ) {
        count++;
      }
    }
  }
  return count;
}

/**
 * Compares two snapshots and returns the one with more progress.
 * Criteria (in order):
 *   1. More filled editable cells
 *   2. Fewer seconds elapsed (same board = earlier = less wasted time)
 *
 * Returns null if both are null.
 */
export function compareSnapshots(
  a: SavedSudokuSnapshot | null,
  b: SavedSudokuSnapshot | null,
): SavedSudokuSnapshot | null {
  if (!a && !b) return null;
  if (!a) return b;
  if (!b) return a;

  const filledA = countFilledCells(a);
  const filledB = countFilledCells(b);

  if (filledA !== filledB) return filledA > filledB ? a : b;

  // Same filled cells → prefer the one with fewer seconds
  return a.seconds <= b.seconds ? a : b;
}

// ─── Session resolution ──────────────────────────────────────────────────────

/**
 * Fetches both local and remote snapshots in parallel,
 * compares them and returns the winner.
 *
 * Used by ProfileProvider on mount and on recheckSavedGame.
 */
export async function resolveSession(
  progressStorage: SudokuProgressStorage,
  sudokuApi: SudokuApi,
  accessToken: string | null,
): Promise<SavedSudokuSnapshot | null> {
  const localPromise = progressStorage
    .getActiveProgress()
    .catch((): SavedSudokuSnapshot | null => null);

  const remotePromise: Promise<SavedSudokuSnapshot | null> = accessToken
    ? sudokuApi
        .getActiveSudokuProgress(accessToken)
        .then((record) => {
          const snapshot = normalizeProgressSnapshot(record);
          return snapshot && !snapshot.completed ? snapshot : null;
        })
        .catch((): SavedSudokuSnapshot | null => null)
    : Promise.resolve(null);

  const [local, remote] = await Promise.all([localPromise, remotePromise]);

  const validLocal = local && !local.completed ? local : null;
  const validRemote = remote && !remote.completed ? remote : null;

  console.log("resolveSession result", {
    localSeconds: validLocal?.seconds ?? null,
    remoteSeconds: validRemote?.seconds ?? null,
    winner:
      compareSnapshots(validLocal, validRemote) === validLocal
        ? "local"
        : "remote",
  });

  return compareSnapshots(validLocal, validRemote);
}

// ─── useSudokuSave hook ──────────────────────────────────────────────────────

const REMOTE_FLUSH_EVERY_N_MOVES = 2;

type UseSudokuSaveOptions = {
  progressStorage: SudokuProgressStorage;
  sudokuApi: SudokuApi;
  onFirstSave?: () => void;
};

export type SudokuSaveHandle = {
  /** Call after every move that counts (place number, note, hint, clear cell) */
  onMove: (state: ActiveProgressState) => void;
  /** Force a full save (local + remote if eligible). Use on blur, background, finish */
  saveNow: (state: ActiveProgressState) => Promise<void>;
  resetFirstSave: () => void;
};

/**
 * Unified save hook.
 *
 * - Every call to onMove → saves locally always.
 * - Every REMOTE_FLUSH_EVERY_N_MOVES calls to onMove → also flushes to remote
 *   if the user is authenticated and the snapshot is eligible.
 * - saveNow → always local + remote if eligible (forced flush).
 */
export function useSudokuSave({
  progressStorage,
  sudokuApi,
  onFirstSave, // ← new
}: UseSudokuSaveOptions): SudokuSaveHandle {
  const moveCountRef = useRef(0);
  const didNotifyFirstSaveRef = useRef(false); // ← new

  //console.log("Initializing useSudokuSave", { onFirstSave: !!onFirstSave });

  const saveLocal = useCallback(
    async (state: ActiveProgressState): Promise<void> => {
      if (state.completed || !state.board.length) return;
      try {
        const payload = buildActiveProgressPayload(state);
        const wasWritten = await progressStorage.setActiveProgress(
          payload as unknown as SavedSudokuSnapshot,
        );

        // Notify once after the first successful local save
        if (wasWritten && !didNotifyFirstSaveRef.current && onFirstSave) {
          didNotifyFirstSaveRef.current = true;
          onFirstSave();
        }
      } catch {
        // Local save failure must never block the game
      }
    },
    [progressStorage, onFirstSave],
  );

  const flushRemote = useCallback(
    async (state: ActiveProgressState): Promise<void> => {
      if (!canPersistActiveProgress(state)) return;
      try {
        await sudokuApi.upsertActiveSudokuProgress(
          state.accessToken,
          buildActiveProgressPayload(state),
          { skipAuthRefresh: false },
        );
      } catch {
        // Remote flush failure must never block the game
      }
    },
    [sudokuApi],
  );

  const onMove = useCallback(
    (state: ActiveProgressState): void => {
      void saveLocal(state);

      moveCountRef.current += 1;

      if (moveCountRef.current % REMOTE_FLUSH_EVERY_N_MOVES === 0) {
        void flushRemote(state);
      }
    },
    [saveLocal, flushRemote],
  );

  const saveNow = useCallback(
    async (state: ActiveProgressState): Promise<void> => {
      await saveLocal(state);
      await flushRemote(state);
    },
    [saveLocal, flushRemote],
  );

  // Reset the first save flag when a new game starts
  const resetFirstSave = useCallback(() => {
    didNotifyFirstSaveRef.current = false;
  }, []);

  return { onMove, saveNow, resetFirstSave };
}
