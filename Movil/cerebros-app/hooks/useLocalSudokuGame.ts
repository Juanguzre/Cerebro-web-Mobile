// hooks/useLocalSudokuGame.ts

import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { type ProfileBadgeKey } from '@/components/profile/profileCustomization';
import { useAppPreferences } from '@/context';
import { useAuth } from '@/context/AuthProvider';
import { useProfile } from '@/context/ProfileProvider';
import { useSudokuGame } from '@/context/SudokuGameProvider';
import { buildGame, buildTrackedGame } from '@/domain/sudoku/sudokuGame';
import {
  buildActiveProgressPayload,
  canPersistActiveProgress,
  snapshotToHydration,
  type ActiveProgressState,
  type SavedSudokuSnapshot
} from '@/domain/sudoku/sudokuProgress';
import {
  type AchievementPopupItem,
  type CompletionRewardsResult,
} from '@/domain/sudoku/sudokuRepository';
import { removeCandidateFromPeerNotes, revalidateAllNotes } from '@/domain/sudoku/sudokuRules';
import { cloneNotes } from '@/domain/sudoku/sudokuUtils';
import {
  calculateProgress,
  calculateScore,
  clearNotesCell,
  cloneBoard,
  countCorrectByNumber,
  difficultyLevels,
  getDifficultyByKey,
  getHintLimit,
  getRandomHint,
  isBoardSolved,
  type ApiError,
  type SessionUser,
  type SudokuDifficultyLevel,
} from '@/services';
import { sudokuRepository } from '@/services/instances';
import { sudokuProgressStorage } from '@/services/storage/sudokuProgressStorage';

const ACTIVE_PROGRESS_SAVE_INTERVAL_MS = 30000;
const UNDO_HISTORY_LIMIT = 200;

type CompletionRewardsState = {
  state: 'idle' | 'pending' | 'ready' | 'failed' | 'unavailable';
  xpGain: number;
  eloChange: number;
  result: CompletionRewardsResult['result'];
};

type UndoSnapshot = {
  board: number[][];
  notes: Set<number>[][];
  selectedCell: { row: number; col: number } | null;
};

const INITIAL_COMPLETION_REWARDS: CompletionRewardsState = {
  state: 'idle',
  xpGain: 0,
  eloChange: 0,
  result: '',
};

export function useLocalSudokuGame(initialDifficultyKey?: string) {
  const isScreenFocused = useIsFocused();
  const { highlightEnabled: preferredHighlightEnabled } = useAppPreferences();
  const { isAuthenticated, accessToken, isVerified, user, isLoading } = useAuth();
  const {
    puzzle,
    solution,
    board,
    notes,
    selectedCell,
    noteMode,
    highlightEnabled,
    status,
    statusOk,
    hydrateGame,
    setBoard,
    setNotes,
    setSelectedCell,
    setNoteMode,
    setHighlightEnabled,
    setStatus,
    clearSelectedCell,
    toggleSelectedNote,
    clearCellError,
    markCellError,
  } = useSudokuGame();

  const [difficultyKey, setDifficultyKey] = useState(
    initialDifficultyKey ?? difficultyLevels[2].key,
  );
  const [paused, setPaused] = useState(false);
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  const [completed, setCompleted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [score, setScore] = useState(0);
  const [seed, setSeed] = useState(0);
  const [seedId, setSeedId] = useState('');
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [pendingResumeSnapshot, setPendingResumeSnapshot] = useState<SavedSudokuSnapshot | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [completionRewards, setCompletionRewards] = useState(INITIAL_COMPLETION_REWARDS);
  const [showAchievementPopup, setShowAchievementPopup] = useState(false);
  const [achievementPopupItems, setAchievementPopupItems] = useState<AchievementPopupItem[]>([]);
  const [streakMessage, setStreakMessage] = useState('');
  const [unlockedBadges, setUnlockedBadges] = useState<Set<ProfileBadgeKey>>(new Set());
  const { recheckSavedGame, refresh } = useProfile();

  
  const hintsUsedRef = useRef(0);
  const latestMetricsRef = useRef({ seconds: 0, errorCount: 0, hintsUsed: 0 });
  const gameLoadRequestRef = useRef(0);
  const didBootstrapGameRef = useRef(false);
  const prefetchedSeedByDifficultyRef = useRef(new Map<string, unknown>());
  const seedPrefetchInFlightRef = useRef(new Map<string, Promise<void>>());
  const undoHistoryRef = useRef<UndoSnapshot[]>([]);
  const activeProgressStateRef = useRef<ActiveProgressState>({
    isAuthenticated: false,
    accessToken: '',
    difficultyKey: difficultyLevels[2].key,
    difficultyLabel: getDifficultyByKey(difficultyLevels[2].key).label,
    board: [],
    puzzle: [],
    solution: [],
    notes: [],
    selectedCell: null,
    noteMode: false,
    highlightEnabled: preferredHighlightEnabled,
    paused: false,
    completed: false,
    seconds: 0,
    errorCount: 0,
    hintsUsed: 0,
    seed: 0,
    seedId: '',
    status: '',
  });

  const difficulty: SudokuDifficultyLevel = getDifficultyByKey(difficultyKey);
  const isGameViewActive = isScreenFocused && appState === 'active';

  function clearUndoHistory() {
    undoHistoryRef.current = [];
    setCanUndo(false);
  }

  function resetCompletionRewards() {
    setCompletionRewards({ ...INITIAL_COMPLETION_REWARDS });
  }

  function syncHintsUsed(nextHintsUsed: number) {
    const normalized = Math.max(0, Number(nextHintsUsed) || 0);
    hintsUsedRef.current = normalized;
    latestMetricsRef.current = { ...latestMetricsRef.current, hintsUsed: normalized };
    setHintsUsed(normalized);
    return normalized;
  }

  function captureUndoSnapshot(): UndoSnapshot | null {
    if (!board.length || !notes.length) return null;
    return {
      board: cloneBoard(board),
      notes: cloneNotes(notes),
      selectedCell: selectedCell ? { row: selectedCell.row, col: selectedCell.col } : null,
    };
  }

  function pushUndoSnapshot(snapshot: UndoSnapshot | null) {
    if (!snapshot) return;
    const next = [...undoHistoryRef.current, snapshot];
    if (next.length > UNDO_HISTORY_LIMIT) {
      next.splice(0, next.length - UNDO_HISTORY_LIMIT);
    }
    undoHistoryRef.current = next;
    setCanUndo(next.length > 0);
  }

  function undoLastMove() {
    if (paused || completed) return;
    const previous = undoHistoryRef.current[undoHistoryRef.current.length - 1];
    if (!previous) {
      setCanUndo(false);
      setStatus('No hay movimientos para deshacer.');
      return;
    }

    const nextHistory = undoHistoryRef.current.slice(0, -1);
    undoHistoryRef.current = nextHistory;
    setCanUndo(nextHistory.length > 0);

    setBoard(cloneBoard(previous.board));
    setNotes(cloneNotes(previous.notes));
    setSelectedCell(previous.selectedCell ? { ...previous.selectedCell } : null);
    setStatus('Movimiento deshecho.', true);
  }

  function pauseActiveGame() {
    const snapshot = activeProgressStateRef.current;
    if (snapshot.completed || snapshot.board.length === 0) return false;
    activeProgressStateRef.current = { ...snapshot, paused: true };
    setPaused(true);
    return true;
  }

  function hydrateFromSavedSnapshot(snapshot: SavedSudokuSnapshot) {
    hydrateGame(snapshotToHydration(snapshot));
    setDifficultyKey(snapshot.difficultyKey);
    setPaused(Boolean(snapshot.paused));
    setCompleted(false);
    setSeconds(Number(snapshot.seconds || 0));
    setErrorCount(Number(snapshot.errorCount || 0));
    syncHintsUsed(Number(snapshot.hintsUsed || 0));
    setScore(0);
    setSeed(Number(snapshot.seed || 0) || 0);
    setSeedId(String(snapshot.seedId || ''));
    latestMetricsRef.current = {
      seconds: Number(snapshot.seconds || 0),
      errorCount: Number(snapshot.errorCount || 0),
      hintsUsed: Number(snapshot.hintsUsed || 0),
    };
    clearUndoHistory();
    resetCompletionRewards();
    setStreakMessage('');
    setStatus(snapshot.statusMessage || 'Partida anterior reanudada.', true);
  }

  function resumeSavedGame() {
    if (!pendingResumeSnapshot) return;
    hydrateFromSavedSnapshot(pendingResumeSnapshot);
    setPendingResumeSnapshot(null);
    setShowResumePrompt(false);
    setStatus('Partida anterior reanudada.', true);
  }

  async function discardSavedGame() {
    setPendingResumeSnapshot(null);
    setShowResumePrompt(false);
    await sudokuRepository.closeActiveProgress(
      activeProgressStateRef.current,
      'descartada',
      { silent: true },
    );
    await startNewGame(difficultyLevels[2].key, { closePreviousActive: false });
  }

  async function startNewGame(
    nextDifficultyKey = difficultyKey,
    options: { closePreviousActive?: boolean } = {},
  ) {
    if (
      options.closePreviousActive === true &&
      canPersistActiveProgress(activeProgressStateRef.current)
    ) {
      void sudokuRepository.closeActiveProgress(
        activeProgressStateRef.current,
        'descartada',
        { silent: true },
      );
    }

    const requestId = gameLoadRequestRef.current + 1;
    gameLoadRequestRef.current = requestId;
    const nextDifficulty = getDifficultyByKey(nextDifficultyKey);

    setDifficultyKey(nextDifficultyKey);
    setStatus('Cargando tablero...');

    const cachedSeed = prefetchedSeedByDifficultyRef.current.get(nextDifficultyKey) || null;
    if (cachedSeed) {
      prefetchedSeedByDifficultyRef.current.delete(nextDifficultyKey);
    }

    const nextGame = cachedSeed
      ? buildTrackedGame(nextDifficultyKey, cachedSeed as never)
      : buildGame(nextDifficultyKey);

    if (requestId !== gameLoadRequestRef.current) return;

    
    hydrateGame({
      puzzle: nextGame.puzzle,
      solution: nextGame.solution,
      board: nextGame.board,
      notes: nextGame.notes,
      selectedCell: null,
      noteMode: false,
      highlightEnabled: preferredHighlightEnabled,
      cellErrors: {},
    });

    setPaused(false);
    setCompleted(false);
    setSeconds(0);
    setErrorCount(0);
    syncHintsUsed(0);
    setScore(0);
    setSeed(nextGame.seed);
    setSeedId(nextGame.seedId || '');
    setPendingResumeSnapshot(null);
    setShowResumePrompt(false);
    setAchievementPopupItems([]);
    setShowAchievementPopup(false);
    setStreakMessage('');
    latestMetricsRef.current = { seconds: 0, errorCount: 0, hintsUsed: 0 };
    clearUndoHistory();
    resetCompletionRewards();
    setStatus('Selecciona una celda para comenzar. Las pistas son ilimitadas.');

    if (accessToken) {
      void sudokuRepository.prefetchOfficialSeed(
        accessToken,
        nextDifficulty,
        prefetchedSeedByDifficultyRef.current as Map<string, never>,
        seedPrefetchInFlightRef.current,
      );
    }
  }

  async function finishGame(nextBoard = board) {
  const metrics = latestMetricsRef.current;
  const nextScore = calculateScore({
    puzzle,
    board: nextBoard,
    solution,
    seconds: metrics.seconds,
    errorCount: metrics.errorCount,
    hintsUsed: metrics.hintsUsed,
    difficulty,
  });

  setCompleted(true);
  setScore(nextScore);
  setStatus(
    `Sudoku completado. Puntaje final: ${nextScore} (tiempo: ${metrics.seconds}s, errores: ${metrics.errorCount}, pistas: ${metrics.hintsUsed}).`,
    true,
  );
  setCompletionRewards({ state: 'pending', xpGain: 0, eloChange: 0, result: '' });

  void sudokuRepository.closeActiveProgress(
    activeProgressStateRef.current,
    'completada',
    { silent: true },
  );

  // Actualizar mejor tiempo local siempre
  void sudokuRepository.updateBestTime(difficulty.label, metrics.seconds);

  // Invalidar hasSavedGame en el ProfileProvider
  void recheckSavedGame();
  void refresh(); 
  
  if (!isAuthenticated || !accessToken) {
    setCompletionRewards({ state: 'unavailable', xpGain: 0, eloChange: 0, result: '' });
    return;
  }

  try {
    const rewards = await sudokuRepository.handleSudokuCompletion(accessToken, {
      score: nextScore,
      seconds: metrics.seconds,
      errorCount: metrics.errorCount,
      hintsUsed: metrics.hintsUsed,
      difficulty,
      seed,
      seedId,
      currentUnlockedBadges: unlockedBadges,
    });

    setCompletionRewards({
      state: rewards.persistenceOk ? 'ready' : 'failed',
      xpGain: rewards.xpGain,
      eloChange: rewards.eloChange,
      result: rewards.result,
    });

    if (rewards.persistenceOk && (rewards.xpGain > 0 || rewards.eloChange !== 0)) {
      const formattedElo = rewards.eloChange > 0
        ? `+${rewards.eloChange}`
        : String(rewards.eloChange);
      setStatus(`XP ganada: ${rewards.xpGain}. ELO: ${formattedElo} (${rewards.result}).`, true);
    }
  } catch (error) {
    const apiError = error as ApiError;

 if (apiError?.status === 401) {
      setStatus('No se pudo guardar la partida porque tu sesion expiro. Inicia sesion de nuevo.');
    } else if (isVerified === false) {
      setStatus(
        `No se pudo sincronizar puntaje, XP o ELO porque la cuenta ${String((user as SessionUser | null)?.email || 'actual')} no esta verificada.`,
      );
    } else {
      setStatus('No se pudo sincronizar la partida en este momento. Intenta de nuevo en unos segundos.');
    }

    setCompletionRewards({ state: 'failed', xpGain: 0, eloChange: 0, result: '' });
  }
}



  function handleClearCell() {
    if (!selectedCell || paused || completed) return false;
    const snapshot = captureUndoSnapshot();
    const didClear = clearSelectedCell();
    if (didClear) pushUndoSnapshot(snapshot);
    return didClear;
  }

  function applyValue(num: number, asNote = false) {
    if (!selectedCell || paused || completed) return;

    if (asNote) {
      const snapshot = captureUndoSnapshot();
      const updated = toggleSelectedNote(num);
      if (updated) pushUndoSnapshot(snapshot);
      return;
    }

    const { row, col } = selectedCell;
    if (puzzle[row]?.[col] !== 0) {
      setStatus('No puedes modificar una celda fija.');
      return;
    }

    const snapshot = captureUndoSnapshot();
    pushUndoSnapshot(snapshot);

    setBoard((currentBoard) => {
      const previousValue = currentBoard[row]?.[col] ?? 0;
      const nextBoard = currentBoard.map((line) => [...line]);
      if (!nextBoard[row]) return currentBoard;

      nextBoard[row][col] = num;

      setNotes((currentNotes) => {
        const nextNotes = cloneNotes(currentNotes);
        clearNotesCell(nextNotes, row, col);

        if (num === solution[row]?.[col]) {
          removeCandidateFromPeerNotes(nextNotes, row, col, num);
          revalidateAllNotes(puzzle, nextBoard, nextNotes);
        }

        return nextNotes;
      });

      if (num !== solution[row]?.[col]) {
        markCellError(row, col, true);
        const currentErrors = latestMetricsRef.current.errorCount;
        const nextErrors = previousValue !== num ? currentErrors + 1 : currentErrors;
        latestMetricsRef.current = { ...latestMetricsRef.current, errorCount: nextErrors };
        setErrorCount(nextErrors);
        setStatus(`Numero incorrecto. Errores: ${nextErrors}.`);
        return nextBoard;
      }

      clearCellError(row, col);
      setStatus('Movimiento aplicado', true);
      return nextBoard;
    });
  }

  function applyHint() {
    if (paused || completed) return;

    const currentHintsUsed = hintsUsedRef.current;
    const result = getRandomHint(board, solution, seed + seconds + currentHintsUsed + 1);

    if (!result.ok) {
      setStatus(result.message);
      return;
    }

    clearUndoHistory();

    setBoard((currentBoard) => {
      const nextBoard = currentBoard.map((line) => [...line]);
      if (!nextBoard[result.row]) return currentBoard;
      nextBoard[result.row][result.col] = result.value;
      return nextBoard;
    });

    setNotes((currentNotes) => {
      const nextNotes = cloneNotes(currentNotes);
      clearNotesCell(nextNotes, result.row, result.col);
      removeCandidateFromPeerNotes(nextNotes, result.row, result.col, result.value);
      const hintedBoard = board.map((line) => [...line]);
      hintedBoard[result.row][result.col] = result.value;
      revalidateAllNotes(puzzle, hintedBoard, nextNotes);
      return nextNotes;
    
    });

    clearCellError(result.row, result.col);
    const nextHintsUsed = syncHintsUsed(currentHintsUsed + 1);
    setStatus(`Pista aplicada. Pistas usadas: ${nextHintsUsed}.`, true);
  }

  // ─── Effects ────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (isLoading) return;
    if (didBootstrapGameRef.current) return;
    didBootstrapGameRef.current = true;

    let cancelled = false;

async function bootstrapGame() {
  if (initialDifficultyKey) {
    await startNewGame(initialDifficultyKey, { closePreviousActive: true });
    return;
  }

  try {
    const snapshot = await sudokuRepository.getActiveProgress(
      isAuthenticated && accessToken ? accessToken : null,
    );

    if (!cancelled && snapshot && !snapshot.completed) {
      setPendingResumeSnapshot(snapshot);
      setShowResumePrompt(true);
      setStatus('Encontramos una partida anterior pendiente. Deseas continuarla?');
      return;
    }
  } catch (error) {
    console.warn('No se pudo consultar la partida activa de Sudoku:', error);
  }

  if (!cancelled) {
    await startNewGame(difficultyLevels[2].key, { closePreviousActive: false });
  }
}

    void bootstrapGame();
    return () => { cancelled = true; };
  }, [isLoading, isAuthenticated, accessToken]);

  useEffect(() => {
    hintsUsedRef.current = hintsUsed;
    latestMetricsRef.current = { seconds, errorCount, hintsUsed };
  }, [seconds, errorCount, hintsUsed]);

  useEffect(() => {
    activeProgressStateRef.current = {
      isAuthenticated: Boolean(isAuthenticated),
      accessToken: accessToken || '',
      difficultyKey,
      difficultyLabel: difficulty.label,
      board,
      puzzle,
      solution,
      notes,
      selectedCell,
      noteMode,
      highlightEnabled,
      paused,
      completed,
      seconds,
      errorCount,
      hintsUsed,
      seed,
      seedId,
      status,
    };
  }, [
    isAuthenticated, accessToken, difficultyKey, difficulty.label,
    board, puzzle, solution, notes, selectedCell, noteMode,
    highlightEnabled, paused, completed, seconds, errorCount,
    hintsUsed, seed, seedId, status,
  ]);

  useEffect(() => {
  if (!board.length || completed) return;

  void sudokuProgressStorage.setActiveProgress(
    buildActiveProgressPayload(
      activeProgressStateRef.current,
    ) as unknown as SavedSudokuSnapshot,
  );
}, [board]);

// ─── Sincronizar con backend cada 30s — solo si autenticado ──────────────────
useEffect(() => {
  if (!isAuthenticated || !accessToken) return undefined;
  if (!canPersistActiveProgress(activeProgressStateRef.current)) return undefined;

  const interval = setInterval(() => {
    void sudokuRepository.saveActiveProgress(
      activeProgressStateRef.current,
      { silent: true },
    );
  }, ACTIVE_PROGRESS_SAVE_INTERVAL_MS);

  return () => clearInterval(interval);
}, [board.length, completed, isAuthenticated, accessToken, difficultyKey]);

  useEffect(() => {
    if (paused || completed || board.length === 0 || !isGameViewActive) return undefined;
    const interval = setInterval(() => {
      setSeconds((current) => current + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [paused, completed, board.length, isGameViewActive]);

  useEffect(() => {
    if (isScreenFocused) return;
    if (!pauseActiveGame()) return;
    if (!canPersistActiveProgress(activeProgressStateRef.current)) return;
    void sudokuRepository.saveActiveProgress(
      activeProgressStateRef.current,
      { silent: true },
    );
  }, [isScreenFocused]);

  useEffect(() => {
    if (!board.length || completed || !solution.length) return;
    if (!isBoardSolved(board, solution)) return;
    void finishGame(board);
  }, [board, completed, solution]);

  
  useEffect(() => {
     const subscription = AppState.addEventListener('change', (nextState) => {
      setAppState(nextState);
      if (nextState === 'active') return;

      pauseActiveGame();
      if (!canPersistActiveProgress(activeProgressStateRef.current)) return;
      void sudokuRepository.saveActiveProgress(
        activeProgressStateRef.current,
        { silent: true, skipAuthRefresh: true },
      );
    });

    return () => {
      subscription.remove();
      if (canPersistActiveProgress(activeProgressStateRef.current)) {
        void sudokuRepository.saveActiveProgress(
          activeProgressStateRef.current,
          { silent: true },
        );
      }
    };
  }, []);

  // ─── Derived state ───────────────────────────────────────────────────────────

  const progress = puzzle.length
    ? calculateProgress(puzzle, board, solution)
    : { correct: 0, editable: 0, percentage: 0 };

  const correctCounts = solution.length
    ? countCorrectByNumber(board, solution)
    : Array(10).fill(0);

  const hintLimit = getHintLimit(difficulty);

  // ─── Return ──────────────────────────────────────────────────────────────────

  return {
    difficulty,
    difficultyKey,
    paused,
    completed,
    seconds,
    errorCount,
    hintsUsed,
    hintLimit,
    score,
    seed,
    seedId,
    canUndo,
    completionRewards,
    noteMode,
    highlightEnabled,
    status,
    statusOk,
    progress,
    correctCounts,
    showResumePrompt,
    pendingResumeSnapshot,
    showAchievementPopup,
    achievementPopupItems,
    streakMessage,
    unlockedBadges,
    setPaused,
    setNoteMode,
    setHighlightEnabled,
    setShowResumePrompt,
    setShowAchievementPopup,
    startNewGame,
    resumeSavedGame,
    discardSavedGame,
    applyValue,
    applyHint,
    undoLastMove,
    clearSelectedCell: handleClearCell,
    solution,
    finishGame,
  };
}


