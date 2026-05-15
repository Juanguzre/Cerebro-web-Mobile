import { useEffect, useRef, useState } from 'react'
import { cloneNotes, useSudokuGame } from '../context/SudokuGameContext.jsx'
import { useSudokuKeyboardControls } from './useSudokuKeyboardControls.js'
import { apiClient } from '../services/apiClient.js'
import {
  calculateProgress,
  clearNotesCell,
  cloneBoard,
  countCorrectByNumber,
  createEmptyNotes,
  createPuzzle,
  generateSolution,
  getDifficultyByKey,
  isBoardSolved,
} from '../lib/sudoku.js'

const UNDO_HISTORY_LIMIT = 200

function normalizeElapsedSeconds(value) {
  const normalized = Math.trunc(Number(value))
  return Number.isFinite(normalized) && normalized >= 0 ? normalized : 0
}

function parseTournamentSessionDate(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return 0
    return value >= 1e12 ? value : value * 1000
  }

  if (value instanceof Date) {
    const timestamp = value.getTime()
    return Number.isFinite(timestamp) ? timestamp : 0
  }

  const normalized = String(value || '').trim()
  if (!normalized) return 0

  const aspNetMatch = normalized.match(/^\/Date\((\d+)\)\/$/)
  if (aspNetMatch) {
    const timestamp = Number(aspNetMatch[1])
    return Number.isFinite(timestamp) ? timestamp : 0
  }

  if (/^\d+$/.test(normalized)) {
    const timestamp = Number(normalized)
    if (!Number.isFinite(timestamp) || timestamp <= 0) return 0
    return timestamp >= 1e12 ? timestamp : timestamp * 1000
  }

  const withTimeSeparator = normalized.includes(' ') ? normalized.replace(' ', 'T') : normalized
  const withExpandedTimezone = withTimeSeparator.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
  const trimmedFractions = withExpandedTimezone.replace(/\.(\d{3})\d+/, '.$1')
  const hasExplicitTimezone = /(?:[zZ]|[+-]\d{2}:\d{2})$/.test(trimmedFractions)
  const needsTimezone =
    !hasExplicitTimezone &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(trimmedFractions)

  const timestamp = Date.parse(needsTimezone ? `${trimmedFractions}-05:00` : trimmedFractions)
  return Number.isFinite(timestamp) ? timestamp : 0
}

function getElapsedSecondsFromSessionStart(session, referenceMs = Date.now()) {
  const startedAtMs = parseTournamentSessionDate(session?.fechaInicio)
  if (!startedAtMs) return null

  return normalizeElapsedSeconds(Math.floor((referenceMs - startedAtMs) / 1000))
}

function getElapsedSecondsFromSnapshot(snapshot, referenceMs = Date.now()) {
  if (!snapshot || typeof snapshot !== 'object') return null

  const baseElapsedSeconds = normalizeElapsedSeconds(snapshot.elapsedSeconds)
  const savedAtMs = Number(snapshot.savedAtMs)
  if (!Number.isFinite(savedAtMs) || savedAtMs <= 0) {
    return baseElapsedSeconds
  }

  const extraElapsedSeconds = normalizeElapsedSeconds(Math.floor((referenceMs - savedAtMs) / 1000))
  return baseElapsedSeconds + extraElapsedSeconds
}

function isSerieV2Game(game) {
  return Number(game?.serieVersion) === 2 && game?.progressionMode === 'ASCENDENTE'
}

function getSeriesProgress(session) {
  return session?.serieProgress && typeof session.serieProgress === 'object' ? session.serieProgress : null
}

function getSeriesProgressBoard(session, boardIndex) {
  const progress = getSeriesProgress(session)
  if (!progress || !Array.isArray(progress.boards)) return null
  return progress.boards[boardIndex] || null
}

function getSessionCurrentBoardIndex(session, totalBoards = 0) {
  const progress = getSeriesProgress(session)
  const configuredIndex = Number(progress?.currentBoardIndex)
  if (Number.isInteger(configuredIndex) && configuredIndex >= 0) {
    return configuredIndex
  }

  if (progress && Array.isArray(progress.boards)) {
    const firstPendingIndex = progress.boards.findIndex(
      (entry) => entry?.status === 'PENDIENTE' || entry?.status === 'EN_CURSO',
    )
    if (firstPendingIndex >= 0) {
      return firstPendingIndex
    }
  }

  return Math.max(0, Math.min(totalBoards - 1, 0))
}

function getElapsedSecondsFromSeriesBoard(progressBoard, referenceMs = Date.now()) {
  if (!progressBoard || typeof progressBoard !== 'object') return 0

  const baseElapsedSeconds = normalizeElapsedSeconds(progressBoard.elapsedSeconds)
  if (progressBoard.status !== 'EN_CURSO') {
    return baseElapsedSeconds
  }

  if (parseTournamentSessionDate(progressBoard.pausedAt)) {
    return baseElapsedSeconds
  }

  const startedAtMs = parseTournamentSessionDate(progressBoard.startedAt)
  if (!startedAtMs) {
    return baseElapsedSeconds
  }

  const computedElapsed = normalizeElapsedSeconds(Math.floor((referenceMs - startedAtMs) / 1000))
  return Math.max(baseElapsedSeconds, computedElapsed)
}

function isSeriesProgressBoardPaused(progressBoard) {
  return progressBoard?.status === 'EN_CURSO' && Boolean(parseTournamentSessionDate(progressBoard.pausedAt))
}

function noteViolatesCurrentBoard(board, row, col, num) {
  for (let currentCol = 0; currentCol < 9; currentCol += 1) {
    if (currentCol !== col && board[row][currentCol] === num) return 'ya existe en la fila'
  }

  for (let currentRow = 0; currentRow < 9; currentRow += 1) {
    if (currentRow !== row && board[currentRow][col] === num) return 'ya existe en la columna'
  }

  const startRow = Math.floor(row / 3) * 3
  const startCol = Math.floor(col / 3) * 3
  for (let currentRow = startRow; currentRow < startRow + 3; currentRow += 1) {
    for (let currentCol = startCol; currentCol < startCol + 3; currentCol += 1) {
      if (currentRow === row && currentCol === col) continue
      if (board[currentRow][currentCol] === num) return 'ya existe en el bloque 3x3'
    }
  }

  return null
}

function removeCandidateFromPeerNotes(notes, row, col, num) {
  for (let currentCol = 0; currentCol < 9; currentCol += 1) {
    if (currentCol !== col) notes[row][currentCol].delete(num)
  }

  for (let currentRow = 0; currentRow < 9; currentRow += 1) {
    if (currentRow !== row) notes[currentRow][col].delete(num)
  }

  const startRow = Math.floor(row / 3) * 3
  const startCol = Math.floor(col / 3) * 3
  for (let currentRow = startRow; currentRow < startRow + 3; currentRow += 1) {
    for (let currentCol = startCol; currentCol < startCol + 3; currentCol += 1) {
      if (currentRow === row && currentCol === col) continue
      notes[currentRow][currentCol].delete(num)
    }
  }
}

function revalidateAllNotes(puzzle, board, notes) {
  for (let row = 0; row < 9; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      if (puzzle[row][col] !== 0) continue
      for (const note of Array.from(notes[row][col])) {
        if (noteViolatesCurrentBoard(board, row, col, note)) {
          notes[row][col].delete(note)
        }
      }
    }
  }
}

function isValidBoardShape(board) {
  return (
    Array.isArray(board) &&
    board.length === 9 &&
    board.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 9 &&
        row.every((cell) => Number.isInteger(cell) && cell >= 0 && cell <= 9),
    )
  )
}

function serializeNotes(notes) {
  return notes.map((row) => row.map((cell) => Array.from(cell)))
}

function deserializeNotes(value) {
  if (!Array.isArray(value) || value.length !== 9) {
    return createEmptyNotes()
  }

  return value.map((row) =>
    Array.isArray(row) && row.length === 9
      ? row.map((cell) => new Set(Array.isArray(cell) ? cell.map((item) => Number(item)).filter((item) => item >= 1 && item <= 9) : []))
      : Array.from({ length: 9 }, () => new Set()),
  )
}

function getStorageKey(sessionId) {
  return `cerebro:tournament-session:${sessionId}`
}

function safeReadSnapshot(sessionId) {
  if (!sessionId || typeof window === 'undefined') return null

  try {
    const raw = window.localStorage.getItem(getStorageKey(sessionId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return parsed
  } catch {
    return null
  }
}

function clearSnapshot(sessionId) {
  if (!sessionId || typeof window === 'undefined') return
  window.localStorage.removeItem(getStorageKey(sessionId))
}

function buildSeriesBoards(game, session) {
  const progress = getSeriesProgress(session)
  const baseBoards =
    Array.isArray(game?.boards) && game.boards.length
      ? game.boards
      : [{ index: 1, seed: String(session?.seed || game?.seed || 1) }]

  return baseBoards.map((entry, index) => {
    const seed = String(entry?.seed || index + 1).trim() || String(index + 1)
    const boardDifficultyKey = String(entry?.difficultyKey || game?.difficultyKey || 'medio')
    const resolvedDifficulty = getDifficultyByKey(boardDifficultyKey)
    const holes = Number(entry?.holes || game?.holes || resolvedDifficulty?.holes || 40)
    const solution = generateSolution(seed)
    const puzzle = createPuzzle(solution, holes, seed)
    const progressBoard = progress?.boards?.[index] || null

    return {
      index,
      position: Number(entry?.index) || index + 1,
      seed,
      difficultyKey: boardDifficultyKey,
      difficultyLabel: String(entry?.difficultyLabel || resolvedDifficulty?.label || game?.difficultyLabel || 'Intermedio'),
      holes,
      puzzle,
      solution,
      board: cloneBoard(
        progressBoard?.status === 'COMPLETADO'
          ? solution
          : isValidBoardShape(progressBoard?.boardState)
            ? progressBoard.boardState
            : puzzle,
      ),
      notes: progressBoard?.notesState ? deserializeNotes(progressBoard.notesState) : createEmptyNotes(),
      solved: progressBoard?.status === 'COMPLETADO',
      status: String(progressBoard?.status || 'PENDIENTE'),
      score: Number(progressBoard?.score || 0),
      elapsedSeconds: normalizeElapsedSeconds(progressBoard?.elapsedSeconds),
    }
  })
}

function cloneSeriesBoardEntry(entry) {
  return {
    ...entry,
    puzzle: cloneBoard(entry.puzzle),
    solution: cloneBoard(entry.solution),
    board: cloneBoard(entry.board),
    notes: cloneNotes(entry.notes),
  }
}

export function useTournamentSudokuGame({ tournamentId, accessToken }) {
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [pageStatus, setPageStatus] = useState('')
  const [tournament, setTournament] = useState(null)
  const [session, setSession] = useState(null)
  const [game, setGame] = useState(null)
  const [errorCount, setErrorCount] = useState(0)
  const [completedOutcome, setCompletedOutcome] = useState(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [submissionRequested, setSubmissionRequested] = useState(false)
  const [seriesBoards, setSeriesBoards] = useState([])
  const [currentBoardIndex, setCurrentBoardIndex] = useState(0)
  const [seriesPrompt, setSeriesPrompt] = useState(null)
  const [pendingRequestKind, setPendingRequestKind] = useState(null)

  const finishInFlightRef = useRef(false)
  const autoSubmittedRef = useRef(false)
  const autoCompletedBoardRef = useRef('')
  const seriesBoardsRef = useRef([])
  const currentBoardIndexRef = useRef(0)
  const legacyBoardElapsedSecondsRef = useRef([])
  const legacyBoardErrorCountsRef = useRef([])
  const legacyCurrentBoardErrorCountRef = useRef(0)
  const undoHistoryRef = useRef([])
  const [canUndo, setCanUndo] = useState(false)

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
  } = useSudokuGame()

  function clearUndoHistory() {
    undoHistoryRef.current = []
    setCanUndo(false)
  }

  function captureUndoSnapshot() {
    if (!board.length || !notes.length) return null
    return {
      board: cloneBoard(board),
      notes: cloneNotes(notes),
      selectedCell: selectedCell ? { row: selectedCell.row, col: selectedCell.col } : null,
    }
  }

  function pushUndoSnapshot(snapshot) {
    if (!snapshot) return
    const nextHistory = [...undoHistoryRef.current, snapshot]
    if (nextHistory.length > UNDO_HISTORY_LIMIT) {
      nextHistory.splice(0, nextHistory.length - UNDO_HISTORY_LIMIT)
    }
    undoHistoryRef.current = nextHistory
    setCanUndo(nextHistory.length > 0)
  }

  function undoLastMove() {
    if (controlsDisabled) return

    const previousSnapshot = undoHistoryRef.current[undoHistoryRef.current.length - 1]
    if (!previousSnapshot) {
      setCanUndo(false)
      setStatus('No hay movimientos para deshacer.')
      return
    }

    const nextHistory = undoHistoryRef.current.slice(0, -1)
    undoHistoryRef.current = nextHistory
    setCanUndo(nextHistory.length > 0)

    setBoard(cloneBoard(previousSnapshot.board))
    setNotes(cloneNotes(previousSnapshot.notes))
    setSelectedCell(previousSnapshot.selectedCell ? { ...previousSnapshot.selectedCell } : null)
    setStatus('Movimiento deshecho.', true)
  }

  useEffect(() => {
    seriesBoardsRef.current = seriesBoards
  }, [seriesBoards])

  useEffect(() => {
    currentBoardIndexRef.current = currentBoardIndex
  }, [currentBoardIndex])

  function normalizeLegacyMetricArray(values, totalBoardsCount) {
    const safeLength = Math.max(0, Number(totalBoardsCount || 0))
    if (!Array.isArray(values)) {
      return Array.from({ length: safeLength }, () => 0)
    }

    return Array.from({ length: safeLength }, (_, index) =>
      normalizeElapsedSeconds(values[index]),
    )
  }

  function resetLegacyBoardMetrics(totalBoardsCount = 0) {
    legacyBoardElapsedSecondsRef.current = Array.from({ length: totalBoardsCount }, () => 0)
    legacyBoardErrorCountsRef.current = Array.from({ length: totalBoardsCount }, () => 0)
    legacyCurrentBoardErrorCountRef.current = 0
  }

  function buildLegacyMetricsPayload(totalBoardsCount = seriesBoardsRef.current.length) {
    return {
      boardElapsedSeconds: normalizeLegacyMetricArray(
        legacyBoardElapsedSecondsRef.current,
        totalBoardsCount,
      ),
      boardErrorCounts: normalizeLegacyMetricArray(
        legacyBoardErrorCountsRef.current,
        totalBoardsCount,
      ),
    }
  }

  function finalizeLegacyCurrentBoardMetrics(
    boardIndex,
    totalElapsedSeconds = elapsedSeconds,
    totalBoardsCount = seriesBoardsRef.current.length,
  ) {
    const nextBoardElapsedSeconds = normalizeLegacyMetricArray(
      legacyBoardElapsedSecondsRef.current,
      totalBoardsCount,
    )
    const nextBoardErrorCounts = normalizeLegacyMetricArray(
      legacyBoardErrorCountsRef.current,
      totalBoardsCount,
    )
    const previousBoardsElapsed = nextBoardElapsedSeconds
      .slice(0, Math.max(0, Number(boardIndex || 0)))
      .reduce((total, value) => total + normalizeElapsedSeconds(value), 0)

    nextBoardElapsedSeconds[boardIndex] = Math.max(
      0,
      normalizeElapsedSeconds(totalElapsedSeconds) - previousBoardsElapsed,
    )
    nextBoardErrorCounts[boardIndex] = normalizeElapsedSeconds(
      legacyCurrentBoardErrorCountRef.current,
    )

    legacyBoardElapsedSecondsRef.current = nextBoardElapsedSeconds
    legacyBoardErrorCountsRef.current = nextBoardErrorCounts
    legacyCurrentBoardErrorCountRef.current = 0

    return {
      boardElapsedSeconds: nextBoardElapsedSeconds,
      boardErrorCounts: nextBoardErrorCounts,
    }
  }

  const isCompleted = Boolean(completedOutcome)
  const isSeriesV2 = isSerieV2Game(game)
  const totalBoards = Number(game?.boardCount || seriesBoards.length || 0)
  const sessionCurrentBoardIndex = getSessionCurrentBoardIndex(session, totalBoards)
  const currentProgressBoard = getSeriesProgressBoard(session, sessionCurrentBoardIndex)
  const isPlayerPaused = isSeriesV2 && isSeriesProgressBoardPaused(currentProgressBoard)
  const controlsDisabled = loading || submissionRequested || isCompleted || isPlayerPaused

  function hydrateSeriesBoard(series, index, options = {}) {
    const target = series[index]
    if (!target) return

    clearUndoHistory()
    hydrateGame({
      puzzle: cloneBoard(target.puzzle),
      solution: cloneBoard(target.solution),
      board: cloneBoard(target.board),
      notes: cloneNotes(target.notes),
      selectedCell: null,
      noteMode: options.noteMode ?? noteMode,
      highlightEnabled: options.highlightEnabled ?? highlightEnabled,
      cellErrors: {},
    })
  }

  function getLiveSeriesBoards() {
    return seriesBoardsRef.current.map((entry, index) => {
      if (index !== currentBoardIndexRef.current) {
        return cloneSeriesBoardEntry(entry)
      }

      const liveBoard = isValidBoardShape(board) ? cloneBoard(board) : cloneBoard(entry.board)
      const liveNotes = cloneNotes(notes)

      return {
        ...entry,
        board: liveBoard,
        notes: liveNotes,
        solved: isBoardSolved(liveBoard, entry.solution),
      }
    })
  }

  function applySeriesSessionState(nextTournament, nextSession, nextGame, options = {}) {
    const nextSeriesBoards = buildSeriesBoards(nextGame, nextSession)
    const defaultBoardIndex = getSessionCurrentBoardIndex(nextSession, nextSeriesBoards.length)
    const displayBoardIndex =
      Number.isInteger(options.displayBoardIndex) &&
      options.displayBoardIndex >= 0 &&
      options.displayBoardIndex < nextSeriesBoards.length
        ? options.displayBoardIndex
        : defaultBoardIndex
    const progressBoard = getSeriesProgressBoard(nextSession, displayBoardIndex)

    setTournament(nextTournament)
    setSession(nextSession)
    setGame(nextGame)
    setSeriesBoards(nextSeriesBoards)
    setCurrentBoardIndex(displayBoardIndex)
    setErrorCount(Math.max(0, Number(progressBoard?.errorCount || 0)))
    setElapsedSeconds(getElapsedSecondsFromSeriesBoard(progressBoard))

    if (nextSeriesBoards[displayBoardIndex] && options.hydrate !== false) {
      hydrateSeriesBoard(nextSeriesBoards, displayBoardIndex, {
        noteMode: options.noteMode ?? noteMode,
        highlightEnabled: options.highlightEnabled ?? highlightEnabled,
      })
    }

    return {
      seriesBoards: nextSeriesBoards,
      displayBoardIndex,
      defaultBoardIndex,
      progressBoard,
    }
  }

  const currentSeriesBoard = seriesBoards[currentBoardIndex] || null
  const difficulty = getDifficultyByKey(currentSeriesBoard?.difficultyKey || game?.difficultyKey || 'medio')
  const timeLimitSeconds =
    isSeriesV2 || !Number.isFinite(Number(game?.timeLimitSeconds))
      ? null
      : Number(game.timeLimitSeconds)
  const timeRemainingSeconds =
    timeLimitSeconds === null ? null : Math.max(0, timeLimitSeconds - elapsedSeconds)

  async function loadTournamentSession() {
    if (!tournamentId || !accessToken) {
      setLoading(false)
      setPageError('Necesitas una sesión válida para jugar este torneo.')
      return
    }

    setLoading(true)
    setPageError('')
    setPageStatus('')
    setSubmissionRequested(false)
    setCompletedOutcome(null)
    setSeriesPrompt(null)
    setPendingRequestKind(null)
    autoSubmittedRef.current = false
    autoCompletedBoardRef.current = ''
    finishInFlightRef.current = false

    try {
      const payload = await apiClient.startTournamentSession(tournamentId, accessToken)
      const nextTournament = payload?.tournament || null
      const nextSession = payload?.session || null
      const nextGame = payload?.game || null

      if (!nextTournament || !nextSession || !nextGame) {
        throw new Error('La respuesta del backend no trajo la sesión del torneo.')
      }

      if (isSerieV2Game(nextGame)) {
        resetLegacyBoardMetrics()
        applySeriesSessionState(nextTournament, nextSession, nextGame)
        if (payload?.completedOutcome) {
          setCompletedOutcome(payload.completedOutcome)
        }
        setPageStatus(
          payload?.notice ||
            (payload?.completedOutcome
              ? 'La serie quedo cerrada y ya puedes revisar el resultado oficial.'
              : payload?.resumed
                ? 'Retomaste tu serie activa del torneo.'
                : 'Sesion de torneo iniciada. Resuelve el reto actual para seguir avanzando.'),
        )
        return
      }

      const baseSeriesBoards = buildSeriesBoards(nextGame, nextSession)
      const snapshot = safeReadSnapshot(nextSession._id)
      const snapshotBoards = Array.isArray(snapshot?.boards) ? snapshot.boards : []

      const restoredSeriesBoards = baseSeriesBoards.map((entry, index) => {
        const snapshotEntry = snapshotBoards[index]
        const restoredBoard = isValidBoardShape(snapshotEntry?.board) ? snapshotEntry.board : entry.board
        const restoredNotes = snapshotEntry?.notes ? deserializeNotes(snapshotEntry.notes) : entry.notes
        return {
          ...entry,
          board: restoredBoard,
          notes: restoredNotes,
          solved: isBoardSolved(restoredBoard, entry.solution),
        }
      })

      const snapshotCurrentBoardIndex = Number(snapshot?.currentBoardIndex)
      const firstPendingBoardIndex = restoredSeriesBoards.findIndex((entry) => !entry.solved)
      const resolvedCurrentBoardIndex =
        Number.isInteger(snapshotCurrentBoardIndex) &&
        snapshotCurrentBoardIndex >= 0 &&
        snapshotCurrentBoardIndex < restoredSeriesBoards.length &&
        restoredSeriesBoards[snapshotCurrentBoardIndex] &&
        !restoredSeriesBoards[snapshotCurrentBoardIndex].solved
          ? snapshotCurrentBoardIndex
          : firstPendingBoardIndex >= 0
            ? firstPendingBoardIndex
            : Math.max(0, restoredSeriesBoards.length - 1)
      const restoredErrorCount = Math.max(0, Number(snapshot?.errorCount || 0))
      const restoredNoteMode = snapshot?.noteMode === true
      const restoredHighlightEnabled = snapshot?.highlightEnabled !== false
      const restoredElapsedSeconds = Math.max(
        getElapsedSecondsFromSessionStart(nextSession) ?? 0,
        getElapsedSecondsFromSnapshot(snapshot) ?? 0,
      )
      legacyBoardElapsedSecondsRef.current = normalizeLegacyMetricArray(
        snapshot?.boardElapsedSeconds,
        restoredSeriesBoards.length,
      )
      legacyBoardErrorCountsRef.current = normalizeLegacyMetricArray(
        snapshot?.boardErrorCounts,
        restoredSeriesBoards.length,
      )
      legacyCurrentBoardErrorCountRef.current = normalizeElapsedSeconds(
        snapshot?.currentBoardErrorCount,
      )

      setTournament(nextTournament)
      setSession(nextSession)
      setGame(nextGame)
      setSeriesBoards(restoredSeriesBoards)
      setCurrentBoardIndex(resolvedCurrentBoardIndex)
      setErrorCount(restoredErrorCount)
      setElapsedSeconds(restoredElapsedSeconds)
      hydrateSeriesBoard(restoredSeriesBoards, resolvedCurrentBoardIndex, {
        noteMode: restoredNoteMode,
        highlightEnabled: restoredHighlightEnabled,
      })
      setPageStatus(
        payload?.resumed
          ? snapshot?.boards?.length
            ? 'Retomaste tu serie activa del torneo.'
            : 'Recuperamos tu sesión activa. La serie reinició desde su estado base porque no había progreso local guardado.'
          : 'Sesión de torneo iniciada. Completa toda la serie oficial antes de que se agote el tiempo.',
      )
      if (payload?.outcome === 'EXPIRADA') {
        setPageStatus(expiredSeriesMessage)
      }
    } catch (error) {
      setPageError(error.message || 'No se pudo iniciar la sesión del torneo.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTournamentSession()
  }, [accessToken, tournamentId])

  useEffect(() => {
    if (!seriesBoards.length || !board.length || !notes.length) return

    setSeriesBoards((current) =>
      current.map((entry, index) => {
        if (index !== currentBoardIndex) return entry

        const nextBoard = cloneBoard(board)
        const nextNotes = cloneNotes(notes)
        const solved = isBoardSolved(nextBoard, entry.solution)

        return {
          ...entry,
          board: nextBoard,
          notes: nextNotes,
          solved,
        }
      }),
    )
  }, [board, currentBoardIndex, notes, seriesBoards.length])

  useEffect(() => {
    if (!session?._id || !seriesBoards.length || isCompleted) return
    if (isSeriesV2) return

    const liveSeriesBoards = getLiveSeriesBoards()
    const payload = {
      currentBoardIndex,
      boards: liveSeriesBoards.map((entry) => ({
        board: entry.board,
        notes: serializeNotes(entry.notes),
        solved: entry.solved,
      })),
      boardElapsedSeconds: legacyBoardElapsedSecondsRef.current,
      boardErrorCounts: legacyBoardErrorCountsRef.current,
      currentBoardErrorCount: legacyCurrentBoardErrorCountRef.current,
      errorCount,
      elapsedSeconds,
      savedAtMs: Date.now(),
      noteMode,
      highlightEnabled,
    }

    window.localStorage.setItem(getStorageKey(session._id), JSON.stringify(payload))
  }, [
    board,
    currentBoardIndex,
    elapsedSeconds,
    errorCount,
    highlightEnabled,
    isCompleted,
    noteMode,
    notes,
    seriesBoards,
    session?._id,
    isSeriesV2,
  ])

  useEffect(() => {
    if (!session || isCompleted || submissionRequested) return undefined

    if (!isSeriesV2) {
      const interval = window.setInterval(() => {
        setElapsedSeconds((current) => current + 1)
      }, 1000)

      return () => window.clearInterval(interval)
    }

    const syncElapsedTime = () => {
      const progressBoard = getSeriesProgressBoard(session, currentBoardIndex)
      setElapsedSeconds(getElapsedSecondsFromSeriesBoard(progressBoard))
    }

    syncElapsedTime()
    if (isPlayerPaused) return undefined

    const interval = window.setInterval(syncElapsedTime, 1000)

    return () => window.clearInterval(interval)
  }, [currentBoardIndex, isCompleted, isPlayerPaused, isSeriesV2, session, submissionRequested])

  async function submitSeriesBoardAction(action, options = {}) {
    if (!accessToken || !tournamentId || !session?._id || finishInFlightRef.current || !isSeriesV2) {
      return null
    }

    finishInFlightRef.current = true
    setSubmissionRequested(true)
    setPendingRequestKind('ADVANCE')
    setPageError('')

    try {
      const requestPayload = {
        action,
        errorCount: options.errorCount ?? errorCount,
        hintsUsed: 0,
        ...(action === 'COMPLETE'
          ? { board: cloneBoard(options.boardOverride || board) }
          : {}),
        ...(action === 'PAUSE'
          ? {
              board: cloneBoard(options.boardOverride || board),
              notes: serializeNotes(options.notesOverride || notes),
            }
          : {}),
      }
      const response = await apiClient.advanceTournamentSeriesBoard(
        tournamentId,
        session._id,
        requestPayload,
        accessToken,
      )

      const nextTournament = response?.tournament || tournament
      const nextSession = response?.session || session
      const nextGame = response?.game || game
      const preservedBoardIndex =
        Number.isInteger(options.displayBoardIndexOverride) &&
        options.displayBoardIndexOverride >= 0
          ? options.displayBoardIndexOverride
          : null
      const nextBoardStarted = response?.nextBoardStarted === true
      const displayBoardIndex = nextBoardStarted
        ? undefined
        : preservedBoardIndex ?? currentBoardIndexRef.current

      applySeriesSessionState(nextTournament, nextSession, nextGame, {
        displayBoardIndex,
      })

      setSeriesPrompt(null)
      if (response?.completedOutcome) {
        setCompletedOutcome(response.completedOutcome)
      } else if (action === 'COMPLETE' && response?.nextBoardStarted !== true) {
        setSeriesPrompt({
          mode: 'CONTINUE_AFTER_COMPLETE',
          boardNumber: currentBoardIndexRef.current + 1,
          nextBoardNumber: Number(response?.nextBoardNumber) || null,
          boardScore: Number(response?.boardScore || 0),
          totalScore: Number(response?.totalScore || 0),
        })
      }

      if (nextBoardStarted) {
        autoCompletedBoardRef.current = ''
        setStatus('Nuevo reto cargado.', true)
      }

      setPageStatus(
        response?.notice ||
          (action === 'COMPLETE'
            ? 'Reto completado correctamente.'
            : action === 'START_NEXT'
              ? 'Continuas con el siguiente reto.'
              : action === 'PAUSE'
                ? 'Reto pausado.'
                : action === 'RESUME'
                  ? 'Reto reanudado.'
                  : 'Se avanzo al siguiente reto.'),
      )

      return response
    } catch (error) {
      setPageError(error.message || 'No se pudo registrar el avance del reto actual.')
      return null
    } finally {
      autoSubmittedRef.current = false
      finishInFlightRef.current = false
      setSubmissionRequested(false)
      setPendingRequestKind(null)
    }
  }

  async function startNextSeriesBoard() {
    if (!isSeriesV2) return null
    return submitSeriesBoardAction('START_NEXT')
  }

  async function skipCurrentSeriesBoard() {
    if (!isSeriesV2) return null
    return submitSeriesBoardAction('SKIP')
  }

  async function pauseTournamentGame() {
    if (!isSeriesV2 || isPlayerPaused || isCompleted || submissionRequested) return null
    setSeriesPrompt(null)
    return submitSeriesBoardAction('PAUSE')
  }

  async function resumeTournamentGame() {
    if (!isSeriesV2 || !isPlayerPaused || isCompleted || submissionRequested) return null
    return submitSeriesBoardAction('RESUME')
  }

  function requestNextSeriesBoard() {
    if (!isSeriesV2 || submissionRequested || isCompleted) return

    const activeBoard = seriesBoards[currentBoardIndex]
    if (!activeBoard) return

    if (activeBoard.solved) {
      setSeriesPrompt((current) =>
        current?.mode === 'CONTINUE_AFTER_COMPLETE'
          ? current
          : {
              mode: 'CONTINUE_AFTER_COMPLETE',
              boardNumber: currentBoardIndex + 1,
              nextBoardNumber: Number(session?.serieProgress?.boards?.[session?.serieProgress?.currentBoardIndex]?.index) || null,
              boardScore: Number(activeBoard.score || 0),
              totalScore: Number(session?.serieProgress?.accumulatedScore || 0),
            },
      )
      return
    }

    setSeriesPrompt({
      mode: 'CONFIRM_SKIP',
      boardNumber: currentBoardIndex + 1,
    })
  }

  async function finalizeGame(providedBoards, metricsOverride = null) {
    if (!accessToken || !tournamentId || !session?._id || finishInFlightRef.current) {
      return
    }

    finishInFlightRef.current = true
    setSubmissionRequested(true)
    setPageError('')

    const boardsToSend = (providedBoards || getLiveSeriesBoards()).map((entry) => cloneBoard(entry.board))
    const legacyMetrics = metricsOverride || buildLegacyMetricsPayload(boardsToSend.length)

    try {
      const payload = await apiClient.finishTournamentSession(
        tournamentId,
        session._id,
        {
          boards: boardsToSend,
          errorCount,
          hintsUsed: 0,
          boardElapsedSeconds: legacyMetrics.boardElapsedSeconds,
          boardErrorCounts: legacyMetrics.boardErrorCounts,
        },
        accessToken,
      )

      setCompletedOutcome(payload)
      setSession(payload?.session || session)
      if (Number.isFinite(Number(payload?.elapsedSeconds))) {
        setElapsedSeconds(normalizeElapsedSeconds(payload.elapsedSeconds))
      }
      clearSnapshot(session._id)
      const expiredSeriesMessage = `El tiempo del torneo se agotó y la serie quedó cerrada con puntaje ${payload?.score ?? 0}.`
      setPageStatus(
        payload?.outcome === 'EXPIRADA'
          ? 'El tiempo del torneo se agotó y la serie quedó cerrada.'
          : `Resultado registrado correctamente. Puntaje oficial: ${payload?.score ?? 0}.`,
      )
      if (payload?.outcome === 'EXPIRADA') {
        setPageStatus(expiredSeriesMessage)
      }
    } catch (error) {
      setPageError(error.message || 'No se pudo cerrar la partida del torneo.')
    } finally {
      finishInFlightRef.current = false
      setSubmissionRequested(false)
    }
  }

  useEffect(() => {
    if (!seriesBoards.length || !board.length || !solution.length || submissionRequested || isCompleted || isPlayerPaused) return
    if (!isBoardSolved(board, solution)) return

    if (isSeriesV2) {
      const solvedBoardKey = `${session?._id || 'session'}:${currentBoardIndex}:${currentSeriesBoard?.seed || 'seed'}`
      if (autoCompletedBoardRef.current === solvedBoardKey) return
      autoCompletedBoardRef.current = solvedBoardKey

      setSeriesBoards((current) =>
        current.map((entry, index) =>
          index === currentBoardIndex
            ? {
                ...entry,
                board: cloneBoard(board),
                notes: cloneNotes(notes),
                solved: true,
              }
            : entry,
        ),
      )

      void submitSeriesBoardAction('COMPLETE', {
        boardOverride: cloneBoard(board),
        displayBoardIndexOverride: currentBoardIndex,
      })
      return
    }

    const liveSeriesBoards = getLiveSeriesBoards().map((entry, index) =>
      index === currentBoardIndex
        ? {
            ...entry,
            board: cloneBoard(board),
            notes: cloneNotes(notes),
            solved: true,
          }
        : entry,
    )
    const nextPendingBoardIndex = liveSeriesBoards.findIndex((entry) => !entry.solved)

    setSeriesBoards(liveSeriesBoards)
    const legacyMetrics = finalizeLegacyCurrentBoardMetrics(
      currentBoardIndex,
      elapsedSeconds,
      liveSeriesBoards.length,
    )

    if (nextPendingBoardIndex === -1) {
      autoSubmittedRef.current = true
      void finalizeGame(liveSeriesBoards, legacyMetrics)
      return
    }

    setCurrentBoardIndex(nextPendingBoardIndex)
    hydrateSeriesBoard(liveSeriesBoards, nextPendingBoardIndex, {
      noteMode,
      highlightEnabled,
    })
    setPageStatus(
      `Tablero ${currentBoardIndex + 1} completado. Continua con el ${nextPendingBoardIndex + 1} de ${liveSeriesBoards.length}.`,
    )
  }, [
    board,
    currentBoardIndex,
    highlightEnabled,
    isCompleted,
    noteMode,
    notes,
    seriesBoards.length,
    solution,
    submissionRequested,
    isSeriesV2,
    isPlayerPaused,
    session?._id,
    currentSeriesBoard?.seed,
  ])

  useEffect(() => {
    if (isSeriesV2) {
      const boardTimeoutSeconds = Math.max(1, Number(game?.boardTimeoutSeconds) || 4 * 60 * 60)
      if (submissionRequested || isCompleted || isPlayerPaused) return
      if (elapsedSeconds <= boardTimeoutSeconds) return
      if (autoSubmittedRef.current) return
      autoSubmittedRef.current = true
      void submitSeriesBoardAction('TIMEOUT')
      return
    }

    if (timeLimitSeconds === null || submissionRequested || isCompleted) return
    if (elapsedSeconds <= timeLimitSeconds) return
    if (autoSubmittedRef.current) return
    autoSubmittedRef.current = true
    void finalizeGame()
  }, [elapsedSeconds, game?.boardTimeoutSeconds, isCompleted, isPlayerPaused, submissionRequested, timeLimitSeconds, isSeriesV2])

  function applyValue(num, asNote = false) {
    if (!selectedCell || controlsDisabled) return
    if (asNote) {
      const snapshot = captureUndoSnapshot()
      const updated = toggleSelectedNote(num)
      if (updated) {
        pushUndoSnapshot(snapshot)
      }
      return
    }

    const { row, col } = selectedCell

    if (puzzle[row][col] !== 0) {
      setStatus('No puedes modificar una celda fija.')
      return
    }

    const snapshot = captureUndoSnapshot()
    pushUndoSnapshot(snapshot)

    setBoard((currentBoard) => {
      const previousValue = currentBoard[row][col]
      const nextBoard = currentBoard.map((line) => [...line])
      nextBoard[row][col] = num

      setNotes((currentNotes) => {
        const nextNotes = cloneNotes(currentNotes)
        clearNotesCell(nextNotes, row, col)

        if (num === solution[row][col]) {
          removeCandidateFromPeerNotes(nextNotes, row, col, num)
          revalidateAllNotes(puzzle, nextBoard, nextNotes)
        }

        return nextNotes
      })

      if (num !== solution[row][col]) {
        if (previousValue !== num && !isSeriesV2) {
          legacyCurrentBoardErrorCountRef.current += 1
        }
        setErrorCount((current) => {
          const next = previousValue !== num ? current + 1 : current
          setStatus(`Numero incorrecto. Errores acumulados: ${next}.`)
          return next
        })
        return nextBoard
      }

      setStatus('Movimiento aplicado')
      return nextBoard
    })
  }

  function applyHint() {
    if (controlsDisabled) return
    setStatus('Este torneo no permite pistas.')
  }

  function handleClearCell() {
    if (!selectedCell || controlsDisabled) return false
    const snapshot = captureUndoSnapshot()
    const didClear = clearSelectedCell()
    if (didClear) {
      pushUndoSnapshot(snapshot)
    }
    return didClear
  }

  function handleClearNotes() {
    if (!selectedCell || controlsDisabled) return false

    const { row, col } = selectedCell
    if (puzzle[row]?.[col] !== 0) return false
    const hadNotes = notes[row]?.[col]?.size > 0

    const snapshot = captureUndoSnapshot()

    setNotes((currentNotes) => {
      const nextNotes = cloneNotes(currentNotes)
      clearNotesCell(nextNotes, row, col)
      return nextNotes
    })

    if (hadNotes) {
      pushUndoSnapshot(snapshot)
      setStatus('Notas eliminadas.')
    }
    return hadNotes
  }

  useSudokuKeyboardControls({
    board,
    puzzle,
    selectedCell,
    setSelectedCell,
    noteMode,
    isEnabled: !controlsDisabled,
    onUndo: undoLastMove,
    onToggleNoteMode: () => setNoteMode((current) => !current),
    onApplyValue: applyValue,
    onClearCell: handleClearCell,
    onClearNotes: handleClearNotes,
    setNotes,
    setStatus,
  })

  const completedBoardCount = isSeriesV2
    ? seriesBoards.reduce((total, entry) => total + (entry.status === 'COMPLETADO' ? 1 : 0), 0)
    : seriesBoards.reduce((total, entry, index) => {
        if (index === currentBoardIndex && board.length && solution.length) {
          return total + (isBoardSolved(board, solution) ? 1 : 0)
        }

        return total + (entry.solved ? 1 : 0)
      }, 0)
  const currentBoardNumber = totalBoards ? Math.min(currentBoardIndex + 1, totalBoards) : 0
  const accumulatedScore = Math.max(0, Number(session?.serieProgress?.accumulatedScore || 0))
  const hasPendingNextBoard =
    isSeriesV2 &&
    currentProgressBoard?.status === 'PENDIENTE' &&
    sessionCurrentBoardIndex !== currentBoardIndex
  const progress = puzzle.length ? calculateProgress(puzzle, board, solution) : { correct: 0, editable: 0, percentage: 0 }
  const correctCounts = solution.length ? countCorrectByNumber(board, solution) : Array(10).fill(0)

  return {
    tournament,
    session,
    game,
    difficulty,
    loading,
    pageError,
    pageStatus,
    status,
    statusOk,
    errorCount,
    elapsedSeconds,
    timeLimitSeconds,
    timeRemainingSeconds,
    progress,
    correctCounts,
    canUndo,
    noteMode,
    highlightEnabled,
    submissionRequested,
    completedOutcome,
    isCompleted,
    isPlayerPaused,
    controlsDisabled,
    currentBoardNumber,
    totalBoards,
    completedBoardCount,
    accumulatedScore,
    hasPendingNextBoard,
    isSeriesV2,
    seriesPrompt,
    pendingRequestKind,
    requestNextSeriesBoard,
    startNextSeriesBoard,
    skipCurrentSeriesBoard,
    pauseTournamentGame,
    resumeTournamentGame,
    setSeriesPrompt,
    currentBoardSeed: currentSeriesBoard?.seed || null,
    loadTournamentSession,
    applyValue,
    applyHint,
    undoLastMove,
    clearSelectedCell: handleClearCell,
    setNoteMode,
    setHighlightEnabled,
    finalizeGame,
  }
}
