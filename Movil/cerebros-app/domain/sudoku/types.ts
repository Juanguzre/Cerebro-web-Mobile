export type SudokuBoard = number[][];
export type SudokuNotes = Set<number>[][];

export type SudokuSelectedCell = {
  row: number;
  col: number;
};

export type SudokuCellErrors = Record<string, boolean>;

export type SudokuEditableState = {
  editable: boolean;
  message?: string;
};

export type SudokuErrorMode = 'solution' | 'tracked' | 'none';

export type SudokuEditableRuleParams = {
  row: number;
  col: number;
  puzzle: SudokuBoard;
  solution: SudokuBoard;
  board: SudokuBoard;
  notes: SudokuNotes;
  selectedCell: SudokuSelectedCell | null;
  noteMode: boolean;
  cellErrors: SudokuCellErrors;
};

export type SudokuGameHydration = {
  puzzle?: SudokuBoard;
  solution?: SudokuBoard;
  board?: SudokuBoard;
  notes?: SudokuNotes;
  selectedCell?: SudokuSelectedCell | null;
  noteMode?: boolean;
  highlightEnabled?: boolean;
  cellErrors?: SudokuCellErrors;
};
