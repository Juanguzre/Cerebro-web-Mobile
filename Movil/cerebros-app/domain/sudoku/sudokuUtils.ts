import { type SudokuNotes } from '@/domain/sudoku/types';

export function cloneNotes(notes: SudokuNotes): SudokuNotes {
  return notes.map((row) => row.map((cell) => new Set<number>(cell)));
}

export function formatSudokuTime(totalSeconds: number) {
  const seconds = Math.max(0, Number(totalSeconds) || 0);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function getCellKey(row: number, col: number) {
  return `${row}-${col}`;
}
