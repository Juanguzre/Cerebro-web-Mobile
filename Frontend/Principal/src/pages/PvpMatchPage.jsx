import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import SudokuBoard from '../components/SudokuBoard.jsx'
import SudokuControlsPanel from '../components/SudokuControlsPanel.jsx'
import {
  SudokuGameProvider,
  cloneNotes,
  formatSudokuTime,
  noteViolatesCurrentBoard,
  useSudokuGame,
} from '../context/SudokuGameContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useSudokuKeyboardControls } from '../hooks/useSudokuKeyboardControls.js'
import { useLiveHeartbeat } from '../hooks/useLiveHeartbeat.js'
import { generatePvpBoard } from '../lib/pvpSudoku.js'
import {
  cloneBoard,
  clearNotesCell,
  countCorrectByNumber,
  createEmptyNotes,
  getDifficultyByKey,
  getHintLimit,
} from '../lib/sudoku.js'
import { apiClient } from '../services/apiClient.js'
import { createPvpRealtimeClient, PVP_REALTIME_EVENTS } from '../services/pvpRealtime.js'

const MATCH_FETCH_TIMEOUT_MS = 8000
const MOVE_QUEUE_FLUSH_DELAY_MS = 90
const UNDO_HISTORY_LIMIT = 200
const GAME_ID_PVP_SUDOKU = 'pvp-sudoku'

function findFirstEditableCell(puzzle, boardState) {
  for (let row = 0; row < 9; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      if (puzzle[row]?.[col] === 0 && boardState[row]?.[col] === 0) {
        return { row, col }
      }
    }
  }

  return null
}

function countEditableCells(puzzle) {
  return puzzle.reduce(
    (total, row) => total + row.reduce((rowTotal, value) => rowTotal + (value === 0 ? 1 : 0), 0),
    0,
  )
}

function countResolvedCells(puzzle, boardState, pendingLockedCells = null) {
  if (!Array.isArray(boardState) || !boardState.length) return 0

  return boardState.reduce(
    (total, row, rowIndex) =>
      total +
      row.reduce(
        (rowTotal, value, colIndex) => {
          const isEditableCell = puzzle[rowIndex]?.[colIndex] === 0
          const isConfirmed = value !== 0
          const isPendingCorrect = Boolean(pendingLockedCells?.[`${rowIndex}-${colIndex}`])
          return rowTotal + (isEditableCell && (isConfirmed || isPendingCorrect) ? 1 : 0)
        },
        0,
      ),
    0,
  )
}

function areBoardsEqual(left, right) {
  if (left === right) return true
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false

  for (let row = 0; row < left.length; row += 1) {
    const leftRow = left[row]
    const rightRow = right[row]
    if (!Array.isArray(leftRow) || !Array.isArray(rightRow) || leftRow.length !== rightRow.length) return false

    for (let col = 0; col < leftRow.length; col += 1) {
      if (leftRow[col] !== rightRow[col]) return false
    }
  }

  return true
}

function areNotesEqual(left, right) {
  if (left === right) return true
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false

  for (let row = 0; row < left.length; row += 1) {
    const leftRow = left[row]
    const rightRow = right[row]
    if (!Array.isArray(leftRow) || !Array.isArray(rightRow) || leftRow.length !== rightRow.length) return false

    for (let col = 0; col < leftRow.length; col += 1) {
      const leftCell = leftRow[col]
      const rightCell = rightRow[col]
      if (!(leftCell instanceof Set) || !(rightCell instanceof Set) || leftCell.size !== rightCell.size) return false

      for (const value of leftCell) {
        if (!rightCell.has(value)) return false
      }
    }
  }

  return true
}

function areSelectedCellsEqual(left, right) {
  if (left === right) return true
  if (!left || !right) return !left && !right
  return left.row === right.row && left.col === right.col
}

function areCellErrorsEqual(left, right) {
  if (left === right) return true

  const leftKeys = Object.keys(left || {}).sort()
  const rightKeys = Object.keys(right || {}).sort()
  if (leftKeys.length !== rightKeys.length) return false

  for (let index = 0; index < leftKeys.length; index += 1) {
    const leftKey = leftKeys[index]
    const rightKey = rightKeys[index]
    if (leftKey !== rightKey) return false
    if (Boolean(left[leftKey]) !== Boolean(right[rightKey])) return false
  }

  return true
}

function normalizeElapsedSeconds(value) {
  const normalized = Math.trunc(Number(value))
  return Number.isFinite(normalized) && normalized >= 0 ? normalized : 0
}

function normalizePvpMaxErrores(value) {
  if (value === undefined || value === null || value === '') return null
  const normalized = Math.trunc(Number(value))
  return Number.isFinite(normalized) && normalized >= 0 ? normalized : null
}

function parsePvpMatchDateMs(value) {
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

function getMatchElapsedSeconds(nextMatch, referenceMs = Date.now()) {
  const startedAtMs = parsePvpMatchDateMs(nextMatch?.fechaInicio)
  if (!startedAtMs) return null

  const endedAtMs = parsePvpMatchDateMs(nextMatch?.fechaFin)
  const shouldFreeze =
    nextMatch?.estado === 'FINISHED' || nextMatch?.estado === 'FORFEIT'
  const effectiveReferenceMs =
    shouldFreeze && endedAtMs ? endedAtMs : referenceMs

  return normalizeElapsedSeconds(Math.floor((effectiveReferenceMs - startedAtMs) / 1000))
}

function normalizePvpDurationSeconds(player, nextMatch, fallbackSeconds = 0) {
  const durationMs = Number(player?.durationMs)
  if (Number.isFinite(durationMs) && durationMs >= 0) {
    return normalizeElapsedSeconds(Math.round(durationMs / 1000))
  }

  const matchElapsed = getMatchElapsedSeconds(nextMatch)
  if (matchElapsed !== null) return matchElapsed

  return normalizeElapsedSeconds(fallbackSeconds)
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

function PvpMatchPageContent({
  confirmedBoard,
  onConfirmedBoardChange,
  pendingLockedCells,
  onPendingLockedCellsChange,
}) {
  const navigate = useNavigate()
  const { matchId } = useParams()
  const [searchParams] = useSearchParams()
  const { session, user } = useAuth()

  const [match, setMatch] = useState(null)
  const [loading, setLoading] = useState(true)
  const [pendingMoveCount, setPendingMoveCount] = useState(0)
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const [forfeiting, setForfeiting] = useState(false)
  const [errorCount, setErrorCount] = useState(0)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [redirectScheduled, setRedirectScheduled] = useState(false)
  const [winnerModalOpen, setWinnerModalOpen] = useState(false)
  const [canUndo, setCanUndo] = useState(false)
  const initializedBoardRef = useRef(false)
  const pollingInFlightRef = useRef(false)
  const selectedCellRef = useRef(null)
  const boardRef = useRef([])
  const notesRef = useRef([])
  const confirmedBoardRef = useRef([])
  const elapsedSecondsRef = useRef(0)
  const pendingLockedCellsRef = useRef({})
  const moveIdSequenceRef = useRef(0)
  const moveQueueRef = useRef([])
  const moveQueueFlushTimerRef = useRef(null)
  const moveProcessorInFlightRef = useRef(false)
  const opponentFinishedRef = useRef(false)
  const winnerModalShownRef = useRef(false)
  const pvpRankingBeforeMatchRef = useRef(null)
  const persistedPvpSessionKeysRef = useRef(new Set())
  const timerBaselineRef = useRef({
    syncedAtMs: Date.now(),
    elapsedSeconds: 0,
    startedAtMs: 0,
    finishedAtMs: 0,
  })
  const undoHistoryRef = useRef([])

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
    setStatus,
    clearSelectedCell,
    toggleSelectedNote,
    markCellError,
    clearCellError,
  } = useSudokuGame()

  const c1AccessToken = session?.c1AccessToken || ''
  const c2AccessToken = session?.c2AccessToken || ''
  const currentUserId = String(user?.sub || user?.id || '').trim()
  const currentUserDisplayName = String(user?.name || user?.email || 'Jugador').trim() || 'Jugador'
  const shouldAutoJoin = searchParams.get('join') === '1'
  const requestedInviteToken = searchParams.get('inviteToken') || ''
  const requestedTournamentId = searchParams.get('torneoId') || ''
  const requestedDifficultyKey = searchParams.get('difficultyKey') || ''
  const tournamentId = requestedTournamentId || match?.torneoId || ''
  const joinCode = tournamentId ? '' : String(match?.joinCode || requestedInviteToken || match?.inviteToken || '').trim()
  const difficultyKey = match?.difficultyKey || requestedDifficultyKey || ''
  const difficulty = difficultyKey ? getDifficultyByKey(difficultyKey) : null
  const hintLimit = difficulty ? getHintLimit(difficulty) : null

  useEffect(() => {
    selectedCellRef.current = selectedCell
  }, [selectedCell])

  useEffect(() => {
    boardRef.current = board
  }, [board])

  useEffect(() => {
    notesRef.current = notes
  }, [notes])

  useEffect(() => {
    confirmedBoardRef.current = confirmedBoard
  }, [confirmedBoard])

  useEffect(() => {
    elapsedSecondsRef.current = elapsedSeconds
  }, [elapsedSeconds])

  useEffect(() => {
    pendingLockedCellsRef.current = pendingLockedCells
  }, [pendingLockedCells])

  function clearUndoHistory() {
    undoHistoryRef.current = []
    setCanUndo(false)
  }

  function getElapsedFromBaseline(referenceMs = Date.now()) {
    const baseline = timerBaselineRef.current
    const shouldAdvance = baseline.startedAtMs > 0 && baseline.finishedAtMs === 0
    if (!shouldAdvance) return normalizeElapsedSeconds(baseline.elapsedSeconds)

    const extraElapsedSeconds = normalizeElapsedSeconds(
      Math.floor((referenceMs - baseline.syncedAtMs) / 1000),
    )
    return normalizeElapsedSeconds(baseline.elapsedSeconds + extraElapsedSeconds)
  }

  function syncElapsedTimer(nextMatch, referenceMs = Date.now()) {
    const nextState = String(nextMatch?.estado || '').trim()
    const nextStartedAtMs = parsePvpMatchDateMs(nextMatch?.fechaInicio)
    const nextFinishedAtMs = parsePvpMatchDateMs(nextMatch?.fechaFin)
    const currentStartedAtMs = Number(timerBaselineRef.current.startedAtMs) || 0
    const currentElapsedSeconds = getElapsedFromBaseline(referenceMs)
    const isActive = nextState === 'ACTIVE'
    const isResolved = nextState === 'FINISHED' || nextState === 'FORFEIT'

    let effectiveStartedAtMs = nextStartedAtMs
    if (isActive && currentStartedAtMs > 0) {
      if (!effectiveStartedAtMs) {
        effectiveStartedAtMs = currentStartedAtMs
      } else if (effectiveStartedAtMs > currentStartedAtMs + 1000) {
        effectiveStartedAtMs = currentStartedAtMs
      }
    }

    if (!effectiveStartedAtMs) {
      const nextElapsedSeconds = nextState === 'WAITING' ? 0 : currentElapsedSeconds
      timerBaselineRef.current = {
        syncedAtMs: referenceMs,
        elapsedSeconds: nextElapsedSeconds,
        startedAtMs: currentStartedAtMs,
        finishedAtMs: isResolved ? nextFinishedAtMs : 0,
      }
      if (elapsedSecondsRef.current !== nextElapsedSeconds) {
        setElapsedSeconds(nextElapsedSeconds)
      }
      return
    }

    const computedElapsedSeconds =
      getMatchElapsedSeconds(
        {
          ...nextMatch,
          fechaInicio: effectiveStartedAtMs,
        },
        referenceMs,
      ) ?? 0
    const nextElapsedSeconds = isActive
      ? Math.max(computedElapsedSeconds, currentElapsedSeconds)
      : computedElapsedSeconds

    timerBaselineRef.current = {
      syncedAtMs: referenceMs,
      elapsedSeconds: nextElapsedSeconds,
      startedAtMs: effectiveStartedAtMs,
      finishedAtMs: isResolved ? nextFinishedAtMs : 0,
    }

    if (elapsedSecondsRef.current !== nextElapsedSeconds) {
      setElapsedSeconds(nextElapsedSeconds)
    }
  }

  function buildCellKey(row, col) {
    return `${row}-${col}`
  }

  function isPendingLockedCell(row, col) {
    return Boolean(pendingLockedCellsRef.current[buildCellKey(row, col)])
  }

  function lockPendingCell(row, col) {
    const cellKey = buildCellKey(row, col)
    if (pendingLockedCellsRef.current[cellKey]) return

    const next = {
      ...pendingLockedCellsRef.current,
      [cellKey]: true,
    }
    pendingLockedCellsRef.current = next
    onPendingLockedCellsChange(next)
  }

  function unlockPendingCell(row, col) {
    const cellKey = buildCellKey(row, col)
    if (!pendingLockedCellsRef.current[cellKey]) return

    const next = { ...pendingLockedCellsRef.current }
    delete next[cellKey]
    pendingLockedCellsRef.current = next
    onPendingLockedCellsChange(next)
  }

  function hasQueuedMoveForCell(cellKey) {
    return moveQueueRef.current.some((queuedMove) => queuedMove.cellKey === cellKey)
  }

  function refreshPendingMoveCount() {
    const nextCount = moveQueueRef.current.length + (moveProcessorInFlightRef.current ? 1 : 0)
    setPendingMoveCount(nextCount)
  }

  function scheduleQueuedMovesProcessing() {
    if (moveProcessorInFlightRef.current || moveQueueFlushTimerRef.current !== null) return

    moveQueueFlushTimerRef.current = window.setTimeout(() => {
      moveQueueFlushTimerRef.current = null
      void processQueuedMoves()
    }, MOVE_QUEUE_FLUSH_DELAY_MS)
  }

  function discardQueuedMovesForCell(row, col) {
    const cellKey = buildCellKey(row, col)
    const removedMoves = moveQueueRef.current.filter((queuedMove) => queuedMove.cellKey === cellKey)
    if (!removedMoves.length) return false

    const nextQueue = moveQueueRef.current.filter((queuedMove) => queuedMove.cellKey !== cellKey)
    moveQueueRef.current = nextQueue
    if (removedMoves.some((queuedMove) => queuedMove.esCorrecta)) {
      unlockPendingCell(row, col)
    }
    refreshPendingMoveCount()
    return true
  }

  function restoreQueuedMovesForSnapshot(snapshot) {
    const queuedMoveIds = Array.isArray(snapshot?.queuedMoveIds) ? snapshot.queuedMoveIds : []
    const allowedMoveIds = new Set(queuedMoveIds)
    const removedMoves = moveQueueRef.current.filter((queuedMove) => !allowedMoveIds.has(queuedMove.id))
    if (!removedMoves.length) return

    moveQueueRef.current = moveQueueRef.current.filter((queuedMove) => allowedMoveIds.has(queuedMove.id))

    const removedCorrectCellKeys = new Set(
      removedMoves.filter((queuedMove) => queuedMove.esCorrecta).map((queuedMove) => queuedMove.cellKey),
    )

    for (const cellKey of removedCorrectCellKeys) {
      if (moveQueueRef.current.some((queuedMove) => queuedMove.cellKey === cellKey && queuedMove.esCorrecta)) {
        continue
      }

      const [row, col] = cellKey.split('-').map((value) => Number(value))
      if (Number.isInteger(row) && Number.isInteger(col)) {
        unlockPendingCell(row, col)
      }
    }

    refreshPendingMoveCount()
  }

  function updateLocalBoardCell(row, col, value) {
    setBoard((currentBoard) => {
      if (!currentBoard[row]?.length) return currentBoard
      if (currentBoard[row][col] === value) return currentBoard

      const nextBoard = currentBoard.map((line) => [...line])
      nextBoard[row][col] = value
      boardRef.current = nextBoard
      return nextBoard
    })
  }

  function captureUndoSnapshot() {
    if (!board.length || !puzzle.length) return null
    return {
      board: cloneBoard(board),
      notes: cloneNotes(notes),
      selectedCell: selectedCell ? { row: selectedCell.row, col: selectedCell.col } : null,
      cellErrors: { ...cellErrors },
      queuedMoveIds: moveQueueRef.current.map((queuedMove) => queuedMove.id),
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

  function sanitizeUndoSnapshot(snapshot) {
    if (!snapshot) return null

    const nextBoard = cloneBoard(snapshot.board)
    const nextNotes = cloneNotes(snapshot.notes)
    const nextCellErrors = { ...(snapshot.cellErrors || {}) }

    for (let row = 0; row < nextBoard.length; row += 1) {
      for (let col = 0; col < (nextBoard[row]?.length || 0); col += 1) {
        const cellKey = buildCellKey(row, col)
        const confirmedValue = confirmedBoardRef.current[row]?.[col] ?? 0

        if (confirmedValue !== 0) {
          nextBoard[row][col] = confirmedValue
          clearNotesCell(nextNotes, row, col)
          delete nextCellErrors[cellKey]
          continue
        }

        if (pendingLockedCellsRef.current[cellKey]) {
          nextBoard[row][col] = boardRef.current[row]?.[col] ?? 0
          clearNotesCell(nextNotes, row, col)
          delete nextCellErrors[cellKey]
        }
      }
    }

    return {
      ...snapshot,
      board: nextBoard,
      notes: nextNotes,
      cellErrors: nextCellErrors,
      queuedMoveIds: Array.isArray(snapshot.queuedMoveIds) ? [...snapshot.queuedMoveIds] : [],
      selectedCell: snapshot.selectedCell ? { ...snapshot.selectedCell } : null,
    }
  }

  function snapshotWouldChangeCurrentState(snapshot) {
    if (!snapshot) return false

    return (
      !areBoardsEqual(snapshot.board, boardRef.current) ||
      !areNotesEqual(snapshot.notes, notesRef.current) ||
      !areSelectedCellsEqual(snapshot.selectedCell, selectedCellRef.current) ||
      !areCellErrorsEqual(snapshot.cellErrors || {}, cellErrors)
    )
  }

  function restoreUndoSnapshot(snapshot) {
    if (!snapshot) return

    const nextBoard = cloneBoard(snapshot.board)
    const nextNotes = cloneNotes(snapshot.notes)
    const nextSelectedCell = snapshot.selectedCell ? { ...snapshot.selectedCell } : null
    const nextCellErrors = { ...(snapshot.cellErrors || {}) }

    boardRef.current = nextBoard
    notesRef.current = nextNotes
    selectedCellRef.current = nextSelectedCell

    setBoard(nextBoard)
    setNotes(nextNotes)
    setSelectedCell(nextSelectedCell)
    setCellErrors(nextCellErrors)
  }

  function undoLastMove() {
    if (!isActive || loading) return

    let nextHistory = undoHistoryRef.current.slice()
    let previousSnapshot = null

    while (nextHistory.length) {
      const candidateSnapshot = sanitizeUndoSnapshot(nextHistory[nextHistory.length - 1])
      nextHistory = nextHistory.slice(0, -1)

      if (!snapshotWouldChangeCurrentState(candidateSnapshot)) {
        continue
      }

      previousSnapshot = candidateSnapshot
      break
    }

    undoHistoryRef.current = nextHistory
    setCanUndo(nextHistory.length > 0)

    if (!previousSnapshot) {
      setCanUndo(false)
      setStatus('No hay movimientos para deshacer.')
      return
    }

    restoreQueuedMovesForSnapshot(previousSnapshot)
    restoreUndoSnapshot(previousSnapshot)
    setStatus('Movimiento deshecho.', true)
  }

  function updateLocalMyGame(mutator) {
    setMatch((current) => {
      if (!current?.myGame) return current
      return {
        ...current,
        myGame: mutator(current.myGame),
      }
    })
  }

  function scheduleHomeRedirect(message, delayMs = 300) {
    if (redirectScheduled) return
    setRedirectScheduled(true)
    setStatus(message, true)
    window.setTimeout(() => {
      navigate('/', { replace: true })
    }, delayMs)
  }

  function isAlreadyJoinedError(error) {
    const message = String(error?.message || '').toLowerCase()
    return message.includes('ya') && (message.includes('inscrito') || message.includes('registrado') || message.includes('unido'))
  }

  function isNotPlayerError(error) {
    const message = String(error?.message || '').toLowerCase()
    return message.includes('no eres jugador de este match')
  }

  async function ensureTournamentJoined(nextTournamentId) {
    if (!nextTournamentId) return

    const participants = await apiClient.getTournamentParticipants(nextTournamentId, c1AccessToken)
    const currentUserId = user?.sub || user?.id
    const alreadyJoined = (participants || []).some((participant) => participant?.usuarioId === currentUserId)
    if (alreadyJoined) return

    try {
      await apiClient.joinTournament(nextTournamentId, c1AccessToken)
      window.dispatchEvent(new Event('cerebro:tournaments-updated'))
    } catch (error) {
      if (!isAlreadyJoinedError(error)) throw error
    }
  }

  function applyMatchState(nextMatch, updateBoard = false) {
    setMatch(nextMatch)

    if ((!initializedBoardRef.current || updateBoard) && nextMatch?.myGame?.boardState?.length) {
      const matchDifficultyKey = nextMatch?.difficultyKey || requestedDifficultyKey || ''
      const generated = generatePvpBoard(nextMatch.seed, matchDifficultyKey)
      const nextBoard = nextMatch.myGame.boardState.map((row) => [...row])
      boardRef.current = nextBoard
      const currentSelectedCell = selectedCellRef.current
      const shouldKeepCurrentSelection =
        currentSelectedCell &&
        generated.puzzle[currentSelectedCell.row]?.[currentSelectedCell.col] === 0 &&
        nextBoard[currentSelectedCell.row]?.[currentSelectedCell.col] === 0
      onConfirmedBoardChange(nextBoard.map((row) => [...row]))
      hydrateGame({
        puzzle: generated.puzzle,
        solution: generated.solution,
        board: nextBoard,
        notes: createEmptyNotes(),
        selectedCell: shouldKeepCurrentSelection ? currentSelectedCell : findFirstEditableCell(generated.puzzle, nextBoard),
        noteMode: false,
        highlightEnabled: true,
        cellErrors: {},
      })
      clearUndoHistory()
      initializedBoardRef.current = true
    }

    if (typeof nextMatch?.myGame?.mistakes === 'number') {
      setErrorCount(nextMatch.myGame.mistakes)
    }
  }

  async function fetchMatch({ updateBoard = false, signal } = {}) {
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => {
      controller.abort()
    }, MATCH_FETCH_TIMEOUT_MS)

    function relayAbort() {
      controller.abort()
    }

    if (signal) {
      if (signal.aborted) {
        relayAbort()
      } else {
        signal.addEventListener('abort', relayAbort, { once: true })
      }
    }

    try {
      const nextMatch = await apiClient.getPvpMatch(matchId, c2AccessToken, controller.signal)
      applyMatchState(nextMatch, updateBoard)
      return nextMatch
    } finally {
      window.clearTimeout(timeoutId)
      if (signal) {
        signal.removeEventListener('abort', relayAbort)
      }
    }
  }

  async function syncMatchState(options = {}) {
    if (pollingInFlightRef.current) return null

    pollingInFlightRef.current = true
    try {
      return await fetchMatch(options)
    } finally {
      pollingInFlightRef.current = false
    }
  }

  async function processQueuedMoves() {
    if (moveProcessorInFlightRef.current) return
    if (moveQueueFlushTimerRef.current !== null) {
      window.clearTimeout(moveQueueFlushTimerRef.current)
      moveQueueFlushTimerRef.current = null
    }

    moveProcessorInFlightRef.current = true
    refreshPendingMoveCount()

    try {
      while (moveQueueRef.current.length) {
        const nextMove = moveQueueRef.current.shift()
        refreshPendingMoveCount()

        if (!nextMove) continue
        const batchedMoves = [nextMove]
        while (moveQueueRef.current[0]?.cellKey === nextMove.cellKey) {
          const queuedSiblingMove = moveQueueRef.current.shift()
          if (queuedSiblingMove) {
            batchedMoves.push(queuedSiblingMove)
          }
        }
        refreshPendingMoveCount()
        const finalQueuedMove = batchedMoves[batchedMoves.length - 1]
        const attemptValues = batchedMoves.map((queuedMove) => queuedMove.value)

        if (confirmedBoardRef.current[nextMove.row]?.[nextMove.col] !== 0) {
          unlockPendingCell(nextMove.row, nextMove.col)
          continue
        }

        try {
          const result = await apiClient.makePvpMove(
            matchId,
            {
              row: nextMove.row,
              col: nextMove.col,
              value: finalQueuedMove.value,
              esCorrecta: finalQueuedMove.esCorrecta,
              attemptValues,
            },
            c2AccessToken,
          )

          updateLocalMyGame((currentMyGame) => ({
            ...currentMyGame,
            score: typeof result?.myScore === 'number' ? result.myScore : currentMyGame.score ?? 0,
            mistakes: typeof result?.myMistakes === 'number' ? result.myMistakes : currentMyGame.mistakes ?? 0,
          }))

          if (typeof result?.myMistakes === 'number') {
            setErrorCount(result.myMistakes)
          }

          if (result?.esCorrecta) {
            discardQueuedMovesForCell(nextMove.row, nextMove.col)
            updateLocalBoardCell(nextMove.row, nextMove.col, finalQueuedMove.value)
            const nextConfirmedBoard = confirmedBoardRef.current.map((line) => [...line])
            if (nextConfirmedBoard[nextMove.row]) {
              nextConfirmedBoard[nextMove.row][nextMove.col] = finalQueuedMove.value
              confirmedBoardRef.current = nextConfirmedBoard
              onConfirmedBoardChange(nextConfirmedBoard)
            }
            clearCellError(nextMove.row, nextMove.col)
            unlockPendingCell(nextMove.row, nextMove.col)
          } else {
            unlockPendingCell(nextMove.row, nextMove.col)
            const currentValue = boardRef.current[nextMove.row]?.[nextMove.col] ?? 0
            if (currentValue === finalQueuedMove.value && !hasQueuedMoveForCell(nextMove.cellKey)) {
              markCellError(nextMove.row, nextMove.col, true)
            }
          }

          if (result?.matchTerminado) {
            const endedByMistakeLimit = result?.endedReason === 'mistake_limit'
            setMatch((current) =>
              current
                ? {
                    ...current,
                    estado: 'FINISHED',
                    ganadorId: result?.ganadorId || current.ganadorId,
                    endedReason: result?.endedReason || current.endedReason,
                    maxErrores: result?.maxErrores ?? current.maxErrores,
                  }
                : current,
            )
            setStatus(
              endedByMistakeLimit
                ? result?.ganadorId && myGame?.playerId && result.ganadorId === myGame.playerId
                  ? 'Tu rival supero el limite de errores. Ganaste la partida.'
                  : `Superaste el limite de ${result?.maxErrores ?? 'errores'} permitido.`
                : result?.ganadorId && myGame?.playerId && result.ganadorId === myGame.playerId
                  ? 'Completaste tu tablero primero.'
                  : 'La partida termino.',
              Boolean(result?.ganadorId && myGame?.playerId && result.ganadorId === myGame.playerId),
            )
            void syncMatchState().catch((syncError) => {
              console.warn('No se pudo sincronizar el estado final del match:', syncError)
            })
            moveQueueRef.current = []
            pendingLockedCellsRef.current = {}
            onPendingLockedCellsChange({})
            refreshPendingMoveCount()
            break
          } else if (moveQueueRef.current.length === 0) {
            setStatus(result?.esCorrecta ? 'Movimiento correcto.' : 'Movimiento incorrecto.', Boolean(result?.esCorrecta))
          }
        } catch (error) {
          const currentValue = boardRef.current[nextMove.row]?.[nextMove.col] ?? 0
          const cellLocked = confirmedBoardRef.current[nextMove.row]?.[nextMove.col] !== 0
          const staleReplacementQueued = hasQueuedMoveForCell(nextMove.cellKey)

          unlockPendingCell(nextMove.row, nextMove.col)

          if (!cellLocked && !staleReplacementQueued && currentValue === finalQueuedMove.value) {
            updateLocalBoardCell(nextMove.row, nextMove.col, nextMove.previousValue)
            clearCellError(nextMove.row, nextMove.col)
          }

          const errorMessage = error?.message || 'No se pudo registrar la jugada.'
          setStatus(errorMessage)

          if (
            /no eres jugador|ya fue resuelta|no esta activo|terminaste tu partida|segundo jugador/i.test(
              String(errorMessage),
            )
          ) {
            void syncMatchState().catch(() => {})
          }
        }
      }
    } finally {
      moveProcessorInFlightRef.current = false
      refreshPendingMoveCount()
      if (moveQueueRef.current.length) {
        scheduleQueuedMovesProcessing()
      }
    }
  }

  function enqueueMove(move) {
    const nextMove = {
      ...move,
      id: `move-${matchId}-${moveIdSequenceRef.current + 1}`,
    }
    moveIdSequenceRef.current += 1
    moveQueueRef.current.push(nextMove)
    refreshPendingMoveCount()
    scheduleQueuedMovesProcessing()
  }

  useEffect(() => {
    let mounted = true
    const controller = new AbortController()

    async function init() {
      if (!c2AccessToken) return
      if (shouldAutoJoin && !requestedInviteToken && !requestedTournamentId) {
        if (mounted) {
          setLoading(false)
          setStatus('Este enlace de invitaciÃ³n no es vÃ¡lido.')
        }
        return
      }

      try {
        setLoading(true)
        if (shouldAutoJoin) {
          if (requestedTournamentId) {
            if (!c1AccessToken) {
              throw new Error('No hay sesiÃ³n principal disponible para unirse a este match.')
            }
            await ensureTournamentJoined(requestedTournamentId)
            await apiClient.joinPvpMatch(
              matchId,
              { tokenC1: c1AccessToken, displayName: currentUserDisplayName },
              c2AccessToken,
            )
          } else {
            await apiClient.joinPvpMatch(
              matchId,
              { inviteToken: requestedInviteToken, displayName: currentUserDisplayName },
              c2AccessToken,
            )
          }
          if (mounted) setStatus('Rival unido. Preparando partida...', true)
        }

        const nextMatch = await fetchMatch({ updateBoard: true, signal: controller.signal })
        if (!mounted) return

        if (nextMatch.estado === 'WAITING') {
          setStatus('Partida creada. Comparte el enlace y espera al rival.', true)
        } else if (nextMatch.estado === 'ACTIVE') {
          setStatus('Partida activa. Ya puedes comenzar a jugar.', true)
        }
      } catch (error) {
        if (!mounted || error?.name === 'AbortError') return
        if (shouldAutoJoin && requestedTournamentId && isNotPlayerError(error)) {
          try {
            await ensureTournamentJoined(requestedTournamentId)
            await apiClient.joinPvpMatch(
              matchId,
              { tokenC1: c1AccessToken, displayName: currentUserDisplayName },
              c2AccessToken,
            )
            const joinedMatch = await fetchMatch({ updateBoard: true, signal: controller.signal })
            if (!mounted) return
            setStatus(
              joinedMatch.estado === 'ACTIVE'
                ? 'Partida activa. Ya puedes comenzar a jugar.'
                : 'Rival unido. Preparando partida...',
              true,
            )
            return
          } catch (joinError) {
            if (!mounted || joinError?.name === 'AbortError') return
            setStatus(joinError.message || 'No se pudo unir al match.')
            return
          }
        }

        setStatus(error.message || 'No se pudo cargar la partida.')
      } finally {
        if (mounted) setLoading(false)
      }
    }

    init()

    return () => {
      mounted = false
      controller.abort()
    }
  }, [c1AccessToken, c2AccessToken, currentUserDisplayName, matchId, requestedInviteToken, requestedTournamentId, shouldAutoJoin])

  useEffect(() => {
    if (!matchId || !c2AccessToken) return undefined

    const socket = createPvpRealtimeClient(c2AccessToken)

    function matchesCurrentMatch(payload = {}) {
      return String(payload?.matchId || '') === String(matchId)
    }

    function refreshFromRealtime(statusMessage) {
      const nextStatusMessage =
        typeof statusMessage === 'function' ? statusMessage() : statusMessage
      if (nextStatusMessage) {
        setStatus(nextStatusMessage, true)
      }

      syncMatchState().catch((error) => {
        console.warn('No se pudo sincronizar el match despues de un evento en tiempo real:', error)
      })
    }

    function handleMatchStarted(payload = {}) {
      if (!matchesCurrentMatch(payload)) return

      setMatch((current) => {
        if (!current) return current

        const nextPlayerIds = Array.isArray(payload?.jugadores)
          ? payload.jugadores.map((playerId) => String(playerId || '').trim()).filter(Boolean)
          : []
        const myPlayerId = String(current.myGame?.playerId || currentUserId || '').trim()
        const opponentPlayerId =
          nextPlayerIds.find((playerId) => playerId && playerId !== myPlayerId) ||
          current.opponent?.playerId ||
          current.jugador2Id ||
          null
        const startedAt =
          String(payload?.startedAt || current.fechaInicio || '').trim() || new Date().toISOString()

        return {
          ...current,
          estado: 'ACTIVE',
          fechaInicio: startedAt,
          jugador2Id: opponentPlayerId,
        }
      })

      refreshFromRealtime('Rival unido. La partida esta lista.')
    }

    function handlePlayerFinished(payload = {}) {
      if (!matchesCurrentMatch(payload) || payload?.playerId === currentUserId) return
      refreshFromRealtime('Tu rival termino su tablero.')
    }

    function handleMatchFinished(payload = {}) {
      if (!matchesCurrentMatch(payload)) return
      setMatch((current) => {
        if (!current) return current
        return {
          ...current,
          estado: 'FINISHED',
          ganadorId: String(payload?.ganadorId || '').trim() || current.ganadorId,
          endedReason: payload?.endedReason || current.endedReason,
          maxErrores: payload?.maxErrores ?? current.maxErrores,
        }
      })
      refreshFromRealtime()
    }

    function handleMatchForfeit(payload = {}) {
      if (!matchesCurrentMatch(payload)) return
      setMatch((current) => {
        if (!current) return current

        const myPlayerId = current.myGame?.playerId || currentUserId
        const winnerId = String(payload?.ganadorId || '').trim() || current.ganadorId || null
        const winnerDisplayName =
          winnerId && winnerId === myPlayerId
            ? current.myDisplayName || currentUserDisplayName || 'Jugador'
            : current.opponent?.displayName || current.winnerDisplayName || 'Rival'

        return {
          ...current,
          estado: 'FORFEIT',
          ganadorId: winnerId,
          winnerDisplayName,
        }
      })

      refreshFromRealtime(
        payload?.playerId === currentUserId
          ? 'Abandonaste la partida. Cerrando match...'
          : 'Tu rival abandono la partida. Cerrando match...',
      )
    }

    function handleConnect() {
      setRealtimeConnected(true)
      syncMatchState().catch((error) => {
        console.warn('No se pudo sincronizar el match al conectar tiempo real:', error)
      })
    }

    function handleDisconnect() {
      setRealtimeConnected(false)
    }

    function handleConnectError(error) {
      setRealtimeConnected(false)
      console.warn('No se pudo conectar el canal PvP en tiempo real:', error)
    }

    socket.on('connect', handleConnect)
    socket.on('disconnect', handleDisconnect)
    socket.on(PVP_REALTIME_EVENTS.MATCH_STARTED, handleMatchStarted)
    socket.on(PVP_REALTIME_EVENTS.PLAYER_FINISHED, handlePlayerFinished)
    socket.on(PVP_REALTIME_EVENTS.MATCH_FINISHED, handleMatchFinished)
    socket.on(PVP_REALTIME_EVENTS.MATCH_FORFEIT, handleMatchForfeit)
    socket.on('connect_error', handleConnectError)
    socket.connect()

    return () => {
      socket.off('connect', handleConnect)
      socket.off('disconnect', handleDisconnect)
      socket.off(PVP_REALTIME_EVENTS.MATCH_STARTED, handleMatchStarted)
      socket.off(PVP_REALTIME_EVENTS.PLAYER_FINISHED, handlePlayerFinished)
      socket.off(PVP_REALTIME_EVENTS.MATCH_FINISHED, handleMatchFinished)
      socket.off(PVP_REALTIME_EVENTS.MATCH_FORFEIT, handleMatchForfeit)
      socket.off('connect_error', handleConnectError)
      socket.disconnect()
    }
  }, [c2AccessToken, currentUserId, matchId])

  useEffect(() => {
    if (!matchId || !c2AccessToken) return undefined

    const shouldPollForSafety = !realtimeConnected || match?.estado === 'WAITING'
    if (!shouldPollForSafety) return undefined

    const intervalMs = match?.estado === 'WAITING' ? 1000 : 3000
    const interval = window.setInterval(() => {
      syncMatchState().catch(() => {})
    }, intervalMs)

    return () => window.clearInterval(interval)
  }, [c2AccessToken, match?.estado, matchId, realtimeConnected])

  useEffect(() => {
    if (!matchId || !c2AccessToken) return undefined

    function refetchOnResume() {
      if (document.visibilityState === 'hidden') return

      syncMatchState().catch(() => {})
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        refetchOnResume()
      }
    }

    window.addEventListener('focus', refetchOnResume)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('focus', refetchOnResume)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [c2AccessToken, matchId])

  useEffect(() => {
    syncElapsedTimer(match)
  }, [match?.estado, match?.fechaInicio, match?.fechaFin, matchId])

  useEffect(() => {
    if (match?.estado !== 'ACTIVE') return undefined

    const interval = window.setInterval(() => {
      const now = Date.now()
      const extraElapsedSeconds = normalizeElapsedSeconds(
        Math.floor((now - timerBaselineRef.current.syncedAtMs) / 1000),
      )
      setElapsedSeconds(timerBaselineRef.current.elapsedSeconds + extraElapsedSeconds)
    }, 1000)

    return () => window.clearInterval(interval)
  }, [match?.estado, matchId])

  const myGame = match?.myGame || null
  const opponent = match?.opponent || null
  const myDisplayName = String(match?.myDisplayName || currentUserDisplayName || 'Jugador').trim() || 'Jugador'
  const opponentDisplayName = String(opponent?.displayName || 'Rival').trim() || 'Rival'
  const winnerIsMyGame = Boolean(match?.ganadorId && myGame?.playerId && match.ganadorId === myGame.playerId)
  const winnerDisplayName =
    String(match?.winnerDisplayName || (winnerIsMyGame ? myDisplayName : opponentDisplayName) || 'Jugador').trim() ||
    'Jugador'
  const iAmWinner = winnerIsMyGame
  const isWaiting = match?.estado === 'WAITING'
  const isActive = match?.estado === 'ACTIVE'
  const isFinished = match?.estado === 'FINISHED'
  const isForfeit = match?.estado === 'FORFEIT'
  const hasResolvedOutcome = isFinished || isForfeit
  const maxErrores = normalizePvpMaxErrores(match?.maxErrores)
  const myMistakes = Number(myGame?.mistakes ?? errorCount)
  const opponentMistakes = Number(opponent?.mistakes ?? 0)
  const iExceededMistakeLimit =
    maxErrores !== null &&
    Number.isFinite(myMistakes) &&
    myMistakes > maxErrores &&
    match?.ganadorId !== myGame?.playerId
  const opponentExceededMistakeLimit =
    maxErrores !== null &&
    Number.isFinite(opponentMistakes) &&
    opponentMistakes > maxErrores &&
    match?.ganadorId !== opponent?.playerId
  const endedByMistakeLimit =
    match?.endedReason === 'mistake_limit' ||
    (isFinished && (iExceededMistakeLimit || opponentExceededMistakeLimit))
  const mistakeLimitLabel =
    maxErrores !== null ? `${errorCount}/${maxErrores}` : String(errorCount)

  useLiveHeartbeat(
    {
      mode: isWaiting ? 'pvp_lobby' : 'pvp',
      difficulty: difficulty?.label || '',
      state: loading ? 'loading' : String(match?.estado || (shouldAutoJoin ? 'joining' : 'waiting')).toLowerCase(),
      matchId,
      tournamentId,
    },
    { enabled: Boolean(c2AccessToken) },
  )

  useEffect(() => {
    winnerModalShownRef.current = false
    pvpRankingBeforeMatchRef.current = null
    setWinnerModalOpen(false)
    moveQueueRef.current = []
    if (moveQueueFlushTimerRef.current !== null) {
      window.clearTimeout(moveQueueFlushTimerRef.current)
      moveQueueFlushTimerRef.current = null
    }
    moveProcessorInFlightRef.current = false
    pendingLockedCellsRef.current = {}
    setPendingMoveCount(0)
    onPendingLockedCellsChange({})
    clearUndoHistory()
  }, [matchId, onPendingLockedCellsChange])

  useEffect(() => {
    if (!matchId || !c2AccessToken || match?.estado !== 'ACTIVE') return
    if (pvpRankingBeforeMatchRef.current?.matchId === matchId) return

    let cancelled = false
    apiClient
      .getMyPvpRanking(c2AccessToken)
      .then((ranking) => {
        if (cancelled) return
        const elo = Number(ranking?.elo)
        pvpRankingBeforeMatchRef.current = {
          matchId,
          elo: Number.isFinite(elo) ? elo : null,
        }
      })
      .catch((error) => {
        if (cancelled) return
        pvpRankingBeforeMatchRef.current = { matchId, elo: null }
        console.warn('No se pudo capturar el ELO PvP previo al cierre:', error)
      })

    return () => {
      cancelled = true
    }
  }, [c2AccessToken, match?.estado, matchId])

  useEffect(() => {
    if (!matchId || !match || match.estado !== 'FINISHED' || !c1AccessToken) return
    if (!myGame?.playerId || !match.ganadorId) return
    if (match.ganadorId !== myGame.playerId) return

    const persistenceKey = `${matchId}:${myGame.playerId}:${match.estado}`
    if (persistedPvpSessionKeysRef.current.has(persistenceKey)) return
    persistedPvpSessionKeysRef.current.add(persistenceKey)

    const puntaje = Number(myGame.score)
    const tiempo = normalizePvpDurationSeconds(myGame, match, elapsedSecondsRef.current)
    const seed = match.seed ?? undefined

    async function persistPvpSession() {
      let cambioElo = 0

      try {
        const rankingAfter = await apiClient.getMyPvpRanking(c2AccessToken || c1AccessToken)
        const eloBefore =
          pvpRankingBeforeMatchRef.current?.matchId === matchId
            ? Number(pvpRankingBeforeMatchRef.current?.elo)
            : Number.NaN
        const eloAfter = Number(rankingAfter?.elo)
        if (Number.isFinite(eloBefore) && Number.isFinite(eloAfter)) {
          cambioElo = eloAfter - eloBefore
        }
      } catch (error) {
        console.warn('No se pudo calcular el cambio de ELO PvP para SesionJuego:', error)
      }

      try {
        await apiClient.createGameSession(c1AccessToken, {
          juegoId: GAME_ID_PVP_SUDOKU,
          puntaje: Number.isFinite(puntaje) ? puntaje : 0,
          resultado: 'victoria',
          cambioElo,
          tiempo,
          seed,
        })
        window.dispatchEvent(new Event('sudokuStatsUpdated'))
      } catch (error) {
        console.warn('No se pudo persistir la victoria PvP en SesionJuego:', error)
      }
    }

    void persistPvpSession()
  }, [c1AccessToken, c2AccessToken, match, matchId, myGame])

  useEffect(() => {
    if (!match || redirectScheduled) return
    if (match.estado === 'FORFEIT') {
      if (!match.ganadorId) return
      if (winnerModalShownRef.current) return

      winnerModalShownRef.current = true
      if (iAmWinner) {
        setWinnerModalOpen(true)
        setStatus('Tu rival abandono la partida. Ganaste por abandono.', true)
        return
      }

      scheduleHomeRedirect('Abandonaste la partida. Volviendo al inicio...', 250)
      return
    }
    if (match.estado !== 'FINISHED' || winnerModalShownRef.current) return

    winnerModalShownRef.current = true
    setWinnerModalOpen(true)
    setStatus(
      endedByMistakeLimit
        ? iAmWinner
          ? 'Tu rival supero el limite de errores y ganaste la partida.'
          : `Superaste el limite de ${maxErrores ?? 'errores'} permitido.`
        : iAmWinner
          ? 'Terminaste primero y ganaste la partida.'
          : `${winnerDisplayName} completo el tablero primero y gano la partida.`,
      iAmWinner,
    )
  }, [endedByMistakeLimit, iAmWinner, match, maxErrores, redirectScheduled, setStatus, winnerDisplayName])

  useEffect(() => {
    if (!opponent?.finished || match?.estado !== 'ACTIVE') {
      opponentFinishedRef.current = false
      return
    }
    if (opponentFinishedRef.current) return

    opponentFinishedRef.current = true
    setStatus('Tu rival termino su tablero.', true)
  }, [match?.estado, opponent?.finished, setStatus])

  function handleCloseWinnerModal() {
    setWinnerModalOpen(false)
    navigate('/', { replace: true })
  }

  async function handleCopyJoinCode() {
    if (!joinCode) {
      setStatus('Todavia no hay un c\u00f3digo disponible para compartir.')
      return
    }

    try {
      await navigator.clipboard.writeText(joinCode)
      setStatus('Codigo PvP copiado al portapapeles.', true)
    } catch {
      setStatus('No se pudo copiar el c\u00f3digo. Compartelo manualmente.')
    }
  }

  async function applyValue(num, asNote = false) {
    if (!match || match.estado !== 'ACTIVE') return
    if (!selectedCell) {
      setStatus('Selecciona una celda editable antes de jugar.')
      return
    }
    if (isPendingLockedCell(selectedCell.row, selectedCell.col)) {
      setStatus('Espera un instante antes de volver a editar esa celda.')
      return
    }
    if (asNote) {
      const snapshot = captureUndoSnapshot()
      const updated = toggleSelectedNote(num)
      if (updated) {
        pushUndoSnapshot(snapshot)
      }
      return
    }

    const { row, col } = selectedCell
    const previousValue = board[row]?.[col] ?? 0
    if (puzzle[row]?.[col] !== 0) {
      setStatus('No puedes modificar una celda fija.')
      return
    }
    if (confirmedBoardRef.current[row]?.[col] !== 0) {
      setStatus('Esa celda ya fue resuelta por ti.')
      return
    }
    if (previousValue === num) return

    const snapshot = captureUndoSnapshot()
    pushUndoSnapshot(snapshot)
    const expectedCorrectness = solution[row]?.[col] === num
    const nextBoard = board.map((line) => [...line])
    nextBoard[row][col] = num

    boardRef.current = nextBoard
    setBoard(nextBoard)
    clearCellError(row, col)
    setNotes((currentNotes) => {
      const nextNotes = cloneNotes(currentNotes)
      clearNotesCell(nextNotes, row, col)
      if (expectedCorrectness) {
        removeCandidateFromPeerNotes(nextNotes, row, col, num)
        revalidateAllNotes(puzzle, nextBoard, nextNotes)
      }
      return nextNotes
    })
    if (!expectedCorrectness) {
      markCellError(row, col, true)
    }
    if (expectedCorrectness) {
      lockPendingCell(row, col)
    }

    enqueueMove({
      cellKey: buildCellKey(row, col),
      row,
      col,
      value: num,
      esCorrecta: expectedCorrectness,
      previousValue,
    })
  }

  async function handleForfeit() {
    if (!match || match.estado !== 'ACTIVE' || forfeiting) return

    setForfeiting(true)
    try {
      await apiClient.forfeitPvpMatch(matchId, c2AccessToken)
      setMatch((current) => {
        if (!current) return current

        const myPlayerId = current.myGame?.playerId || currentUserId
        const opponentPlayerId =
          current.opponent?.playerId ||
          (current.jugador1Id === myPlayerId ? current.jugador2Id : current.jugador1Id) ||
          null

        return {
          ...current,
          estado: 'FORFEIT',
          ganadorId: opponentPlayerId,
          winnerDisplayName: current.opponent?.displayName || current.winnerDisplayName || 'Rival',
        }
      })
    } catch (error) {
      setStatus(error.message || 'No se pudo abandonar la partida.')
    } finally {
      setForfeiting(false)
    }
  }

  function handleClearCell() {
    if (!selectedCell || !isActive || loading) return false
    if (isPendingLockedCell(selectedCell.row, selectedCell.col)) {
      setStatus('Espera un instante antes de volver a editar esa celda.')
      return false
    }

    const { row, col } = selectedCell
    if (puzzle[row]?.[col] !== 0) {
      setStatus('No puedes modificar una celda fija.')
      return false
    }
    if (confirmedBoardRef.current[row]?.[col] !== 0) {
      setStatus('Esa celda ya fue resuelta por ti.')
      return false
    }

    const currentValue = boardRef.current[row]?.[col] ?? 0
    const hadNotes = notesRef.current[row]?.[col]?.size > 0
    if (currentValue === 0 && !hadNotes) return false

    const snapshot = captureUndoSnapshot()
    discardQueuedMovesForCell(row, col)
    const nextBoard = boardRef.current.map((line) => [...line])
    const nextNotes = cloneNotes(notesRef.current)
    nextBoard[row][col] = 0
    clearNotesCell(nextNotes, row, col)

    boardRef.current = nextBoard
    notesRef.current = nextNotes
    setBoard(nextBoard)
    setNotes(nextNotes)
    clearCellError(row, col)
    pushUndoSnapshot(snapshot)
    setStatus('Celda borrada', true)
    return true
  }

  function handleClearNotes() {
    if (!selectedCell || !isActive || loading) return false
    if (isPendingLockedCell(selectedCell.row, selectedCell.col)) {
      setStatus('Espera un instante antes de volver a editar esa celda.')
      return false
    }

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

  function handleEraseAction() {
    if (noteMode) {
      const clearedNotes = handleClearNotes()
      if (clearedNotes) return true
    }

    return handleClearCell()
  }

  function handleHintUnavailable() {
    if (!difficulty) {
      setStatus('Las pistas no estÃ¡n disponibles en PvP.')
      return
    }

    setStatus(
      `Las pistas no estÃ¡n disponibles en PvP. En single player, ${difficulty.label} permite ${hintLimit} pista(s).`,
    )
  }
  const editableCellCount = useMemo(() => countEditableCells(puzzle), [puzzle])
  const localResolvedCellCount = useMemo(
    () => countResolvedCells(puzzle, confirmedBoard, pendingLockedCells),
    [confirmedBoard, pendingLockedCells, puzzle],
  )
  const correctCounts = useMemo(() => (solution.length ? countCorrectByNumber(board, solution) : Array(10).fill(0)), [board, solution])
  const resolvedCellCount = useMemo(() => {
    const serverResolved = typeof myGame?.correctCells === 'number' ? myGame.correctCells : 0
    return Math.max(serverResolved, localResolvedCellCount)
  }, [localResolvedCellCount, myGame?.correctCells])
  const progressPercentage = editableCellCount > 0 ? Math.round((resolvedCellCount / editableCellCount) * 100) : 0
  useSudokuKeyboardControls({
    board,
    puzzle,
    selectedCell,
    setSelectedCell,
    noteMode,
    isEnabled: isActive && !loading,
    onUndo: undoLastMove,
    onToggleNoteMode: () => setNoteMode((current) => !current),
    onApplyValue: applyValue,
    onClearCell: handleClearCell,
    onClearNotes: handleClearNotes,
    setNotes,
    setStatus,
  })

  return (
    <main>
      <section className="games-list">
        <div className="game-header">
          <div>
            <p className="section-kicker">PvP</p>
            <h1 className="sudoku-page-title">Match {matchId}</h1>
          </div>
        </div>

        <div className={`board-card sudoku-game-card pvp-game-card${loading ? ' is-loading' : ''}`}>
          <div className="sudoku-top-row">
            <div className="difficulty-wrap">
              <span className="difficulty-label">Dificultad: {difficulty?.label || 'Clasica'}</span>
              <span className="difficulty-label">Jugador: {myDisplayName}</span>
              <span className="difficulty-label">Errores: {mistakeLimitLabel}</span>
            </div>

            <div className="sudoku-top-right">
              <span className="timer-display">{formatSudokuTime(elapsedSeconds)}</span>
              {hasResolvedOutcome ? <span className="stat-chip">{winnerDisplayName} gano</span> : null}
              <button className="btn btn-new-game" type="button" disabled={!isActive || forfeiting} onClick={handleForfeit}>
                {forfeiting ? 'Abandonando...' : 'Abandonar'}
              </button>
            </div>
          </div>

          {isWaiting ? (
            <div className="pvp-waiting-card">
              <h2>Esperando rival</h2>
              {!tournamentId ? (
                <>
                  <p>{'Comparte este c\u00f3digo para que otro jugador lo escriba en su pagina PvP.'}</p>
                  <p>
                    Tablero configurado en {difficulty?.label || 'dificultad clÃ¡sica'}.
                    {difficulty ? ` En single player permite ${hintLimit} pista(s).` : ''}
                    {maxErrores !== null ? ` Limite de errores: ${maxErrores}.` : ''}
                  </p>
                  <div className="pvp-code-box" aria-live="polite">
                    <span className="pvp-code-label">Codigo de ingreso</span>
                    <strong className="pvp-code-value">{joinCode || '-----'}</strong>
                  </div>
                  <div className="controls">
                    <button className="btn primary" type="button" onClick={handleCopyJoinCode}>
                      {'Copiar c\u00f3digo'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p>La partida pertenece a un torneo. Espera a que el rival entre desde el flujo del torneo.</p>
                  <p>
                    Tablero configurado en {difficulty?.label || 'dificultad clÃ¡sica'}.
                    {difficulty ? ` En single player permite ${hintLimit} pista(s).` : ''}
                    {maxErrores !== null ? ` Limite de errores: ${maxErrores}.` : ''}
                  </p>
                </>
              )}
            </div>
          ) : !match ? (
            <div className="pvp-waiting-card">
              <h2>Cargando partida</h2>
              <p>Estamos preparando tu acceso a la partida.</p>
            </div>
          ) : (
            <div className="sudoku-main">
              <div className="sudoku-grid-wrap">
                <SudokuBoard ariaLabel="Tablero PvP" />
              </div>

              <SudokuControlsPanel
                noteMode={noteMode}
                highlightEnabled={highlightEnabled}
                hintCount={0}
                getNumberHidden={(num) => correctCounts[num] >= 9}
                getNumberDisabled={(num) => correctCounts[num] >= 9}
                keypadDisabled={!isActive || loading}
                undoDisabled={!isActive || loading || !canUndo}
                clearDisabled={!isActive || loading}
                noteDisabled={!isActive || loading}
                showUndo
                onApplyValue={(num) => applyValue(num, noteMode)}
                onUndo={undoLastMove}
                onClearCell={handleEraseAction}
                onHint={handleHintUnavailable}
                onToggleNoteMode={() => setNoteMode((current) => !current)}
                onToggleHighlight={() => setHighlightEnabled((current) => !current)}
              >
                <div className="pvp-opponent-card">
                  <h3>Rival</h3>
                  <p>
                    {isForfeit
                      ? iAmWinner
                        ? 'Ganaste por abandono. Tu rival salio de la partida.'
                        : 'Abandonaste la partida.'
                      : isFinished
                        ? endedByMistakeLimit
                          ? iAmWinner
                            ? 'Ganaste porque tu rival supero el limite de errores.'
                            : `Superaste el limite de ${maxErrores ?? 'errores'} permitido.`
                          : `${winnerDisplayName} gano la partida al completar primero el tablero.`
                        : opponent?.finished
                          ? 'Tu rival ya termino su tablero. Estamos cerrando la partida.'
                          : 'Recibiras un aviso cuando tu rival termine.'}
                  </p>
                </div>
              </SudokuControlsPanel>
            </div>
          )}

          <div className="sudoku-bottom">
            {!isWaiting && match ? (
              <div className="progress-wrapper" aria-label="Progreso del tablero">
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${progressPercentage}%` }} />
                </div>
                <p className="progress-text">
                  {resolvedCellCount}/{editableCellCount} celdas correctas ({progressPercentage}%)
                </p>
              </div>
            ) : null}
            <p className={`status${statusOk ? ' ok' : ''}`}>{status}</p>
            <p className="mode-copy">
              {maxErrores !== null
                ? `Gana quien complete primero sin pasar de ${maxErrores} errores.`
                : 'Gana quien complete primero su tablero.'}
            </p>
          </div>
        </div>
      </section>

      {winnerModalOpen && hasResolvedOutcome ? (
        <div className="sudoku-pause-overlay" role="alertdialog" aria-modal="true" aria-labelledby="pvp-finish-title">
          <div className="sudoku-pause-card sudoku-completion-card pvp-finish-card">
            <p className="section-kicker">
              {isForfeit ? (iAmWinner ? 'Victoria por abandono' : 'Partida abandonada') : endedByMistakeLimit ? 'Limite de errores' : iAmWinner ? 'Victoria PvP' : 'Partida terminada'}
            </p>
            <h3 id="pvp-finish-title" className="sudoku-pause-title">
              {isForfeit ? (iAmWinner ? 'Ganaste por abandono' : 'Partida abandonada') : endedByMistakeLimit ? (iAmWinner ? 'Ganaste por precision' : 'Limite superado') : iAmWinner ? 'Ganaste el match' : 'Tenemos un ganador'}
            </h3>
            <p className="pvp-finish-winner">{winnerDisplayName}</p>
            <p className="sudoku-pause-text">
              {isForfeit
                ? iAmWinner
                  ? 'Tu rival abandono la partida y se te otorgo la victoria.'
                  : `${winnerDisplayName} recibio la victoria tras tu abandono.`
                : endedByMistakeLimit
                  ? iAmWinner
                    ? `Tu rival supero el limite de ${maxErrores ?? 'errores'} errores.`
                    : `${winnerDisplayName} gano porque superaste el limite de errores.`
                : iAmWinner
                  ? 'Completaste tu tablero antes que tu rival y cerraste la partida.'
                  : `${winnerDisplayName} completo el tablero primero y se llevo la victoria.`}
            </p>
            <p className="pvp-finish-meta">
              Tu puntaje: {myGame?.score ?? 0} | Puntaje rival: {opponent?.score ?? 0}
            </p>
            <button className="btn primary sudoku-pause-resume-btn" type="button" onClick={handleCloseWinnerModal}>
              Volver al inicio
            </button>
          </div>
        </div>
      ) : null}
    </main>
  )
}

function PvpMatchPage() {
  const [confirmedBoard, setConfirmedBoard] = useState([])
  const [pendingLockedCells, setPendingLockedCells] = useState({})

  function buildCellKey(row, col) {
    return `${row}-${col}`
  }

  function getEditableState({ row, col, puzzle }) {
    if (puzzle[row]?.[col] !== 0) {
      return { editable: false, message: 'No puedes modificar una celda fija.' }
    }
    if (confirmedBoard[row]?.[col] !== 0) {
      return { editable: false, message: 'Esa celda ya fue resuelta por ti.' }
    }
    if (pendingLockedCells[buildCellKey(row, col)]) {
      return { editable: false, message: 'Espera un instante antes de volver a editar esa celda.' }
    }

    return { editable: true, message: '' }
  }

  return (
    <SudokuGameProvider errorMode="tracked" getEditableState={getEditableState}>
      <PvpMatchPageContent
        confirmedBoard={confirmedBoard}
        onConfirmedBoardChange={setConfirmedBoard}
        pendingLockedCells={pendingLockedCells}
        onPendingLockedCellsChange={setPendingLockedCells}
      />
    </SudokuGameProvider>
  )
}

export default PvpMatchPage





