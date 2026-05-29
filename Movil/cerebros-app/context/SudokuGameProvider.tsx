import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
    type Dispatch,
    type PropsWithChildren,
    type SetStateAction,
} from 'react';

import { useAppPreferences } from '@/context/AppPreferencesContext';
import { clearNotesCell, createEmptyNotes, toggleNote } from '@/services';

import { defaultEditableRule, noteViolatesCurrentBoard } from '@/domain/sudoku/sudokuRules';
import { cloneNotes, getCellKey } from '@/domain/sudoku/sudokuUtils';
import {
    type SudokuBoard,
    type SudokuCellErrors,
    type SudokuEditableRuleParams,
    type SudokuEditableState,
    type SudokuErrorMode,
    type SudokuGameHydration,
    type SudokuNotes,
    type SudokuSelectedCell,
} from '@/domain/sudoku/types';

export type {
    SudokuBoard,
    SudokuCellErrors,
    SudokuEditableRuleParams,
    SudokuEditableState,
    SudokuErrorMode,
    SudokuGameHydration,
    SudokuNotes,
    SudokuSelectedCell
};

export type SudokuGameContextValue = {
  puzzle: SudokuBoard;
  solution: SudokuBoard;
  board: SudokuBoard;
  notes: SudokuNotes;
  selectedCell: SudokuSelectedCell | null;
  selectedValue: number;
  noteMode: boolean;
  highlightEnabled: boolean;
  cellErrors: SudokuCellErrors;
  status: string;
  statusOk: boolean;
  hydrateGame: (game: SudokuGameHydration) => void;
  setPuzzle: Dispatch<SetStateAction<SudokuBoard>>;
  setSolution: Dispatch<SetStateAction<SudokuBoard>>;
  setBoard: Dispatch<SetStateAction<SudokuBoard>>;
  setNotes: Dispatch<SetStateAction<SudokuNotes>>;
  setSelectedCell: Dispatch<SetStateAction<SudokuSelectedCell | null>>;
  setNoteMode: Dispatch<SetStateAction<boolean>>;
  setHighlightEnabled: Dispatch<SetStateAction<boolean>>;
  setCellErrors: Dispatch<SetStateAction<SudokuCellErrors>>;
  setStatus: (message: string, ok?: boolean) => void;
  clearSelectedCell: () => boolean;
  toggleSelectedNote: (num: number) => boolean;
  markCellError: (row: number, col: number, isError?: boolean) => void;
  clearCellError: (row: number, col: number) => void;
  isCellError: (row: number, col: number, value: number) => boolean;
  resolveEditableState: (row: number, col: number) => SudokuEditableState;
};

type SudokuGameProviderProps = PropsWithChildren<{
  errorMode?: SudokuErrorMode;
  getEditableState?: (params: SudokuEditableRuleParams) => SudokuEditableState;
}>;

const SudokuGameContext = createContext<SudokuGameContextValue | undefined>(
  undefined,
);

export function SudokuGameProvider({
  children,
  errorMode = 'solution',
  getEditableState = defaultEditableRule,
}: SudokuGameProviderProps) {
  const {
    highlightEnabled: preferredHighlightEnabled,
    setHighlightEnabled: setPreferredHighlightEnabled,
  } = useAppPreferences();

  const [puzzle, setPuzzle] = useState<SudokuBoard>([]);
  const [solution, setSolution] = useState<SudokuBoard>([]);
  const [board, setBoard] = useState<SudokuBoard>([]);
  const [notes, setNotes] = useState<SudokuNotes>(() => createEmptyNotes());
  const [selectedCell, setSelectedCell] = useState<SudokuSelectedCell | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [highlightEnabled, setHighlightEnabledState] = useState(preferredHighlightEnabled);
  const [cellErrors, setCellErrors] = useState<SudokuCellErrors>({});
  const [status, setStatus] = useState('');
  const [statusOk, setStatusOk] = useState(false);

  useEffect(() => {
    setHighlightEnabledState(preferredHighlightEnabled);
  }, [preferredHighlightEnabled]);

  const setHighlightEnabled: Dispatch<SetStateAction<boolean>> = (value) => {
    setHighlightEnabledState((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      setPreferredHighlightEnabled(next);
      return next;
    });
  };

  function setGameStatus(message: string, ok = false) {
    setStatus(message);
    setStatusOk(ok);
  }

  function hydrateGame({
    puzzle: nextPuzzle = [],
    solution: nextSolution = [],
    board: nextBoard = [],
    notes: nextNotes = createEmptyNotes(),
    selectedCell: nextSelectedCell = null,
    noteMode: nextNoteMode = false,
    highlightEnabled: nextHighlightEnabled = preferredHighlightEnabled,
    cellErrors: nextCellErrors = {},
  }: SudokuGameHydration) {
    setPuzzle(nextPuzzle);
    setSolution(nextSolution);
    setBoard(nextBoard);
    setNotes(nextNotes);
    setSelectedCell(nextSelectedCell);
    setNoteMode(nextNoteMode);
    setHighlightEnabled(nextHighlightEnabled);
    setCellErrors(nextCellErrors);
  }

  function resolveEditableState(row: number, col: number) {
    return getEditableState({
      row,
      col,
      puzzle,
      solution,
      board,
      notes,
      selectedCell,
      noteMode,
      cellErrors,
    });
  }

  function clearCellError(row: number, col: number) {
    const cellKey = getCellKey(row, col);

    setCellErrors((current) => {
      if (!current[cellKey]) return current;
      const next = { ...current };
      delete next[cellKey];
      return next;
    });
  }

  function markCellError(row: number, col: number, isError = true) {
    const cellKey = getCellKey(row, col);

    setCellErrors((current) => {
      if (!isError) {
        if (!current[cellKey]) return current;
        const next = { ...current };
        delete next[cellKey];
        return next;
      }

      return { ...current, [cellKey]: true };
    });
  }

  function clearSelectedCell() {
    if (!selectedCell) return false;

    const { row, col } = selectedCell;
    const editableState = resolveEditableState(row, col);

    if (!editableState.editable) {
      setGameStatus(editableState.message || 'No puedes modificar esta celda.');
      return false;
    }

    setBoard((current) => {
      const next = current.map((line) => [...line]);
      if (next[row]) next[row][col] = 0;
      return next;
    });

    setNotes((current) => {
      const next = cloneNotes(current);
      clearNotesCell(next, row, col);
      return next;
    });

    clearCellError(row, col);
    setGameStatus('Celda borrada');
    return true;
  }

  function toggleSelectedNote(num: number) {
    if (!selectedCell || board.length === 0) return false;

    const { row, col } = selectedCell;
    const editableState = resolveEditableState(row, col);

       if (!editableState.editable) {
      setGameStatus(editableState.message || 'No puedes agregar notas en esta celda.');
      return false;
    }

    const invalidReason = noteViolatesCurrentBoard(board, row, col, num);

    if (invalidReason) {
      setGameStatus(`No puedes agregar la nota ${num}: ${invalidReason}.`);
      return false;
    }

    setNotes((current) => {
      const next = cloneNotes(current);
      const result = toggleNote(next, board, row, col, num);

      if (!result.ok) {
        setGameStatus(result.message || 'No se pudo actualizar la nota.');
        return current;
      }

      setGameStatus(
        result.action === 'added'
          ? `Nota ${num} agregada.`
          : `Nota ${num} eliminada.`,
      );
      return next;
    });

    return true;
  }

  function isCellError(row: number, col: number, value: number) {
    if (value === 0) return false;

    if (errorMode === 'tracked') {
      return Boolean(cellErrors[getCellKey(row, col)]);
    }

    if (errorMode === 'solution') {
      const isPrefilled = puzzle[row]?.[col] !== 0;
      return !isPrefilled && solution[row]?.[col] !== value;
    }

    return false;
  }

  function getSelectedValue() {
    if (!selectedCell) return 0;
    return board[selectedCell.row]?.[selectedCell.col] || 0;
  }

  const value = useMemo<SudokuGameContextValue>(
    () => ({
      puzzle,
      solution,
      board,
      notes,
      selectedCell,
      selectedValue: getSelectedValue(),
      noteMode,
      highlightEnabled,
      cellErrors,
      status,
      statusOk,
      hydrateGame,
      setPuzzle,
      setSolution,
      setBoard,
      setNotes,
      setSelectedCell,
      setNoteMode,
      setHighlightEnabled,
      setCellErrors,
      setStatus: setGameStatus,
      clearSelectedCell,
      toggleSelectedNote,
      markCellError,
      clearCellError,
      isCellError,
      resolveEditableState,
    }),
    [
      board,
      cellErrors,
      highlightEnabled,
      noteMode,
      notes,
      puzzle,
      selectedCell,
      solution,
      status,
      statusOk,
    ],
  );

  return (
    <SudokuGameContext.Provider value={value}>
      {children}
    </SudokuGameContext.Provider>
  );
}

export function useSudokuGame() {
  const context = useContext(SudokuGameContext);

  if (!context) {
    throw new Error('useSudokuGame must be used within SudokuGameProvider');
  }

  return context;
}
