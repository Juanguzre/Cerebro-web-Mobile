import { useNavigation } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import {
  ActivityIndicator,
  Button,
  Chip,
  Dialog,
  Portal,
  ProgressBar,
  Text,
  useTheme as usePaperTheme,
} from "react-native-paper";

import { SudokuBoard } from "@/components/sudoku/SudokuBoard";
import { SudokuControlsPanel } from "@/components/sudoku/SudokuControlsPanel";
import { useAppTheme } from "@/constants/theme";
import {
  SudokuGameProvider,
  cloneNotes,
  formatSudokuTime,
  useAppPreferences,
  useSudokuGame,
  type SudokuCellErrors,
} from "@/context";
import { useAuth } from "@/context/AuthProvider";
import AuthRequiredPage from "@/pages/AuthRequiredPage";
import { buildTournamentDetailRoute } from "@/routes";
import {
  apiClient,
  cloneBoard,
  countCorrectByNumber,
  createEmptyNotes,
  createPuzzle,
  generateSolution,
  getDifficultyByKey,
  type SudokuBoard as SudokuBoardType,
} from "@/services";

type SessionRecord = Record<string, unknown>;
type TournamentRecord = Record<string, unknown>;

const UNDO_HISTORY_LIMIT = 200;

type UndoSnapshot = {
  board: SudokuBoardType;
  notes: ReturnType<typeof createEmptyNotes>;
  selectedCell: { row: number; col: number } | null;
  cellErrors: SudokuCellErrors;
};

function toText(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function toRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function unwrapPayload(parent: unknown, keys: string[]): Record<string, unknown> | null {
  const record = toRecord(parent);
  if (!record) return null;
  for (const key of keys) {
    const nested = toRecord(record[key]);
    if (nested) return nested;
  }
  return record;
}

function getSessionSeed(session: SessionRecord | null, game: Record<string, unknown> | null) {
  const gameRecord = toRecord(game);
  const candidates = [
    session?.seed,
    session?.sudokuSeed,
    gameRecord?.seed,
    gameRecord?.sudokuSeed,
  ];
  for (const candidate of candidates) {
    const numericValue = Number(candidate);
    if (Number.isFinite(numericValue) && numericValue > 0) return numericValue;
  }
  return 1;
}

function getDifficultyKeyFromSession(
  session: SessionRecord | null,
  game: Record<string, unknown> | null,
) {
  const gameRecord = toRecord(game);
  const config = toRecord(session?.configuracion) ?? toRecord(session?.config);

  const candidates = [
    session?.difficultyKey,
    session?.dificultadClave,
    gameRecord?.difficultyKey,
    gameRecord?.dificultadClave,
    config?.difficultyKey,
    config?.dificultadClave,
  ];

  for (const candidate of candidates) {
    const text = toText(candidate);
    if (text) return text;
  }
  return "medio";
}

function getInitialBoardFromSession(
  session: SessionRecord | null,
  game: Record<string, unknown> | null,
): SudokuBoardType | null {
  const gameRecord = toRecord(game);
  const candidates: unknown[] = [
    gameRecord?.boardState,
    gameRecord?.board,
    session?.boardState,
    session?.board,
  ];

  const serieProgress = toRecord(session?.serieProgress);
  if (serieProgress && Array.isArray(serieProgress.boards)) {
    const firstBoard = toRecord(serieProgress.boards[0]);
    if (firstBoard) {
      candidates.push(firstBoard.boardState);
    }
  }

  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length === 9) {
      return candidate as SudokuBoardType;
    }
    if (typeof candidate === "string") {
      try {
        const parsed = JSON.parse(candidate);
        if (Array.isArray(parsed) && parsed.length === 9) return parsed as SudokuBoardType;
      } catch { /* ignore */ }
    }
  }
  return null;
}

function getSessionId(session: SessionRecord | null) {
  return toText(session?._id) || toText(session?.id) || toText(session?.sesionId);
}

function isSessionCompleted(session: SessionRecord | null) {
  const status = toText(session?.estado || session?.status).toUpperCase();
  return ["COMPLETADO", "FINALIZADO", "COMPLETED", "EXPIRADA"].includes(status);
}

function parseSessionDate(value: unknown): number | null {
  const raw = toText(value);
  if (!raw) return null;

  const withT = raw.includes(" ") ? raw.replace(" ", "T") : raw;
  const expanded = withT.replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
  const trimmed = expanded.replace(/\.(\d{3})\d+/, ".$1");

  const hasZone = /(?:[zZ]|[+-]\d{2}:\d{2})$/.test(trimmed);
  const isoNoZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
  const candidate = hasZone || !isoNoZone.test(trimmed) ? trimmed : `${trimmed}-05:00`;

  const parsed = new Date(candidate);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
}

function findFirstEditableCell(puzzle: SudokuBoardType, board: SudokuBoardType) {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (puzzle[row]?.[col] === 0 && board[row]?.[col] === 0) {
        return { row, col };
      }
    }
  }
  return null;
}

function checkIsSerieV2(game: Record<string, unknown> | null) {
  const config = toRecord(game?.configuracion) ?? toRecord(game?.config);
  return Number(config?.serieVersion) === 2 || String(game?.progressionMode || "").toUpperCase() === "ASCENDENTE";
}

function getTotalBoards(game: Record<string, unknown> | null) {
  const config = toRecord(game?.configuracion) ?? toRecord(game?.config);
  const fromConfig = Number(config?.numeroTableros ?? game?.boardCount);
  if (Number.isFinite(fromConfig) && fromConfig > 0) return fromConfig;
  const boards = game?.boards;
  if (Array.isArray(boards)) return boards.length;
  return 1;
}

function TournamentSudokuPageContent() {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useAppTheme();
  const paperTheme = usePaperTheme();
  const { isAuthenticated, accessToken } = useAuth();
  const { highlightEnabled: preferredHighlightEnabled } = useAppPreferences();

  const params = useLocalSearchParams<{ tournamentId?: string | string[] }>();
  const rawTournamentId = params.tournamentId;
  const tournamentId = Array.isArray(rawTournamentId)
    ? rawTournamentId[0] ?? ""
    : rawTournamentId ?? "";
  const normalizedTournamentId = String(tournamentId).trim();

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [errorCount, setErrorCount] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [session, setSession] = useState<SessionRecord | null>(null);
  const [gameRecord, setGameRecord] = useState<Record<string, unknown> | null>(null);
  const [tournament, setTournament] = useState<Record<string, unknown> | null>(null);

  const undoHistoryRef = useRef<UndoSnapshot[]>([]);
  const boardInitializedRef = useRef(false);
  const sessionStartRef = useRef<number | null>(null);

  const {
    puzzle,
    solution,
    board,
    notes,
    selectedCell,
    noteMode,
    highlightEnabled,
    cellErrors,
    status,
    statusOk,
    hydrateGame,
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
  } = useSudokuGame();

  const difficultyKey = getDifficultyKeyFromSession(session, gameRecord);
  const difficulty = getDifficultyByKey(difficultyKey);
  const sessionId = getSessionId(session);
  const isCompleted = isSessionCompleted(session) || completed;
  const isSerieV2 = checkIsSerieV2(gameRecord);
  const totalBoards = getTotalBoards(gameRecord);
  const currentBoardNumber =
    (Number.isFinite(Number(toRecord(session?.serieProgress)?.currentBoardIndex))
      ? Number(toRecord(session?.serieProgress)?.currentBoardIndex) + 1
      : 1);
  const controlsDisabled = isCompleted || submitting;

  const correctCounts = useMemo(
    () => (solution.length ? countCorrectByNumber(board, solution) : Array(10).fill(0)),
    [board, solution],
  );

  const editableCellCount = useMemo(() => {
    let count = 0;
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (puzzle[row]?.[col] === 0) count++;
      }
    }
    return count;
  }, [puzzle]);

  const resolvedCellCount = useMemo(() => {
    let count = 0;
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (puzzle[row]?.[col] === 0 && board[row]?.[col] === solution[row]?.[col]) {
          count++;
        }
      }
    }
    return count;
  }, [puzzle, board, solution]);

  const progressPercentage =
    editableCellCount > 0 ? Math.round((resolvedCellCount / editableCellCount) * 100) : 0;

  const tournamentName = toText(tournament?.nombre) || "Torneo Sudoku";

  useEffect(() => {
    navigation.setOptions({ title: tournamentName });
  }, [navigation, tournamentName]);

  useEffect(() => {
    if (isCompleted) return;

    const startedAt = sessionStartRef.current;
    const interval = setInterval(() => {
      if (startedAt) {
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
      } else {
        setElapsedSeconds((prev) => prev + 1);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isCompleted]);

  function captureUndoSnapshot(): UndoSnapshot | null {
    if (!board.length || !notes.length) return null;
    return {
      board: cloneBoard(board),
      notes: cloneNotes(notes),
      selectedCell: selectedCell ? { ...selectedCell } : null,
      cellErrors: { ...cellErrors },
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

  function popUndoSnapshot() {
    const nextHistory = undoHistoryRef.current.slice(0, -1);
    undoHistoryRef.current = nextHistory;
    setCanUndo(nextHistory.length > 0);
  }

  function applySessionData(
    sessionData: SessionRecord,
    gameData: Record<string, unknown> | null,
  ) {
    const seed = getSessionSeed(sessionData, gameData);
    const diffKey = getDifficultyKeyFromSession(sessionData, gameData);
    const diff = getDifficultyByKey(diffKey);
    const generated = generateSolution(seed);
    const puzzle = createPuzzle(generated, diff.holes, seed);

    const savedBoard = getInitialBoardFromSession(sessionData, gameData);
    const initialBoard =
      savedBoard && savedBoard.length === 9
        ? savedBoard
        : puzzle.map((row) => [...row]);

    if (!boardInitializedRef.current) {
      hydrateGame({
        puzzle,
        solution: generated,
        board: initialBoard,
        notes: createEmptyNotes(),
        selectedCell: findFirstEditableCell(puzzle, initialBoard),
        noteMode: false,
        highlightEnabled: preferredHighlightEnabled,
        cellErrors: {},
      });
      boardInitializedRef.current = true;
    }

    const parsedStart = parseSessionDate(sessionData?.fechaInicio);
    if (parsedStart) {
      sessionStartRef.current = parsedStart;
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - parsedStart) / 1000)));
    } else {
      sessionStartRef.current = Date.now();
      setElapsedSeconds(0);
    }
  }

  const loadTournamentSession = useCallback(async () => {
    if (!accessToken || !normalizedTournamentId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setPageError("");

    try {
      const payload = await apiClient.startTournamentSession(
        normalizedTournamentId,
        accessToken,
      );

      const sessionData =
        unwrapPayload(payload, ["session", "sesion"]) ?? (payload as SessionRecord);
      const gameData = unwrapPayload(payload, ["game", "juego"]);
      const tournamentData = unwrapPayload(payload, ["tournament", "torneo"]);

      setSession(sessionData);
      if (gameData) setGameRecord(gameData);
      if (tournamentData) setTournament(tournamentData);

      applySessionData(sessionData, gameData);
      setGameStatus("Sesion de torneo iniciada.", true);

      if (!tournamentData) {
        try {
          const tournamentPayload = await apiClient.getTournament(
            normalizedTournamentId,
            accessToken,
          );
          setTournament(
            unwrapPayload(tournamentPayload, ["tournament", "torneo"]) ??
            (tournamentPayload as TournamentRecord),
          );
        } catch {
          /* non-critical */
        }
      }
    } catch (error) {
      setPageError(
        error instanceof Error && error.message.trim()
          ? error.message
          : "No se pudo iniciar la sesion de torneo.",
      );
      setGameStatus("No se pudo iniciar la sesion.", false);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, normalizedTournamentId]);

  useEffect(() => {
    void loadTournamentSession();
  }, [loadTournamentSession]);

  function checkBoardComplete() {
    if (!puzzle.length || !board.length || !solution.length) return false;

    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (puzzle[row]?.[col] === 0 && board[row]?.[col] !== solution[row]?.[col]) {
          return false;
        }
      }
    }
    return true;
  }

  async function finalizeGame() {
    if (!accessToken || !normalizedTournamentId || !sessionId || submitting) return;

    setSubmitting(true);

    try {
      if (isSerieV2) {
        const payload = {
          action: "COMPLETE",
          errorCount,
          hintsUsed: 0,
          board: cloneBoard(board),
        };

        const response = await apiClient.advanceTournamentSeriesBoard(
          normalizedTournamentId,
          sessionId,
          payload,
          accessToken,
        ) as Record<string, unknown> | null;

        const nextSession = unwrapPayload(response, ["session", "sesion"]);
        const nextGame = unwrapPayload(response, ["game", "juego"]);

        if (nextSession) setSession(nextSession);
        if (nextGame) setGameRecord(nextGame);

        const completedOutcome = response?.completedOutcome ?? response?.outcome;
        if (completedOutcome) {
          setCompleted(true);
          const scoreValue = Number(response?.score ?? 0);
          setGameStatus(
            `Resultado registrado. Puntaje: ${scoreValue}`,
            true,
          );
        } else if (response?.nextBoardStarted) {
          const nextSeed = getSessionSeed(nextSession, nextGame);
          const nextDiffKey = getDifficultyKeyFromSession(nextSession, nextGame);
          const nextDiff = getDifficultyByKey(nextDiffKey);
          const nextSolution = generateSolution(nextSeed);
          const nextPuzzle = createPuzzle(nextSolution, nextDiff.holes, nextSeed);
          const nextBoard = nextPuzzle.map((row) => [...row]);

          hydrateGame({
            puzzle: nextPuzzle,
            solution: nextSolution,
            board: nextBoard,
            notes: createEmptyNotes(),
            selectedCell: findFirstEditableCell(nextPuzzle, nextBoard),
            noteMode: false,
            highlightEnabled: preferredHighlightEnabled,
            cellErrors: {},
          });

          undoHistoryRef.current = [];
          setCanUndo(false);
          setErrorCount(0);

          const parsedStart = parseSessionDate(nextSession?.fechaInicio);
          if (parsedStart) {
            sessionStartRef.current = parsedStart;
            setElapsedSeconds(Math.max(0, Math.floor((Date.now() - parsedStart) / 1000)));
          } else {
            sessionStartRef.current = Date.now();
            setElapsedSeconds(0);
          }

          setGameStatus("Reto completado. Siguiente reto cargado.", true);
        } else {
          setGameStatus("Reto completado correctamente.", true);
        }
      } else {
        await apiClient.finishTournamentSession(
          normalizedTournamentId,
          sessionId,
          {
            estado: "COMPLETADO",
            errorCount,
            hintsUsed: 0,
            board: cloneBoard(board),
          },
          accessToken,
        );
        setCompleted(true);
        setGameStatus("Resultado registrado correctamente.", true);
      }
    } catch (error) {
      Alert.alert(
        "Error al finalizar",
        error instanceof Error && error.message.trim()
          ? error.message
          : "No se pudo registrar el resultado.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function removeCandidateFromPeerNotes(
    notes: ReturnType<typeof createEmptyNotes>,
    row: number,
    col: number,
    num: number,
  ) {
    for (let currentCol = 0; currentCol < 9; currentCol++) {
      if (currentCol !== col) notes[row]?.[currentCol]?.delete(num);
    }
    for (let currentRow = 0; currentRow < 9; currentRow++) {
      if (currentRow !== row) notes[currentRow]?.[col]?.delete(num);
    }
    const startRow = Math.floor(row / 3) * 3;
    const startCol = Math.floor(col / 3) * 3;
    for (let currentRow = startRow; currentRow < startRow + 3; currentRow++) {
      for (let currentCol = startCol; currentCol < startCol + 3; currentCol++) {
        if (currentRow === row && currentCol === col) continue;
        notes[currentRow]?.[currentCol]?.delete(num);
      }
    }
  }

  function applyValue(num: number, asNote = false) {
    if (!selectedCell || controlsDisabled) return;

    if (asNote) {
      toggleSelectedNote(num);
      return;
    }

    const { row, col } = selectedCell;
    if (puzzle[row]?.[col] !== 0) return;

    const snapshot = captureUndoSnapshot();
    const isCorrect = solution[row]?.[col] === num;

    if (isCorrect) {
      const nextBoard = cloneBoard(board);
      nextBoard[row][col] = num;
      setBoard(nextBoard);
      clearCellError(row, col);
      pushUndoSnapshot(snapshot);

      if (noteMode) {
        const nextNotes = cloneNotes(notes);
        removeCandidateFromPeerNotes(nextNotes, row, col, num);
        setNotes(nextNotes);
      }

      if (checkBoardComplete()) {
        finalizeGame();
      }
    } else {
      markCellError(row, col, true);
      setErrorCount((prev) => prev + 1);
      pushUndoSnapshot(snapshot);
    }
  }

  function handleClearCell() {
    if (!selectedCell || controlsDisabled) return;
    const snapshot = captureUndoSnapshot();
    const didClear = clearSelectedCell();
    if (didClear) {
      pushUndoSnapshot(snapshot);
      clearCellError(selectedCell.row, selectedCell.col);
    }
  }

  function undoLastMove() {
    if (controlsDisabled) return;
    const previousSnapshot = undoHistoryRef.current[undoHistoryRef.current.length - 1];
    if (!previousSnapshot) {
      setCanUndo(false);
      setGameStatus("No hay movimientos para deshacer.");
      return;
    }
    popUndoSnapshot();
    setBoard(cloneBoard(previousSnapshot.board));
    setNotes(cloneNotes(previousSnapshot.notes));
    setSelectedCell(previousSnapshot.selectedCell ? { ...previousSnapshot.selectedCell } : null);
    setCellErrors({ ...previousSnapshot.cellErrors });
    setGameStatus("Movimiento deshecho.", true);
  }

  function handleHintUnavailable() {
    setGameStatus("Las pistas no estan disponibles en modo torneo.");
  }

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para jugar el torneo."
        subtitle="Crea tu cuenta o inicia sesion para continuar."
      />
    );
  }

  if (loading) {
    return (
      <View style={[styles.loadingScreen, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={[styles.loadingText, { color: theme.colors.onSurfaceVariant }]}>
          Preparando partida de torneo...
        </Text>
      </View>
    );
  }

  if (pageError && !boardInitializedRef.current) {
    return (
      <View style={[styles.errorScreen, { backgroundColor: theme.colors.background }]}>
        <View style={[styles.errorPanel, { backgroundColor: paperTheme.colors.elevation.level2 }]}>
          <Text style={[styles.errorTitle, { color: theme.colors.onSurface }]}>
            No pudimos iniciar esta partida
          </Text>
          <Text style={[styles.errorBody, { color: theme.colors.onSurfaceVariant }]}>
            {pageError}
          </Text>
          <Button mode="contained" onPress={() => void loadTournamentSession()}>
            Reintentar
          </Button>
          <Button mode="text" onPress={() => router.replace(buildTournamentDetailRoute(normalizedTournamentId))}>
            Volver al torneo
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <View style={styles.content}>
        <View style={styles.topRow}>
          <View style={styles.headerCopy}>
            <Text style={[styles.kicker, { color: theme.colors.primary }]}>Modo torneo</Text>
            <Text style={[styles.matchTitle, { color: theme.colors.onSurface }]}>
              {tournamentName}
            </Text>
            <Text style={[styles.modeCopy, { color: theme.colors.onSurfaceVariant }]}>
              Dificultad: {difficulty.label}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <Chip icon="timer-outline">{formatSudokuTime(elapsedSeconds)}</Chip>
          <Chip icon="alert-circle-outline">{errorCount}</Chip>
          {totalBoards > 1 ? (
            <Chip icon="view-grid-outline">
              Tablero {currentBoardNumber}/{totalBoards}
            </Chip>
          ) : null}
        </View>

        <SudokuBoard ariaLabel="Tablero Sudoku del torneo" />

        <SudokuControlsPanel
          noteMode={noteMode}
          highlightEnabled={highlightEnabled}
          hintCount={0}
          keypadDisabled={controlsDisabled}
          onUndo={undoLastMove}
          undoDisabled={controlsDisabled || !canUndo}
          clearDisabled={controlsDisabled}
          noteDisabled={controlsDisabled}
          highlightDisabled={controlsDisabled}
          hintDisabled
          onApplyValue={(num) => applyValue(num, noteMode)}
          onClearCell={handleClearCell}
          onHint={handleHintUnavailable}
          onToggleNoteMode={() => setNoteMode((current) => !current)}
          onToggleHighlight={() => setHighlightEnabled((current) => !current)}
          getNumberHidden={(num) => correctCounts[num] >= 9}
          getNumberDisabled={(num) => correctCounts[num] >= 9}
          getNumberCount={(num) => correctCounts[num] ?? 0}
        >
          {editableCellCount > 0 ? (
            <View style={styles.progressWrap}>
              <ProgressBar
                progress={progressPercentage / 100}
                color={theme.colors.primary}
                style={styles.progressBar}
              />
              <Text style={[styles.progressText, { color: theme.colors.onSurfaceVariant }]}>
                {resolvedCellCount}/{editableCellCount} celdas correctas ({progressPercentage}%)
              </Text>
            </View>
          ) : null}
        </SudokuControlsPanel>

        <Text style={[styles.status, { color: statusOk ? theme.colors.primary : theme.colors.onSurfaceVariant }]}>
          {submitting ? "Registrando resultado..." : status}
        </Text>

        <View style={styles.actionsRow}>
          <Button
            mode="text"
            onPress={() => router.replace(buildTournamentDetailRoute(normalizedTournamentId))}
            disabled={submitting}
          >
            Volver al torneo
          </Button>
          {isCompleted ? (
            <Button
              mode="contained"
              onPress={() => router.replace(buildTournamentDetailRoute(normalizedTournamentId))}
            >
              Ver resultado
            </Button>
          ) : null}
        </View>
      </View>

      <Portal>
        <Dialog visible={isCompleted && !pageError} onDismiss={() => setCompleted(false)}>
          <Dialog.Title>Resultado registrado</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Tu sesion de torneo ha sido registrada correctamente.
            </Text>
            {difficulty ? (
              <Text variant="bodySmall" style={{ marginTop: 8 }}>
                Tiempo oficial: {formatSudokuTime(elapsedSeconds)} | Errores: {errorCount}
              </Text>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => router.replace(buildTournamentDetailRoute(normalizedTournamentId))}>
              Volver al torneo
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

export default function TournamentSudokuPage() {
  return (
    <SudokuGameProvider errorMode="tracked">
      <TournamentSudokuPageContent />
    </SudokuGameProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    lineHeight: 22,
  },
  errorScreen: {
    flex: 1,
    padding: 16,
    justifyContent: "center",
  },
  errorPanel: {
    borderRadius: 28,
    padding: 22,
    gap: 12,
  },
  errorTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
  },
  errorBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  screen: {
    flex: 1,
  },
  content: {
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "800",
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
  matchTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
  },
  modeCopy: {
    fontSize: 14,
    lineHeight: 18,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    gap: 6,
  },
  progressWrap: {
    gap: 6,
  },
  progressBar: {
    borderRadius: 6,
  },
  progressText: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  status: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
});