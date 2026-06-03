import { type SudokuBoard, type SudokuEditableRuleParams, type SudokuEditableState, type SudokuNotes } from '@/domain/sudoku/types';

export function defaultEditableRule({
  row,
  col,
  puzzle,
}: SudokuEditableRuleParams): SudokuEditableState {
  if (puzzle[row]?.[col] !== 0) {
    return { editable: false, message: 'No puedes modificar una celda fija.' };
  }

  return { editable: true, message: '' };
}

export function noteViolatesCurrentBoard(
  board: SudokuBoard,
  row: number,
  col: number,
  num: number,
) {
  for (let currentCol = 0; currentCol < 9; currentCol += 1) {
    if (currentCol !== col && board[row]?.[currentCol] === num) {
      return 'ya existe en la fila';
    }
  }

  for (let currentRow = 0; currentRow < 9; currentRow += 1) {
    if (currentRow !== row && board[currentRow]?.[col] === num) {
      return 'ya existe en la columna';
    }
  }

  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;

  for (let currentRow = startRow; currentRow < startRow + 3; currentRow += 1) {
    for (let currentCol = startCol; currentCol < startCol + 3; currentCol += 1) {
      if (currentRow === row && currentCol === col) continue;
      if (board[currentRow]?.[currentCol] === num) {
        return 'ya existe en el bloque 3x3';
      }
    }
  }

  return null;
}

export function removeCandidateFromPeerNotes(
  notes: SudokuNotes,
  row: number,
  col: number,
  num: number,
) {
  for (let currentCol = 0; currentCol < 9; currentCol += 1) {
    if (currentCol !== col) notes[row]?.[currentCol]?.delete(num);
  }

  for (let currentRow = 0; currentRow < 9; currentRow += 1) {
    if (currentRow !== row) notes[currentRow]?.[col]?.delete(num);
  }

  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;

  for (let currentRow = startRow; currentRow < startRow + 3; currentRow += 1) {
    for (let currentCol = startCol; currentCol < startCol + 3; currentCol += 1) {
      if (currentRow === row && currentCol === col) continue;
      notes[currentRow]?.[currentCol]?.delete(num);
    }
  }
}

export function revalidateAllNotes(
  puzzle: SudokuBoard,
  board: SudokuBoard,
  notes: SudokuNotes,
) {
  for (let row = 0; row < 9; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      if (puzzle[row]?.[col] !== 0) continue;
      for (const note of Array.from(notes[row]?.[col] ?? [])) {
        if (noteViolatesCurrentBoard(board, row, col, note)) {
          notes[row]?.[col]?.delete(note);
        }
      }
    }
  }
}
