import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  achievementIdKeyMap,
  profileBadgeOptions,
  type ProfileBadgeKey,
} from '@/components/profile/profileCustomization';
import {
  cloneNotes,
  noteViolatesCurrentBoard,
  useAppPreferences,
  useSudokuGame,
  type SudokuSelectedCell,
} from '@/context';
import { useAuth } from '@/context/AuthProvider';
import {
  apiClient,
  calculateProgress,
  calculateScore,
  clearNotesCell,
  cloneBoard,
  countCorrectByNumber,
  createEmptyNotes,
  createPuzzle,
  difficultyLevels,
  generateSolution,
  getDifficultyByKey,
  getHintLimit,
  getRandomHint,
  isBoardSolved,
  type ApiError,
  type SessionUser,
  type SudokuBoard,
  type SudokuDifficultyLevel,
  type SudokuNotes,
} from '@/services';

const GAME_ID_SUDOKU = 'uVsB-k2rjora';
const ACTIVE_PROGRESS_SAVE_INTERVAL_MS = 30000;
const UNDO_HISTORY_LIMIT = 200;

type CompletionResult = '' | 'victoria' | 'derrota' | 'empate';

type CompletionRewardsState = {
  state: 'idle' | 'pending' | 'ready' | 'failed' | 'unavailable';
  xpGain: number;
  eloChange: number;
  result: CompletionResult;
};

type AchievementPopupItem = {
  key: ProfileBadgeKey;
  icon: string;
  title: string;
  description: string;
};

type SudokuSeedConfig = {
  seed?: number | string;
  seedId?: string;
  huecos?: number | string;
};

type SerializedSudokuNotes = number[][][];

type SavedSudokuSnapshot = {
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

type ActiveProgressState = {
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

type UndoSnapshot = {
  board: SudokuBoard;
  notes: SudokuNotes;
  selectedCell: SudokuSelectedCell | null;
};

const INITIAL_COMPLETION_REWARDS: CompletionRewardsState = {
  state: 'idle',
  xpGain: 0,
  eloChange: 0,
  result: '',
};

const achievementKeyIdMap = Object.fromEntries(
  Object.entries(achievementIdKeyMap).map(([achievementId, badgeKey]) => [badgeKey, achievementId]),
) as Record<ProfileBadgeKey, string>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function removeCandidateFromPeerNotes(notes: SudokuNotes, row: number, col: number, num: number) {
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

function revalidateAllNotes(puzzle: SudokuBoard, board: SudokuBoard, notes: SudokuNotes) {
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

function buildGame(difficultyKey: string) {
  const difficulty = getDifficultyByKey(difficultyKey);
  const seed = Math.floor(Math.random() * 1_000_000);
  const solution = generateSolution(seed);
  const puzzle = createPuzzle(solution, difficulty.holes, seed);

  return {
    difficulty,
    seed,
    seedId: '',
    solution,
    puzzle,
    board: puzzle.map((row) => [...row]),
    notes: createEmptyNotes(),
  };
}

function buildTrackedGame(difficultyKey: string, remoteSeedConfig: SudokuSeedConfig | null = null) {
  const difficulty = getDifficultyByKey(difficultyKey);
  const parsedSeed = Number(remoteSeedConfig?.seed);
  const seed = Number.isFinite(parsedSeed) ? parsedSeed : Math.floor(Math.random() * 1_000_000);
  const parsedHoles = Number(remoteSeedConfig?.huecos);
  const holes = Number.isFinite(parsedHoles) && parsedHoles >= 0 ? Math.floor(parsedHoles) : difficulty.holes;
  const solution = generateSolution(seed);
  const puzzle = createPuzzle(solution, holes, seed);

  return {
    difficulty,
    seed,
    seedId: String(remoteSeedConfig?.seedId || '').trim(),
    solution,
    puzzle,
    board: puzzle.map((row) => [...row]),
    notes: createEmptyNotes(),
  };
}

function isValidSudokuMatrix(value: unknown): value is SudokuBoard {
  if (!Array.isArray(value) || value.length !== 9) return false;

  return value.every(
    (row) =>
      Array.isArray(row) &&
      row.length === 9 &&
      row.every((cell) => Number.isInteger(cell) && cell >= 0 && cell <= 9),
  );
}

function serializeNotes(notes: SudokuNotes): SerializedSudokuNotes {
  if (!Array.isArray(notes) || notes.length !== 9) return [];

  return notes.map((row) =>
    Array.isArray(row)
      ? row.map((cell) =>
          Array.from(cell || [])
            .map((value) => Number(value))
            .filter((value) => Number.isInteger(value) && value >= 1 && value <= 9)
            .sort((a, b) => a - b),
        )
      : [],
  );
}

function deserializeNotes(rawNotes: unknown): SudokuNotes {
  const fallback = createEmptyNotes();
  if (!Array.isArray(rawNotes) || rawNotes.length !== 9) return fallback;

  return rawNotes.map((row, rowIndex) =>
    Array.isArray(row) && row.length === 9
      ? row.map((cell, colIndex) => {
          if (!Array.isArray(cell)) return fallback[rowIndex]?.[colIndex] ?? new Set<number>();
          const valid = cell
            .map((value) => Number(value))
            .filter((value) => Number.isInteger(value) && value >= 1 && value <= 9);
          return new Set(valid);
        })
      : fallback[rowIndex] ?? Array.from({ length: 9 }, () => new Set<number>()),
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

function normalizeProgressSnapshot(record: unknown): SavedSudokuSnapshot | null {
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

  const difficultyKey = String(snapshot.difficultyKey || '').trim() || difficultyLevels[2].key;
  const resolvedDifficulty = getDifficultyByKey(difficultyKey);

  return {
    difficultyKey,
    difficultyLabel:
      String(snapshot.difficultyLabel || resolvedDifficulty.label).trim() || resolvedDifficulty.label,
    board: snapshot.board.map((row) => [...row]),
    puzzle: snapshot.puzzle.map((row) => [...row]),
    solution: snapshot.solution.map((row) => [...row]),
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

function getUnlockedKeysByRules(partidasJugadas = 0, bestScore = 0): ProfileBadgeKey[] {
  const unlocked: ProfileBadgeKey[] = [];
  if (partidasJugadas >= 1) unlocked.push('first-game');
  if (partidasJugadas >= 5) unlocked.push('five-games');
  if (partidasJugadas >= 10) unlocked.push('ten-games');
  if (bestScore > 500) unlocked.push('score-over-500');
  return unlocked;
}

function toAchievementPopupItems(keys: ProfileBadgeKey[]): AchievementPopupItem[] {
  return Array.from(new Set(keys))
    .map((key) => profileBadgeOptions.find((badge) => badge.key === key))
    .filter((badge): badge is (typeof profileBadgeOptions)[number] => Boolean(badge))
    .map((badge) => ({
      key: badge.key,
      icon: badge.icon,
      title: badge.label,
      description: badge.description,
    }));
}

function getXpByDifficulty(nextScore: number, nextDifficulty: SudokuDifficultyLevel) {
  const baseXp = Math.max(0, Math.floor(nextScore / 10));
  const multipliers: Record<string, number> = {
    Principiante: 1.0,
    Iniciado: 1.2,
    Intermedio: 1.5,
    Avanzado: 1.8,
    Experto: 2.1,
    Profesional: 2.5,
  };
  const multiplier = multipliers[nextDifficulty.label] ?? 1.0;
  return Math.max(1, Math.floor(baseXp * multiplier));
}

function getVirtualOpponentRating(nextDifficulty: SudokuDifficultyLevel) {
  const map: Record<string, number> = {
    Principiante: 300,
    Iniciado: 500,
    Intermedio: 700,
    Avanzado: 900,
    Experto: 1100,
    Profesional: 1300,
  };
  return map[nextDifficulty.label] ?? 700;
}

function calculateExpectedScore(playerElo: number, opponentElo: number) {
  const diff = (opponentElo - playerElo) / 400;
  return 1 / (1 + 10 ** diff);
}

function calculateEloDelta(playerElo: number, opponentElo: number, result: CompletionResult) {
  const k = playerElo < 1200 ? 40 : playerElo < 1800 ? 30 : 20;
  const expected = calculateExpectedScore(playerElo, opponentElo);
  const actual = result === 'victoria' ? 1 : result === 'derrota' ? 0 : 0.5;
  return Math.round(k * (actual - expected));
}

function calculatePerformanceState(
  metrics: { seconds: number; errorCount: number; hintsUsed: number },
  nextDifficulty: SudokuDifficultyLevel,
) {
  const timeFactor = Math.min(1, 1 - metrics.seconds / 900);
  const errorFactor = Math.max(0, 1 - metrics.errorCount / 30);
  const hintFactor = Math.max(0, 1 - metrics.hintsUsed / 10);
  const basePerformance = (timeFactor + errorFactor + hintFactor) / 3;

  const difficultyPenalty: Record<string, number> = {
    Principiante: 0.0,
    Iniciado: 0.04,
    Intermedio: 0.08,
    Avanzado: 0.12,
    Experto: 0.16,
    Profesional: 0.2,
  };

  return Math.max(0, basePerformance - (difficultyPenalty[nextDifficulty.label] ?? 0.08));
}

export function useLocalSudokuGame() {
  const isScreenFocused = useIsFocused();
  const { highlightEnabled: preferredHighlightEnabled } = useAppPreferences();
  const { isAuthenticated, accessToken, isVerified, user, isLoading } = useAuth();
  const [difficultyKey, setDifficultyKey] = useState(difficultyLevels[2].key);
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
  const hintsUsedRef = useRef(0);
  const latestMetricsRef = useRef({ seconds: 0, errorCount: 0, hintsUsed: 0 });
  const bestSudokuScoreRef = useRef(0);
  const gameLoadRequestRef = useRef(0);
  const didBootstrapGameRef = useRef(false);
  const prefetchedSeedByDifficultyRef = useRef(new Map<string, SudokuSeedConfig>());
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
    notes: createEmptyNotes(),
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

  function clearUndoHistory() {
    undoHistoryRef.current = [];
    setCanUndo(false);
  }

  function resetCompletionRewards() {
    setCompletionRewards({ ...INITIAL_COMPLETION_REWARDS });
  }

  function syncHintsUsed(nextHintsUsed: number) {
    const normalizedHintsUsed = Math.max(0, Number(nextHintsUsed) || 0);
    hintsUsedRef.current = normalizedHintsUsed;
    latestMetricsRef.current = {
      ...latestMetricsRef.current,
      hintsUsed: normalizedHintsUsed,
    };
    setHintsUsed(normalizedHintsUsed);
    return normalizedHintsUsed;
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

    const nextHistory = [...undoHistoryRef.current, snapshot];
    if (nextHistory.length > UNDO_HISTORY_LIMIT) {
      nextHistory.splice(0, nextHistory.length - UNDO_HISTORY_LIMIT);
    }

    undoHistoryRef.current = nextHistory;
    setCanUndo(nextHistory.length > 0);
  }

  function undoLastMove() {
    if (paused || completed) return;

    const previousSnapshot = undoHistoryRef.current[undoHistoryRef.current.length - 1];
    if (!previousSnapshot) {
      setCanUndo(false);
      setStatus('No hay movimientos para deshacer.');
      return;
    }

    const nextHistory = undoHistoryRef.current.slice(0, -1);
    undoHistoryRef.current = nextHistory;
    setCanUndo(nextHistory.length > 0);

    setBoard(cloneBoard(previousSnapshot.board));
    setNotes(cloneNotes(previousSnapshot.notes));
    setSelectedCell(previousSnapshot.selectedCell ? { ...previousSnapshot.selectedCell } : null);
    setStatus('Movimiento deshecho.', true);
  }

  function canPersistActiveProgressFromSnapshot(snapshot: ActiveProgressState) {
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

  function canPersistActiveProgress() {
    return canPersistActiveProgressFromSnapshot({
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
    });
  }

  function buildActiveProgressPayload(snapshot: ActiveProgressState = activeProgressStateRef.current) {
    const resolvedDifficulty = getDifficultyByKey(snapshot.difficultyKey || difficultyLevels[2].key);
    const resolvedHintLimit = getHintLimit(resolvedDifficulty);

    return {
      difficultyKey: snapshot.difficultyKey || difficultyLevels[2].key,
      difficultyLabel: snapshot.difficultyLabel || resolvedDifficulty.label,
      board: Array.isArray(snapshot.board) ? snapshot.board.map((row) => [...row]) : [],
      puzzle: Array.isArray(snapshot.puzzle) ? snapshot.puzzle.map((row) => [...row]) : [],
      solution: Array.isArray(snapshot.solution) ? snapshot.solution.map((row) => [...row]) : [],
      notes: serializeNotes(snapshot.notes),
      selectedCell: snapshot.selectedCell
        ? { row: snapshot.selectedCell.row, col: snapshot.selectedCell.col }
        : null,
      noteMode: Boolean(snapshot.noteMode),
      highlightEnabled: Boolean(snapshot.highlightEnabled),
      paused: Boolean(snapshot.paused),
      completed: Boolean(snapshot.completed),
      seconds: Number(snapshot.seconds || 0),
      errorCount: Number(snapshot.errorCount || 0),
      hintsUsed: Number(snapshot.hintsUsed || 0),
      hintLimit: Number(resolvedHintLimit || 0),
      hintsRemaining: Math.max(0, Number(resolvedHintLimit || 0) - Number(snapshot.hintsUsed || 0)),
      seed: Number(snapshot.seed || 0) || 0,
      seedId: String(snapshot.seedId || '').trim(),
      statusMessage: String(snapshot.status || ''),
    };
  }

  function pauseActiveGame() {
    const snapshot = activeProgressStateRef.current;
    if (snapshot.completed || snapshot.board.length === 0) return false;

    activeProgressStateRef.current = {
      ...snapshot,
      paused: true,
    };
    setPaused(true);
    return true;
  }

  async function saveActiveProgress(options: { silent?: boolean; skipAuthRefresh?: boolean } = {}) {
    const snapshot = activeProgressStateRef.current;
    if (!canPersistActiveProgressFromSnapshot(snapshot)) return;

    try {
      await apiClient.upsertActiveSudokuProgress(snapshot.accessToken, buildActiveProgressPayload(snapshot), {
        skipAuthRefresh: Boolean(options.skipAuthRefresh),
      });
    } catch (error) {
      if (!options.silent) {
        console.warn('No se pudo guardar la partida activa de Sudoku:', error);
      }
    }
  }

  async function closeActiveProgress(
    estado: 'descartada' | 'completada' = 'descartada',
    options: { silent?: boolean; skipAuthRefresh?: boolean } = {},
  ) {
    const snapshot = activeProgressStateRef.current;
    if (!snapshot.isAuthenticated || !snapshot.accessToken) return;

    try {
      await apiClient.closeActiveSudokuProgress(snapshot.accessToken, estado, {
        skipAuthRefresh: Boolean(options.skipAuthRefresh),
      });
    } catch (error) {
      if (!options.silent) {
        console.warn(`No se pudo cerrar la partida activa (${estado}):`, error);
      }
    }
  }

  async function prefetchOfficialSeed(nextDifficulty: SudokuDifficultyLevel) {
    if (!accessToken || !nextDifficulty.key) return;

    const difficultyKeyToFetch = String(nextDifficulty.key).trim();
    if (!difficultyKeyToFetch) return;
    if (prefetchedSeedByDifficultyRef.current.has(difficultyKeyToFetch)) return;
    if (seedPrefetchInFlightRef.current.has(difficultyKeyToFetch)) return;

    const prefetchPromise = apiClient
      .getSudokuSeed(accessToken, nextDifficulty.label)
      .then((remoteSeedConfig) => {
        const parsedSeedConfig = asRecord(remoteSeedConfig) as SudokuSeedConfig | null;
        if (parsedSeedConfig) {
          prefetchedSeedByDifficultyRef.current.set(difficultyKeyToFetch, parsedSeedConfig);
        }
      })
      .catch(() => {
        // La seed oficial es opcional para no bloquear el juego local.
      })
      .finally(() => {
        seedPrefetchInFlightRef.current.delete(difficultyKeyToFetch);
      });

    seedPrefetchInFlightRef.current.set(difficultyKeyToFetch, prefetchPromise);
    await prefetchPromise;
  }

  function hydrateFromSavedSnapshot(snapshot: SavedSudokuSnapshot) {
    hydrateGame({
      puzzle: snapshot.puzzle,
      solution: snapshot.solution,
      board: snapshot.board,
      notes: snapshot.notes,
      selectedCell: snapshot.selectedCell,
      noteMode: snapshot.noteMode,
      highlightEnabled: snapshot.highlightEnabled,
      cellErrors: {},
    });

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
    await closeActiveProgress('descartada', { silent: true });
    await startNewGame(difficultyLevels[2].key, { closePreviousActive: false });
  }

  async function unlockRemoteAchievements(nextUnlockedKeys: ProfileBadgeKey[]) {
    if (!accessToken) return;

    const requests = Array.from(new Set(nextUnlockedKeys))
      .map((badgeKey) => achievementKeyIdMap[badgeKey])
      .filter(Boolean)
      .map((achievementId) =>
        apiClient.unlockAchievement(accessToken, achievementId).catch((error) => {
          console.warn(`No se pudo desbloquear el logro remoto ${achievementId}:`, error);
          return null;
        }),
      );

    await Promise.all(requests);
  }

  async function registerSudokuActivity(nextScore: number, gameSession: unknown) {
    if (!accessToken || !isAuthenticated) {
      return { recorded: false, newlyUnlockedAchievements: [] as AchievementPopupItem[] };
    }

    let achievementsBefore: unknown[] = [];
    try {
      const response = await apiClient.getMyAchievements(accessToken);
      achievementsBefore = Array.isArray(response) ? response : [];
    } catch {
      achievementsBefore = [];
    }

    const beforeKeys = new Set<ProfileBadgeKey>(
      achievementsBefore
        .map((item) => achievementIdKeyMap[String(asRecord(item)?.logroId || '').trim()])
        .filter((value): value is ProfileBadgeKey => Boolean(value)),
    );

    bestSudokuScoreRef.current = Math.max(bestSudokuScoreRef.current, nextScore);

    const nextUnlocked = new Set<ProfileBadgeKey>(unlockedBadges);
    if (bestSudokuScoreRef.current > 500) {
      nextUnlocked.add('score-over-500');
    }

    try {
      const stats = (await apiClient.getMyGameStats(accessToken, GAME_ID_SUDOKU)) as Record<string, unknown> | null;
      const partidasJugadas = Number(stats?.partidasJugadas || 0);
      getUnlockedKeysByRules(partidasJugadas, bestSudokuScoreRef.current).forEach((key) => nextUnlocked.add(key));

      await unlockRemoteAchievements(Array.from(nextUnlocked));

      const achievementsAfterResponse = await apiClient.getMyAchievements(accessToken);
      const achievementsAfter = Array.isArray(achievementsAfterResponse) ? achievementsAfterResponse : [];
      const afterKeys = new Set<ProfileBadgeKey>(
        achievementsAfter
          .map((item) => achievementIdKeyMap[String(asRecord(item)?.logroId || '').trim()])
          .filter((value): value is ProfileBadgeKey => Boolean(value)),
      );

      setUnlockedBadges(afterKeys);

      const newlyUnlockedKeys = [...afterKeys].filter((badgeKey) => !beforeKeys.has(badgeKey));
      const newlyUnlockedAchievements = toAchievementPopupItems(newlyUnlockedKeys);
      if (newlyUnlockedAchievements.length > 0) {
        setAchievementPopupItems(newlyUnlockedAchievements);
        setShowAchievementPopup(true);
      }

      if (asRecord(gameSession)) {
        try {
          await apiClient.increaseStreak(accessToken);
          const refreshedProfile = (await apiClient.getMyProfile(accessToken)) as Record<string, unknown> | null;
          const streak = Number(refreshedProfile?.rachaActual);
          if (!Number.isNaN(streak)) {
            setStreakMessage(`Racha actual: ${streak}`);
          }
        } catch (error) {
          console.warn('Error sincronizando la racha:', error);
        }
      }

      return { recorded: true, newlyUnlockedAchievements };
    } catch (error) {
      console.warn('Error registrando actividad de Sudoku:', error);
      if (isVerified === false) {
        setStatus(
          `No se pudo sincronizar tu progreso porque la cuenta ${String((user as SessionUser | null)?.email || 'actual')} no esta verificada.`,
        );
      }

      return { recorded: false, newlyUnlockedAchievements: [] as AchievementPopupItem[] };
    }
  }

  async function handleSudokuCompletion(nextScore: number) {
    if (!isAuthenticated || !accessToken) {
      setCompletionRewards({
        state: 'unavailable',
        xpGain: 0,
        eloChange: 0,
        result: '',
      });
      return;
    }

    let gameSession: unknown = null;
    let eloChange = 0;
    let result: CompletionResult = 'victoria';
    let xpGain = 0;
    let persistenceOk = false;
    let computedRewards = false;

    try {
      const stats = (await apiClient.getMyGameStats(accessToken, GAME_ID_SUDOKU).catch(() => null)) as
        | Record<string, unknown>
        | null;
      const currentElo = Number(stats?.elo || 0);
      const opponentElo = getVirtualOpponentRating(difficulty);
      const performance = calculatePerformanceState({ seconds, errorCount, hintsUsed }, difficulty);

      const isBadInPrincipiante =
        difficulty.label === 'Principiante' && currentElo >= 500 && performance < 0.54;
      result = performance < 0.5 || isBadInPrincipiante ? 'derrota' : 'victoria';

      eloChange = calculateEloDelta(currentElo, opponentElo, result);
      if (difficulty.label === 'Principiante' && performance < 0.35 && currentElo > 600) {
        eloChange = Math.min(-5, eloChange);
        result = 'derrota';
      }

      xpGain = getXpByDifficulty(nextScore, difficulty);
      computedRewards = true;
      setCompletionRewards({
        state: 'ready',
        xpGain,
        eloChange,
        result,
      });

      gameSession = await apiClient.createGameSession(accessToken, {
        juegoId: GAME_ID_SUDOKU,
        puntaje: nextScore,
        resultado: result,
        cambioElo: eloChange,
        tiempo: seconds,
        seedId: seedId || undefined,
        seed,
      });

      await apiClient.addExperience(accessToken, xpGain);
      persistenceOk = true;
    } catch (error) {
      console.warn('No se pudo persistir la sesion de Sudoku:', error);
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
    }

    await registerSudokuActivity(nextScore, gameSession);
    if (persistenceOk && (xpGain > 0 || eloChange !== 0)) {
      const formattedEloChange = eloChange > 0 ? `+${eloChange}` : String(eloChange);
      setStatus(`XP ganada: ${xpGain}. ELO: ${formattedEloChange} (${result}).`, true);
    }

    if (!computedRewards) {
      setCompletionRewards({
        state: 'failed',
        xpGain: 0,
        eloChange: 0,
        result: '',
      });
    }
  }

  async function startNewGame(
    nextDifficultyKey = difficultyKey,
    options: { closePreviousActive?: boolean } = {},
  ) {
    if (options.closePreviousActive === true && canPersistActiveProgress()) {
      void closeActiveProgress('descartada', { silent: true });
    }

    const requestId = gameLoadRequestRef.current + 1;
    gameLoadRequestRef.current = requestId;
    const nextDifficulty = getDifficultyByKey(nextDifficultyKey);

    setDifficultyKey(nextDifficultyKey);
    setStatus('Cargando tablero...');

    const cachedOfficialSeed = prefetchedSeedByDifficultyRef.current.get(nextDifficultyKey) || null;
    if (cachedOfficialSeed) {
      prefetchedSeedByDifficultyRef.current.delete(nextDifficultyKey);
    }

    const nextGame = cachedOfficialSeed ? buildTrackedGame(nextDifficultyKey, cachedOfficialSeed) : buildGame(nextDifficultyKey);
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
      void prefetchOfficialSeed(nextDifficulty);
    }
  }

  function finishGame(nextBoard = board) {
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
      state: 'pending',
      xpGain: 0,
      eloChange: 0,
      result: '',
    });

    void closeActiveProgress('completada', { silent: true });
    void handleSudokuCompletion(nextScore);
  }

  function handleClearCell() {
    if (!selectedCell || paused || completed) return false;

    const snapshot = captureUndoSnapshot();
    const didClear = clearSelectedCell();
    if (didClear) {
      pushUndoSnapshot(snapshot);
    }

    return didClear;
  }

  function applyValue(num: number, asNote = false) {
    if (!selectedCell || paused || completed) return;

    if (asNote) {
      const snapshot = captureUndoSnapshot();
      const updated = toggleSelectedNote(num);
      if (updated) {
        pushUndoSnapshot(snapshot);
      }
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

  useEffect(() => {
    if (isLoading) return;
    if (didBootstrapGameRef.current) return;
    didBootstrapGameRef.current = true;

    let cancelled = false;

    async function bootstrapGame() {
      if (isAuthenticated && accessToken) {
        try {
          const progressRecord = await apiClient.getActiveSudokuProgress(accessToken);
          const snapshot = normalizeProgressSnapshot(progressRecord);
          if (!cancelled && snapshot && !snapshot.completed) {
            setPendingResumeSnapshot(snapshot);
            setShowResumePrompt(true);
            setStatus('Encontramos una partida anterior pendiente. Deseas continuarla?');
            return;
          }
        } catch (error) {
          console.warn('No se pudo consultar la partida activa de Sudoku:', error);
        }
      }

      if (!cancelled) {
        await startNewGame(difficultyLevels[2].key, { closePreviousActive: false });
      }
    }

    void bootstrapGame();

    return () => {
      cancelled = true;
    };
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
    if (!canPersistActiveProgressFromSnapshot(activeProgressStateRef.current)) return;

    void saveActiveProgress({ silent: true });
  }, [isScreenFocused]);

  useEffect(() => {
    if (!board.length || completed || !solution.length) return;
    if (!isBoardSolved(board, solution)) return;
    finishGame(board);
  }, [board, completed, solution]);

  useEffect(() => {
    if (!canPersistActiveProgress()) return undefined;

    const interval = setInterval(() => {
      void saveActiveProgress({ silent: true });
    }, ACTIVE_PROGRESS_SAVE_INTERVAL_MS);

    return () => {
      clearInterval(interval);
    };
  }, [board.length, completed, isAuthenticated, accessToken, difficultyKey]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      setAppState(nextState);
      if (nextState === 'active') return;

      pauseActiveGame();
      if (!canPersistActiveProgressFromSnapshot(activeProgressStateRef.current)) return;
      void saveActiveProgress({ silent: true, skipAuthRefresh: true });
    });

    return () => {
      subscription.remove();
      if (canPersistActiveProgressFromSnapshot(activeProgressStateRef.current)) {
        void saveActiveProgress({ silent: true });
      }
    };
  }, []);

  const progress = puzzle.length
    ? calculateProgress(puzzle, board, solution)
    : { correct: 0, editable: 0, percentage: 0 };
  const correctCounts = solution.length ? countCorrectByNumber(board, solution) : Array(10).fill(0);

  return {
    difficulty,
    difficultyKey,
    paused,
    completed,
    seconds,
    errorCount,
    hintsUsed,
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
  };
}
