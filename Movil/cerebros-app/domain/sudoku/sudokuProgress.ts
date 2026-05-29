// domain/sudoku/sudokuProgress.ts

import {
    createEmptyNotes,
    difficultyLevels,
    getDifficultyByKey,
    getHintLimit,
} from '@/services/apiServices';

import {
    type SudokuBoard,
    type SudokuGameHydration,
    type SudokuNotes,
    type SudokuSelectedCell
} from '@/domain/sudoku/types';

type SerializedSudokuNotes = number[][][];

export type SavedSudokuSnapshot = {
  difficultyKey: string;
  difficultyLabel: string;
  board: SudokuBoard;
  puzzle: SudokuBoard;
  solution: SudokuBoard;
  notes: SudokuNotes;
  selectedCell: SudokuSelectedCell | null;
  noteMode: boolean;
  highlightEnabled: boolean;
  paused: boolean;
  completed: boolean;
  seconds: number;
  errorCount: number;
  hintsUsed: number;
  hintLimit: number;
  hintsRemaining: number;
  seed: number;
  seedId: string;
  statusMessage: string;
};

export type ActiveProgressState = {
  isAuthenticated: boolean;
  accessToken: string;
  difficultyKey: string;
  difficultyLabel: string;
  board: SudokuBoard;
  puzzle: SudokuBoard;
  solution: SudokuBoard;
  notes: SudokuNotes;
  selectedCell: SudokuSelectedCell | null;
  noteMode: boolean;
  highlightEnabled: boolean;
  paused: boolean;
  completed: boolean;
  seconds: number;
  errorCount: number;
  hintsUsed: number;
  seed: number;
  seedId: string;
  status: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function isValidSudokuMatrix(value: unknown): value is SudokuBoard {
  if (!Array.isArray(value) || value.length !== 9) return false;

  return value.every(
    (row) =>
      Array.isArray(row) &&
      row.length === 9 &&
      row.every(
        (cell) => Number.isInteger(cell) && cell >= 0 && cell <= 9,
      ),
  );
}

function normalizeSelectedCell(cell: unknown): SudokuSelectedCell | null {
  const record = asRecord(cell);
  if (!record) return null;

  const row = Number(record.row);
  const col = Number(record.col);

  if (!Number.isInteger(row) || !Number.isInteger(col)) return null;
  if (row < 0 || row > 8 || col < 0 || col > 8) return null;

  return { row, col };
}

export function serializeNotes(notes: SudokuNotes): SerializedSudokuNotes {
  if (!Array.isArray(notes) || notes.length !== 9) return [];

  return notes.map((row) =>
    Array.isArray(row)
      ? row.map((cell) =>
          Array.from(cell || [])
            .map((value) => Number(value))
            .filter(
              (value) =>
                Number.isInteger(value) && value >= 1 && value <= 9,
            )
            .sort((a, b) => a - b),
        )
      : [],
  );
}

export function deserializeNotes(rawNotes: unknown): SudokuNotes {
  const fallback = createEmptyNotes();
  if (!Array.isArray(rawNotes) || rawNotes.length !== 9) return fallback;

  return rawNotes.map((row, rowIndex) =>
    Array.isArray(row) && row.length === 9
      ? row.map((cell, colIndex) => {
          if (!Array.isArray(
          cell)) return fallback[rowIndex]?.[colIndex] ?? new Set<number>();
          const valid = cell
            .map((value) => Number(value))
            .filter(
              (value) => Number.isInteger(value) && value >= 1 && value <= 9,
            );
          return new Set(valid);
        })
      : fallback[rowIndex] ?? Array.from({ length: 9 }, () => new Set<number>()),
  );
}

export function normalizeProgressSnapshot(
  record: unknown,
): SavedSudokuSnapshot | null {
  const payload = asRecord(record);
  const rawSnapshot = payload?.snapshot;
  const snapshot = (() => {
    if (!rawSnapshot) return null;
    if (typeof rawSnapshot === 'object') return asRecord(rawSnapshot);
    if (typeof rawSnapshot !== 'string') return null;

    try {
      return asRecord(JSON.parse(rawSnapshot));
    } catch {
      return null;
    }
  })();

  if (!snapshot) return null;
  if (!isValidSudokuMatrix(snapshot.board)) return null;
  if (!isValidSudokuMatrix(snapshot.puzzle)) return null;
  if (!isValidSudokuMatrix(snapshot.solution)) return null;

  const difficultyKey =
    String(snapshot.difficultyKey || '').trim() || difficultyLevels[2].key;
  const resolvedDifficulty = getDifficultyByKey(difficultyKey);

  return {
    difficultyKey,
    difficultyLabel:
      String(
        snapshot.difficultyLabel || resolvedDifficulty.label,
      ).trim() || resolvedDifficulty.label,
    board: (snapshot.board as SudokuBoard).map((row) => [...row]),
    puzzle: (snapshot.puzzle as SudokuBoard).map((row) => [...row]),
    solution: (snapshot.solution as SudokuBoard).map((row) => [...row]),
    notes: deserializeNotes(snapshot.notes),
    selectedCell: normalizeSelectedCell(snapshot.selectedCell),
    noteMode: Boolean(snapshot.noteMode),
    highlightEnabled: snapshot.highlightEnabled !== false,
    paused: Boolean(snapshot.paused),
    completed: Boolean(snapshot.completed),
    seconds: Math.max(0, Number(snapshot.seconds || 0)),
    errorCount: Math.max(0, Number(snapshot.errorCount || 0)),
    hintsUsed: Math.max(0, Number(snapshot.hintsUsed || 0)),
    hintLimit: Math.max(0, Number(snapshot.hintLimit || 0)),
    hintsRemaining: Math.max(0, Number(snapshot.hintsRemaining || 0)),
    seed: Number(snapshot.seed || 0) || 0,
    seedId: String(snapshot.seedId || '').trim(),
    statusMessage: String(snapshot.statusMessage || '').trim(),
  };
}

export function buildActiveProgressPayload(
  snapshot: ActiveProgressState,
) {
  const resolvedDifficulty = getDifficultyByKey(
    snapshot.difficultyKey || difficultyLevels[2].key,
  );
  const resolvedHintLimit = getHintLimit(resolvedDifficulty);

  return {
    difficultyKey: snapshot.difficultyKey || difficultyLevels[2].key,
    difficultyLabel: snapshot.difficultyLabel || resolvedDifficulty.label,
    board: Array.isArray(snapshot.board)
      ? snapshot.board.map((row) => [...row])
      : [],
    puzzle: Array.isArray(snapshot.puzzle)
      ? snapshot.puzzle.map((row) => [...row])
      : [],
    solution: Array.isArray(snapshot.solution)
      ? snapshot.solution.map((row) => [...row])
      : [],
    notes: serializeNotes(snapshot.notes),
    selectedCell: snapshot.selectedCell
      ? { row: snapshot.selectedCell.row, col: snapshot.selectedCell.col }
      : null,
    noteMode: Boolean(snapshot.noteMode
    ),
    highlightEnabled: Boolean(snapshot.highlightEnabled),
    paused: Boolean(snapshot.paused),
    completed: Boolean(snapshot.completed),
    seconds: Number(snapshot.seconds || 0),
    errorCount: Number(snapshot.errorCount || 0),
    hintsUsed: Number(snapshot.hintsUsed || 0),
    hintLimit: Number(resolvedHintLimit || 0),
    hintsRemaining: Math.max(
      0,
      Number(resolvedHintLimit || 0) - Number(snapshot.hintsUsed || 0),
    ),
    seed: Number(snapshot.seed || 0) || 0,
    seedId: String(snapshot.seedId || '').trim(),
    statusMessage: String(snapshot.status || ''),
  };
}

export function canPersistActiveProgress(
  snapshot: ActiveProgressState,
): boolean {
  return Boolean(
    snapshot.isAuthenticated &&
      snapshot.accessToken &&
      Array.isArray(snapshot.board) &&
      Array.isArray(snapshot.puzzle) &&
      Array.isArray(snapshot.solution) &&
      snapshot.board.length === 9 &&
      snapshot.puzzle.length === 9 &&
      snapshot.solution.length === 9 &&
      !snapshot.completed,
  );
}

export function snapshotToHydration(
  snapshot: SavedSudokuSnapshot,
): SudokuGameHydration {
  return {
    puzzle: snapshot.puzzle,
    solution: snapshot.solution,
    board: snapshot.board,
    notes: snapshot.notes,
    selectedCell: snapshot.selectedCell,
    noteMode: snapshot.noteMode,
    highlightEnabled: snapshot.highlightEnabled,
    cellErrors: {} as Record<string, boolean>,
  };
}
