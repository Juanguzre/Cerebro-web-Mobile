// hooks/useLocalSudokuGame.ts
import { useIsFocused } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { type ProfileBadgeKey } from "@/components/profile/profileCustomization";
import { useAppPreferences } from "@/context";
import { useAuth } from "@/context/AuthProvider";
import { useProfile } from "@/context/ProfileProvider";
import { useSudokuGame } from "@/context/SudokuGameProvider";
import { buildGame, buildTrackedGame } from "@/domain/sudoku/sudokuGame";
import {
  buildActiveProgressPayload,
  snapshotToHydration,
  type ActiveProgressState,
  type SavedSudokuSnapshot,
} from "@/domain/sudoku/sudokuProgress";
import { useSudokuSave } from "@/domain/sudoku/sudokuProgressSync";
import {
  type AchievementPopupItem,
  type CompletionRewardsResult,
} from "@/domain/sudoku/sudokuRepository";
import {
  removeCandidateFromPeerNotes,
  revalidateAllNotes,
} from "@/domain/sudoku/sudokuRules";
import { cloneNotes } from "@/domain/sudoku/sudokuUtils";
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
} from "@/services";
import { printSnapshotDiff } from "@/services/debug/snapshotDebug";
import {
  profileRepository,
  sudokuApi,
  sudokuRepository,
} from "@/services/instances";
import { sudokuProgressStorage } from "@/services/storage/sudokuProgressStorage";

const UNDO_HISTORY_LIMIT = 200;

type CompletionRewardsState = {
  state: "idle" | "pending" | "ready" | "failed" | "unavailable";
  xpGain: number;
  eloChange: number;
  result: CompletionRewardsResult["result"];
};

type UndoSnapshot = {
  board: number[][];
  notes: Set<number>[][];
  selectedCell: { row: number; col: number } | null;
};

const INITIAL_COMPLETION_REWARDS: CompletionRewardsState = {
  state: "idle",
  xpGain: 0,
  eloChange: 0,
  result: "",
};

export function useLocalSudokuGame(initialDifficultyKey?: string) {
  const isScreenFocused = useIsFocused();
  const { highlightEnabled: preferredHighlightEnabled } = useAppPreferences();
  const { isAuthenticated, accessToken, isVerified, user, isLoading } =
    useAuth();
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

  // ─── Profile context ────────────────────────────────────────────────────────
  // resolvedSnapshot: winner from local+remote comparison, resolved by ProfileProvider.
  // snapshotLoading: true while ProfileProvider is still comparing sources.
  // We wait for snapshotLoading=false before bootstrapping to avoid a race condition.
  const {
    resolvedSnapshot,
    snapshotLoading,
    recheckSavedGame,
    refresh,
    setResolvedSnapshot,
    refreshModeStats,
  } = useProfile();

  const recheckRef = useRef(recheckSavedGame);
  useEffect(() => {
    if (recheckRef.current !== recheckSavedGame) {
      console.log("recheckSavedGame reference changed");
      recheckRef.current = recheckSavedGame;
    }
  });

  const refreshModeStatsRef = useRef(refreshModeStats);
  useEffect(() => {
    refreshModeStatsRef.current = refreshModeStats;
  }, [refreshModeStats]);

  const setResolvedSnapshotRef = useRef(setResolvedSnapshot);
  useEffect(() => {
    setResolvedSnapshotRef.current = setResolvedSnapshot;
  }, [setResolvedSnapshot]);

  const onFirstSaveCallback = useCallback(() => {
    // Just tell ProfileProvider a session exists — HomePage will show "Continuar"
    // Bootstrap always reads fresh from storage so resolvedSnapshot accuracy
    // here doesn't matter anymore
    const current = activeProgressStateRef.current;
    if (!current.board.length || current.completed) return;

    const payload = buildActiveProgressPayload(current);
    setResolvedSnapshotRef.current(payload as unknown as SavedSudokuSnapshot);
  }, []);

  // ─── Unified save handle ────────────────────────────────────────────────────
  // onMove: call after every countable move (place number, note, hint, clear cell)
  // saveNow: forced full flush (local + remote) — used on blur, background, finish
  const { onMove, saveNow, resetFirstSave } = useSudokuSave({
    progressStorage: sudokuProgressStorage,
    sudokuApi,
    onFirstSave: recheckSavedGame, // ← tells ProfileProvider a session now exists
  });

  const onMoveRef = useRef(onMove);
  useEffect(() => {
    if (onMoveRef.current !== onMove) {
      console.log("onMove reference changed");
      onMoveRef.current = onMove;
    }
  });

  const [difficultyKey, setDifficultyKey] = useState(
    initialDifficultyKey ?? difficultyLevels[2].key,
  );
  const [paused, setPaused] = useState(false);
  const [appState, setAppState] = useState<AppStateStatus>(
    AppState.currentState,
  );
  const [completed, setCompleted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [score, setScore] = useState(0);
  const [seed, setSeed] = useState(0);
  const [seedId, setSeedId] = useState("");
  const [canUndo, setCanUndo] = useState(false);
  const [completionRewards, setCompletionRewards] = useState(
    INITIAL_COMPLETION_REWARDS,
  );
  const [showAchievementPopup, setShowAchievementPopup] = useState(false);
  const [achievementPopupItems, setAchievementPopupItems] = useState<
    AchievementPopupItem[]
  >([]);
  const [streakMessage, setStreakMessage] = useState("");
  const [unlockedBadges, setUnlockedBadges] = useState<Set<ProfileBadgeKey>>(
    new Set(),
  );
  const [improvedBestTime, setImprovedBestTime] = useState(false);

  const hintsUsedRef = useRef(0);
  const latestMetricsRef = useRef({ seconds: 0, errorCount: 0, hintsUsed: 0 });
  const gameLoadRequestRef = useRef(0);
  const didBootstrapGameRef = useRef(false);
  const prefetchedSeedByDifficultyRef = useRef(new Map<string, unknown>());
  const seedPrefetchInFlightRef = useRef(new Map<string, Promise<void>>());
  const undoHistoryRef = useRef<UndoSnapshot[]>([]);
  const activeProgressStateRef = useRef<ActiveProgressState>({
    isAuthenticated: false,
    accessToken: "",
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
    seedId: "",
    status: "",
  });

  const difficulty: SudokuDifficultyLevel = getDifficultyByKey(difficultyKey);
  const isGameViewActive = isScreenFocused && appState === "active";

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
    latestMetricsRef.current = {
      ...latestMetricsRef.current,
      hintsUsed: normalized,
    };
    setHintsUsed(normalized);
    return normalized;
  }

  function captureUndoSnapshot(): UndoSnapshot | null {
    if (!board.length || !notes.length) return null;
    return {
      board: cloneBoard(board),
      notes: cloneNotes(notes),
      selectedCell: selectedCell
        ? { row: selectedCell.row, col: selectedCell.col }
        : null,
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
      setStatus("No hay movimientos para deshacer.");
      return;
    }

    const nextHistory = undoHistoryRef.current.slice(0, -1);
    undoHistoryRef.current = nextHistory;
    setCanUndo(nextHistory.length > 0);

    setBoard(cloneBoard(previous.board));
    setNotes(cloneNotes(previous.notes));
    setSelectedCell(
      previous.selectedCell ? { ...previous.selectedCell } : null,
    );
    setStatus("Movimiento deshecho.", true);
    // Undo does NOT call onMove — it reverses a move, not adds one
  }

  function pauseActiveGame() {
    const snapshot = activeProgressStateRef.current;
    if (snapshot.completed || snapshot.board.length === 0) return false;
    activeProgressStateRef.current = { ...snapshot, paused: true };
    setPaused(true);
    return true;
  }

  function hydrateFromSavedSnapshot(snapshot: SavedSudokuSnapshot) {
    printSnapshotDiff("HYDRATE FROM SAVED SNAPSHOT", snapshot);

    hydrateGame(snapshotToHydration(snapshot));
    setDifficultyKey(snapshot.difficultyKey);
    setPaused(Boolean(snapshot.paused));
    setCompleted(false);
    setSeconds(Number(snapshot.seconds || 0));
    setErrorCount(Number(snapshot.errorCount || 0));
    syncHintsUsed(Number(snapshot.hintsUsed || 0));
    setScore(0);
    setSeed(Number(snapshot.seed || 0) || 0);
    setSeedId(String(snapshot.seedId || ""));
    latestMetricsRef.current = {
      seconds: Number(snapshot.seconds || 0),
      errorCount: Number(snapshot.errorCount || 0),
      hintsUsed: Number(snapshot.hintsUsed || 0),
    };
    clearUndoHistory();
    resetCompletionRewards();
    setStreakMessage("");
    setStatus(snapshot.statusMessage || "Partida anterior reanudada.", true);
  }

  async function startNewGame(
    nextDifficultyKey = difficultyKey,
    options: { closePreviousActive?: boolean } = {},
  ) {
    if (
      options.closePreviousActive === true &&
      activeProgressStateRef.current.board.length > 0
    ) {
      void sudokuRepository.closeActiveProgress(
        activeProgressStateRef.current,
        "descartada",
        { silent: true },
      );
    }

    resetFirstSave();

    const requestId = gameLoadRequestRef.current + 1;
    gameLoadRequestRef.current = requestId;
    const nextDifficulty = getDifficultyByKey(nextDifficultyKey);

    setDifficultyKey(nextDifficultyKey);
    setStatus("Cargando tablero...");

    // ─── Seed resolution ──────────────────────────────────────────────────────
    // Priority:
    //   1. Prefetched remote seed from previous game (instant, no wait)
    //   2. Fresh remote seed fetch (authenticated users, small wait)
    //   3. Local seed generation (guests or fallback on fetch failure)

    let nextGame;
    const cachedSeed =
      prefetchedSeedByDifficultyRef.current.get(nextDifficultyKey) || null;

    if (cachedSeed) {
      prefetchedSeedByDifficultyRef.current.delete(nextDifficultyKey);
      console.log("🌱 Using prefetched remote seed");
      nextGame = buildTrackedGame(nextDifficultyKey, cachedSeed as never);
    } else if (accessToken) {
      const officialSeed = await sudokuRepository.fetchOfficialSeed(
        accessToken,
        nextDifficulty,
      );

      if (requestId !== gameLoadRequestRef.current) return;

      if (officialSeed) {
        console.log("🌱 Using fresh remote seed:", officialSeed);
        nextGame = buildTrackedGame(nextDifficultyKey, {
          seed: officialSeed.seed,
          seedId: officialSeed.seedId,
        } as never);
      } else {
        console.log("🌱 Remote seed unavailable — using local seed");
        nextGame = buildGame(nextDifficultyKey);
      }
    } else {
      console.log("🌱 Guest — using local seed");
      nextGame = buildGame(nextDifficultyKey);
    }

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
    setSeedId(nextGame.seedId || "");
    setAchievementPopupItems([]);
    setShowAchievementPopup(false);
    setStreakMessage("");
    setImprovedBestTime(false);
    latestMetricsRef.current = { seconds: 0, errorCount: 0, hintsUsed: 0 };
    clearUndoHistory();
    resetCompletionRewards();
    setStatus("Selecciona una celda para comenzar. Las pistas son ilimitadas.");

    // Prefetch next seed in background for the following game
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
    console.log("🏁 finishGame", {
      isAuthenticated,
      hasAccessToken: Boolean(accessToken),
      isVerified,
    });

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
    setCompletionRewards({
      state: "pending",
      xpGain: 0,
      eloChange: 0,
      result: "",
    });

    // Force full flush on completion — local + remote
    await saveNow(activeProgressStateRef.current);

    await sudokuRepository.closeActiveProgress(
      activeProgressStateRef.current,
      "completada",
      { silent: true },
    );

    const currentBestTimes = await sudokuRepository.getBestTimes();
    console.log("🏆 current local best times before update:", currentBestTimes);
    console.log("🏆 attempting to update:", {
      difficulty: difficulty.label,
      seconds: metrics.seconds,
    });

    const improved = await sudokuRepository.updateBestTime(
      difficulty.label,
      metrics.seconds,
    );
    console.log("🏆 updateBestTime result:", {
      improved,
      difficulty: difficulty.label,
      seconds: metrics.seconds,
    });
    setImprovedBestTime(improved);
    // Full recheck is correct here — session is over, clear the resolved snapshot
    void recheckSavedGame();
    void refresh();

    if (!isAuthenticated || !accessToken) {
      setCompletionRewards({
        state: "unavailable",
        xpGain: 0,
        eloChange: 0,
        result: "",
      });
      return;
    }

    try {
      const rewards = await sudokuRepository.handleSudokuCompletion(
        accessToken,
        {
          score: nextScore,
          seconds: metrics.seconds,
          errorCount: metrics.errorCount,
          hintsUsed: metrics.hintsUsed,
          difficulty,
          seed,
          seedId,
          currentUnlockedBadges: unlockedBadges,
        },
      );

      console.log("🏆 handleSudokuCompletion result:", {
        persistenceOk: rewards.persistenceOk,
        improved,
        willRefreshBestTimes: improved && rewards.persistenceOk,
      });

      setCompletionRewards({
        state: rewards.persistenceOk ? "ready" : "failed",
        xpGain: rewards.xpGain,
        eloChange: rewards.eloChange,
        result: rewards.result,
      });

      if (
        rewards.persistenceOk &&
        (rewards.xpGain > 0 || rewards.eloChange !== 0)
      ) {
        const formattedElo =
          rewards.eloChange > 0
            ? `+${rewards.eloChange}`
            : String(rewards.eloChange);
        setStatus(
          `XP ganada: ${rewards.xpGain}. ELO: ${formattedElo} (${rewards.result}).`,
          true,
        );
      }

      // Refresh best times after backend persistence confirmed
      // Only triggered if local time actually improved
      if (improved && rewards.persistenceOk) {
        console.log("🏆 Calling refreshModeStats...");
        void refreshModeStats();
      }
    } catch (error) {
      const apiError = error as ApiError;

      if (apiError?.status === 401) {
        setStatus(
          "No se pudo guardar la partida porque tu sesion expiro. Inicia sesion de nuevo.",
        );
      } else if (isVerified === false) {
        setStatus(
          `No se pudo sincronizar puntaje, XP o ELO porque la cuenta ${String(
            (user as SessionUser | null)?.email || "actual",
          )} no esta verificada.`,
        );
      } else {
        setStatus(
          "No se pudo sincronizar la partida en este momento. Intenta de nuevo en unos segundos.",
        );
      }

      setCompletionRewards({
        state: "failed",
        xpGain: 0,
        eloChange: 0,
        result: "",
      });
    }
  }

  function handleClearCell() {
    if (!selectedCell || paused || completed) return false;
    const snapshot = captureUndoSnapshot();
    const didClear = clearSelectedCell();
    if (didClear) {
      pushUndoSnapshot(snapshot);
      console.log("Cleared cell", { selectedCell });
      onMove(activeProgressStateRef.current); // ← counts as a move
    }
    return didClear;
  }

  function applyValue(num: number, asNote = false) {
    if (!selectedCell || paused || completed) return;

    if (asNote) {
      const { row, col } = selectedCell;
      const snapshot = captureUndoSnapshot();

      // Compute next notes here so we can patch the ref before onMove.
      // toggleSelectedNote calls setNotes internally so the ref won't
      // have the new notes yet when onMove fires.
      const nextNotes = cloneNotes(notes);
      if (nextNotes[row]?.[col]) {
        if (nextNotes[row][col].has(num)) {
          nextNotes[row][col].delete(num);
        } else {
          nextNotes[row][col].add(num);
        }
      }

      // toggleSelectedNote still owns validation + setNotes + status
      const updated = toggleSelectedNote(num);

      if (updated) {
        pushUndoSnapshot(snapshot);

        // Patch ref with computed next notes BEFORE onMove
        activeProgressStateRef.current = {
          ...activeProgressStateRef.current,
          notes: nextNotes,
        };

        onMove(activeProgressStateRef.current); // ← has correct notes ✅
      }
      return;
    }

    // ... rest of applyValue unchanged (the number placement logic)
    const { row, col } = selectedCell;
    if (puzzle[row]?.[col] !== 0) {
      setStatus("No puedes modificar una celda fija.");
      return;
    }

    const snapshot = captureUndoSnapshot();
    pushUndoSnapshot(snapshot);

    const currentBoard = board;
    const nextBoard = currentBoard.map((line) => [...line]);
    if (!nextBoard[row]) return;

    nextBoard[row][col] = num;

    setBoard(() => nextBoard);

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
      const previousValue = currentBoard[row]?.[col] ?? 0;
      const nextErrors =
        previousValue !== num ? currentErrors + 1 : currentErrors;
      latestMetricsRef.current = {
        ...latestMetricsRef.current,
        errorCount: nextErrors,
      };
      setErrorCount(nextErrors);
      setStatus(`Numero incorrecto. Errores: ${nextErrors}.`);
    } else {
      clearCellError(row, col);
      setStatus("Movimiento aplicado", true);
    }

    activeProgressStateRef.current = {
      ...activeProgressStateRef.current,
      board: nextBoard,
    };

    onMove(activeProgressStateRef.current);
  }

  function applyHint() {
    if (paused || completed) return;

    const currentHintsUsed = hintsUsedRef.current;

    const result = getRandomHint(
      board,
      solution,
      seed + seconds + currentHintsUsed + 1,
    );

    if (!result.ok) {
      setStatus(result.message);
      return;
    }

    clearUndoHistory();

    const nextBoard = board.map((line) => [...line]);
    if (!nextBoard[result.row]) return;
    nextBoard[result.row][result.col] = result.value;

    setBoard(() => nextBoard);

    setNotes((currentNotes) => {
      const nextNotes = cloneNotes(currentNotes);
      clearNotesCell(nextNotes, result.row, result.col);
      removeCandidateFromPeerNotes(
        nextNotes,
        result.row,
        result.col,
        result.value,
      );
      revalidateAllNotes(puzzle, nextBoard, nextNotes);
      return nextNotes;
    });

    clearCellError(result.row, result.col);
    const nextHintsUsed = syncHintsUsed(currentHintsUsed + 1);
    setStatus(`Pista aplicada. Pistas usadas: ${nextHintsUsed}.`, true);

    // Update ref with new board AND new hintsUsed BEFORE calling onMove
    activeProgressStateRef.current = {
      ...activeProgressStateRef.current,
      board: nextBoard,
      hintsUsed: nextHintsUsed,
    };

    onMove(activeProgressStateRef.current); // ← now has the correct board ✅
  }

  // ─── Effects ────────────────────────────────────────────────────────────────

  // Bootstrap — waits for ProfileProvider to finish resolving the snapshot
  // before deciding whether to resume or start fresh.
  useEffect(() => {
    if (isLoading || snapshotLoading) return;
    if (didBootstrapGameRef.current) return;
    didBootstrapGameRef.current = true;

    async function bootstrapGame() {
      console.log("🚀 bootstrapGame START — timestamp:", Date.now());

      if (initialDifficultyKey) {
        await startNewGame(initialDifficultyKey, { closePreviousActive: true });
        return;
      }

      const token = isAuthenticated && accessToken ? accessToken : null;
      console.log("📖 About to read storage — timestamp:", Date.now());
      const freshSnapshot = await profileRepository.resolveSavedSession(token);
      console.log("📖 Storage read COMPLETE — timestamp:", Date.now());

      printSnapshotDiff("BOOTSTRAP - RESOLVED SNAPSHOT", freshSnapshot);

      if (freshSnapshot && !freshSnapshot.completed) {
        hydrateFromSavedSnapshot(freshSnapshot);
        return;
      }

      await startNewGame(difficultyLevels[2].key, {
        closePreviousActive: false,
      });
    }

    void bootstrapGame();
  }, [isLoading, snapshotLoading]);

  // Sync latest metrics into ref on every change
  useEffect(() => {
    hintsUsedRef.current = hintsUsed;
    latestMetricsRef.current = { seconds, errorCount, hintsUsed };
  }, [seconds, errorCount, hintsUsed]);

  // Keep activeProgressStateRef always up to date
  useEffect(() => {
    activeProgressStateRef.current = {
      isAuthenticated: Boolean(isAuthenticated),
      accessToken: accessToken || "",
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
    isAuthenticated,
    accessToken,
    difficultyKey,
    difficulty.label,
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
  ]);

  // Timer — only runs when screen is focused, app is active, not paused, not completed
  useEffect(() => {
    if (paused || completed || board.length === 0 || !isGameViewActive)
      return undefined;
    const interval = setInterval(() => {
      setSeconds((current) => current + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [paused, completed, board.length, isGameViewActive]);

  // Screen blur — pause + forced save
  useEffect(() => {
    if (isScreenFocused) return;
    if (!pauseActiveGame()) return;
    void saveNow(activeProgressStateRef.current);
  }, [isScreenFocused]);

  // Board solved check
  useEffect(() => {
    if (!board.length || completed || !solution.length) return;
    if (!isBoardSolved(board, solution)) return;
    void finishGame(board);
  }, [board, completed, solution]);

  // AppState — pause + forced save when app goes to background
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      setAppState(nextState);
      if (nextState === "active") return;

      pauseActiveGame();
      void saveNow(activeProgressStateRef.current);
    });

    return () => {
      subscription.remove();
      // Final forced save on unmount
      void saveNow(activeProgressStateRef.current);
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
    showAchievementPopup,
    achievementPopupItems,
    streakMessage,
    unlockedBadges,
    improvedBestTime,
    setPaused,
    setNoteMode,
    setHighlightEnabled,

    setShowAchievementPopup,
    startNewGame,
    applyValue,
    applyHint,
    undoLastMove,
    clearSelectedCell: handleClearCell,
    solution,
    finishGame,
  };
}
