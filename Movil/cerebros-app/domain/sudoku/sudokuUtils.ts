// domain/sudoku/sudokuUtils.ts

import { type SudokuNotes } from "@/domain/sudoku/types";
import { SavedSudokuSnapshot } from "./sudokuProgress";

export function cloneNotes(notes: SudokuNotes): SudokuNotes {
  return notes.map((row) => row.map((cell) => new Set<number>(cell)));
}

export function formatSudokuTime(totalSeconds: number) {
  const seconds = Math.max(0, Number(totalSeconds) || 0);
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function getCellKey(row: number, col: number) {
  return `${row}-${col}`;
}

function getSnapshotProgress(snapshot: SavedSudokuSnapshot) {
  let correct = 0;
  let editable = 0;

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (snapshot.puzzle[row]?.[col] === 0) {
        editable++;
        if (snapshot.board[row]?.[col] !== 0) {
          correct++;
        }
      }
    }
  }

  const percentage = editable > 0 ? Math.round((correct / editable) * 100) : 0;
  return { correct, editable, percentage };
}
