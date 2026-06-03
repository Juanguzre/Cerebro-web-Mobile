// services/debug/snapshotDebug.ts

import { type SavedSudokuSnapshot } from "@/domain/sudoku/sudokuProgress";

export function printSnapshotDiff(
  label: string,
  snapshot: SavedSudokuSnapshot | null,
) {
  if (!snapshot) {
    console.log(`\n========== SNAPSHOT: ${label} ==========`);
    console.log("  (null)");
    console.log(`=========================================\n`);
    return;
  }

  const changedCells: { row: number; col: number; value: number }[] = [];
  const noteCells: { row: number; col: number; notes: number[] }[] = [];

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      // Changed cells — board differs from puzzle
      const puzzleVal = snapshot.puzzle[row]?.[col] ?? 0;
      const boardVal = snapshot.board[row]?.[col] ?? 0;
      if (puzzleVal === 0 && boardVal !== 0) {
        changedCells.push({ row, col, value: boardVal });
      }

      // Notes — any cell with notes
      const cellNotes = snapshot.notes[row]?.[col];
      const notesArray =
        cellNotes instanceof Set
          ? Array.from(cellNotes)
          : Array.isArray(cellNotes)
            ? (cellNotes as number[])
            : [];

      if (notesArray.length > 0) {
        noteCells.push({ row, col, notes: notesArray.sort((a, b) => a - b) });
      }
    }
  }

  console.log(`\n========== SNAPSHOT: ${label} ==========`);
  console.log(
    `Difficulty : ${snapshot.difficultyKey} (${snapshot.difficultyLabel})`,
  );
  console.log(`Time       : ${snapshot.seconds}s`);
  console.log(`Errors     : ${snapshot.errorCount}`);
  console.log(`Hints used : ${snapshot.hintsUsed}`);
  console.log(`Completed  : ${snapshot.completed}`);
  console.log(`Seed       : ${snapshot.seed}`);
  //console.log("statusMessage:", snapshot.statusMessage);
  console.log("Paused:", snapshot.paused ? "Yes" : "No");
  console.log("─── Changed cells ───────────────────────");
  if (changedCells.length === 0) {
    console.log("  (none)");
  } else {
    for (const cell of changedCells) {
      console.log(`  [${cell.row},${cell.col}] = ${cell.value}`);
    }
  }
  console.log("─── Notes ───────────────────────────────");
  if (noteCells.length === 0) {
    console.log("  (none)");
  } else {
    for (const cell of noteCells) {
      console.log(`  [${cell.row},${cell.col}] = {${cell.notes.join(",")}}`);
    }
  }
  console.log(`=========================================\n`);
}
