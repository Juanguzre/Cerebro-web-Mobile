import { ACHIEVEMENT_KEY_ID_MAP } from './achievementIds.js'

export const GUEST_PERSONAL_TRACKING_UPDATED_EVENT = 'cerebro:guest-stats-updated'

const GAME_ID_SUDOKU = 'uVsB-k2rjora'
const GUEST_PERSONAL_TRACKING_STORAGE_KEY = 'cerebro_guest_personal_tracking'
const GUEST_PERSONAL_TRACKING_PENDING_IMPORT_KEY =
  'cerebro_guest_personal_tracking_pending_import'
const STREAK_SESSION_WINDOW_MS = 28 * 60 * 60 * 1000
const DEFAULT_GUEST_LEVEL = 1

function xpParaSiguienteNivel(nivel) {
  if (nivel >= 1 && nivel <= 10) return nivel * 100
  if (nivel >= 11 && nivel <= 30) return nivel * 150
  if (nivel >= 31 && nivel <= 50) return nivel * 250
  return nivel + 250
}

function normalizeNumber(value, fallback = 0) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return parsed
}

function normalizeNonNegativeInt(value, fallback = 0) {
  return Math.max(0, Math.floor(normalizeNumber(value, fallback)))
}

function normalizeText(value) {
  return String(value || '').trim()
}

function parseStoredJson(storageKey) {
  if (typeof window === 'undefined' || !window.localStorage) return null

  const raw = window.localStorage.getItem(storageKey)
  if (!raw) return null

  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function dispatchGuestTrackingUpdated() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new window.Event(GUEST_PERSONAL_TRACKING_UPDATED_EVENT))
}

function createDefaultGuestTracking() {
  return {
    version: 1,
    sudoku: {
      gameId: GAME_ID_SUDOKU,
      level: DEFAULT_GUEST_LEVEL,
      experience: 0,
      xpTotalEarned: 0,
      streakCurrent: 0,
      streakMax: 0,
      lastPlayedAt: '',
      bestScore: 0,
      stats: {
        elo: 0,
        partidasJugadas: 0,
        victorias: 0,
        derrotas: 0,
        empates: 0,
        ligaId: null,
      },
      bestTimes: [],
      achievements: [],
    },
  }
}

function normalizeBestTimes(bestTimes) {
  const deduped = new Map()

  for (const item of Array.isArray(bestTimes) ? bestTimes : []) {
    const dificultad = normalizeText(item?.dificultad)
    const rawTiempo = Number(item?.tiempo)
    if (!dificultad || !Number.isFinite(rawTiempo) || rawTiempo < 0) continue
    const tiempo = Math.floor(rawTiempo)

    const normalized = {
      dificultad,
      tiempo,
      jugadoEn: normalizeText(item?.jugadoEn),
      puntaje: normalizeNonNegativeInt(item?.puntaje),
      resultado: normalizeText(item?.resultado) || 'victoria',
      cambioElo: Math.floor(normalizeNumber(item?.cambioElo, 0)),
      seedId: normalizeText(item?.seedId),
      seed:
        item?.seed === undefined || item?.seed === null
          ? null
          : typeof item.seed === 'number'
            ? item.seed
            : normalizeText(item.seed),
    }

    const current = deduped.get(dificultad)
    if (!current || tiempo < current.tiempo) {
      deduped.set(dificultad, normalized)
    }
  }

  return [...deduped.values()].sort((left, right) =>
    left.dificultad.localeCompare(right.dificultad),
  )
}

function normalizeAchievementKeys(keys) {
  return [...new Set((Array.isArray(keys) ? keys : []).map(normalizeText).filter(Boolean))]
}

function normalizeGuestTracking(record) {
  const base = createDefaultGuestTracking()
  const sudoku = record?.sudoku || {}
  const stats = sudoku?.stats || {}

  return {
    version: 1,
    sudoku: {
      gameId: GAME_ID_SUDOKU,
      level: Math.max(
        DEFAULT_GUEST_LEVEL,
        normalizeNonNegativeInt(sudoku.level, DEFAULT_GUEST_LEVEL),
      ),
      experience: normalizeNonNegativeInt(sudoku.experience),
      xpTotalEarned: normalizeNonNegativeInt(sudoku.xpTotalEarned),
      streakCurrent: normalizeNonNegativeInt(sudoku.streakCurrent),
      streakMax: Math.max(
        normalizeNonNegativeInt(sudoku.streakCurrent),
        normalizeNonNegativeInt(sudoku.streakMax),
      ),
      lastPlayedAt: normalizeText(sudoku.lastPlayedAt),
      bestScore: normalizeNonNegativeInt(sudoku.bestScore),
      stats: {
        elo: Math.floor(normalizeNumber(stats.elo, base.sudoku.stats.elo)),
        partidasJugadas: normalizeNonNegativeInt(stats.partidasJugadas),
        victorias: normalizeNonNegativeInt(stats.victorias),
        derrotas: normalizeNonNegativeInt(stats.derrotas),
        empates: normalizeNonNegativeInt(stats.empates),
        ligaId: stats.ligaId ?? null,
      },
      bestTimes: normalizeBestTimes(sudoku.bestTimes),
      achievements: normalizeAchievementKeys(sudoku.achievements),
    },
  }
}

function persistGuestTracking(record) {
  if (typeof window === 'undefined' || !window.localStorage) return record
  window.localStorage.setItem(
    GUEST_PERSONAL_TRACKING_STORAGE_KEY,
    JSON.stringify(record),
  )
  dispatchGuestTrackingUpdated()
  return record
}

function parseIsoDate(value) {
  const date = new Date(String(value || ''))
  if (Number.isNaN(date.getTime())) return null
  return date
}

function getSessionDayKey(value) {
  const date = parseIsoDate(value)
  if (!date) return null
  const yyyy = date.getUTCFullYear()
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(date.getUTCDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function applyExperienceProgress(sudokuState, xpGain) {
  let nextLevel = Math.max(DEFAULT_GUEST_LEVEL, normalizeNonNegativeInt(sudokuState.level, 1))
  let nextExperience = normalizeNonNegativeInt(sudokuState.experience)
  const normalizedXpGain = normalizeNonNegativeInt(xpGain)

  nextExperience += normalizedXpGain
  while (nextExperience >= xpParaSiguienteNivel(nextLevel)) {
    nextExperience -= xpParaSiguienteNivel(nextLevel)
    nextLevel += 1
  }

  return {
    level: nextLevel,
    experience: nextExperience,
    xpTotalEarned:
      normalizeNonNegativeInt(sudokuState.xpTotalEarned) + normalizedXpGain,
  }
}

function applyGuestStreak(sudokuState, playedAt) {
  const normalizedPlayedAt = normalizeText(playedAt)
  const currentPlayedAt = parseIsoDate(normalizedPlayedAt) || new Date()
  const previousPlayedAt = parseIsoDate(sudokuState.lastPlayedAt)
  const currentDayKey = getSessionDayKey(currentPlayedAt)
  const previousDayKey = getSessionDayKey(previousPlayedAt)

  let streakCurrent = normalizeNonNegativeInt(sudokuState.streakCurrent)
  let streakMax = normalizeNonNegativeInt(sudokuState.streakMax)

  if (!previousPlayedAt) {
    streakCurrent = 1
    streakMax = Math.max(streakMax, streakCurrent)
  } else if (currentDayKey !== previousDayKey) {
    const elapsedMs = currentPlayedAt.getTime() - previousPlayedAt.getTime()
    streakCurrent =
      elapsedMs > STREAK_SESSION_WINDOW_MS
        ? 1
        : Math.max(1, streakCurrent + 1)
    streakMax = Math.max(streakMax, streakCurrent)
  }

  return {
    streakCurrent,
    streakMax,
    lastPlayedAt: currentPlayedAt.toISOString(),
  }
}

function getUnlockedKeysByRules(partidasJugadas = 0, bestScore = 0) {
  const unlocked = []
  if (partidasJugadas >= 1) unlocked.push('first-game')
  if (partidasJugadas >= 5) unlocked.push('five-games')
  if (partidasJugadas >= 10) unlocked.push('ten-games')
  if (bestScore > 500) unlocked.push('score-over-500')
  return unlocked
}

export function getGuestPersonalTracking() {
  const stored = parseStoredJson(GUEST_PERSONAL_TRACKING_STORAGE_KEY)
  return normalizeGuestTracking(stored)
}

export function recordGuestSudokuCompletion({
  difficultyLabel,
  score,
  seconds,
  resultado,
  eloChange,
  xpGain,
  playedAt,
  seed,
  seedId,
}) {
  const current = getGuestPersonalTracking()
  const currentSudoku = current.sudoku
  const currentStats = currentSudoku.stats
  const normalizedPlayedAt = normalizeText(playedAt) || new Date().toISOString()
  const normalizedDifficulty = normalizeText(difficultyLabel)
  const normalizedResult = normalizeText(resultado) || 'victoria'
  const normalizedScore = normalizeNonNegativeInt(score)
  const normalizedSeconds = normalizeNonNegativeInt(seconds)
  const normalizedEloChange = Math.floor(normalizeNumber(eloChange, 0))
  const nextStats = {
    ...currentStats,
    elo: Math.floor(normalizeNumber(currentStats.elo, 0)) + normalizedEloChange,
    partidasJugadas: normalizeNonNegativeInt(currentStats.partidasJugadas) + 1,
    victorias:
      normalizedResult === 'victoria'
        ? normalizeNonNegativeInt(currentStats.victorias) + 1
        : normalizeNonNegativeInt(currentStats.victorias),
    derrotas:
      normalizedResult === 'derrota'
        ? normalizeNonNegativeInt(currentStats.derrotas) + 1
        : normalizeNonNegativeInt(currentStats.derrotas),
    empates:
      normalizedResult === 'empate'
        ? normalizeNonNegativeInt(currentStats.empates) + 1
        : normalizeNonNegativeInt(currentStats.empates),
  }

  const xpProgress = applyExperienceProgress(currentSudoku, xpGain)
  const streakProgress = applyGuestStreak(currentSudoku, normalizedPlayedAt)
  const bestScore = Math.max(
    normalizeNonNegativeInt(currentSudoku.bestScore),
    normalizedScore,
  )
  const bestTimes = normalizeBestTimes([
    ...currentSudoku.bestTimes,
    {
      dificultad: normalizedDifficulty,
      tiempo: normalizedSeconds,
      jugadoEn: normalizedPlayedAt,
      puntaje: normalizedScore,
      resultado: normalizedResult,
      cambioElo: normalizedEloChange,
      seedId: normalizeText(seedId),
      seed,
    },
  ])
  const achievements = normalizeAchievementKeys([
    ...currentSudoku.achievements,
    ...getUnlockedKeysByRules(nextStats.partidasJugadas, bestScore),
  ])

  const nextState = normalizeGuestTracking({
    version: 1,
    sudoku: {
      ...currentSudoku,
      ...xpProgress,
      ...streakProgress,
      bestScore,
      stats: nextStats,
      bestTimes,
      achievements,
    },
  })

  return persistGuestTracking(nextState)
}

export function clearGuestPersonalTracking() {
  if (typeof window === 'undefined' || !window.localStorage) return
  window.localStorage.removeItem(GUEST_PERSONAL_TRACKING_STORAGE_KEY)
  dispatchGuestTrackingUpdated()
}

export function markGuestProgressPendingImport(email) {
  if (typeof window === 'undefined' || !window.localStorage) return

  const normalizedEmail = normalizeText(email).toLowerCase()
  window.localStorage.setItem(
    GUEST_PERSONAL_TRACKING_PENDING_IMPORT_KEY,
    JSON.stringify({
      email: normalizedEmail,
      createdAt: new Date().toISOString(),
    }),
  )
}

export function getPendingGuestProgressImport() {
  const parsed = parseStoredJson(GUEST_PERSONAL_TRACKING_PENDING_IMPORT_KEY)
  if (!parsed || typeof parsed !== 'object') return null

  const email = normalizeText(parsed.email).toLowerCase()
  if (!email) return null

  return {
    email,
    createdAt: normalizeText(parsed.createdAt),
  }
}

export function clearPendingGuestProgressImport() {
  if (typeof window === 'undefined' || !window.localStorage) return
  window.localStorage.removeItem(GUEST_PERSONAL_TRACKING_PENDING_IMPORT_KEY)
}

export function buildGuestProgressImportPayload() {
  const guestTracking = getGuestPersonalTracking()
  const sudoku = guestTracking.sudoku
  const stats = sudoku.stats
  const hasImportableData =
    stats.partidasJugadas > 0 ||
    sudoku.level > DEFAULT_GUEST_LEVEL ||
    sudoku.experience > 0 ||
    sudoku.streakCurrent > 0 ||
    sudoku.streakMax > 0 ||
    sudoku.bestTimes.length > 0 ||
    sudoku.achievements.length > 0

  if (!hasImportableData) return null

  return {
    profile: {
      nivel: sudoku.level,
      experiencia: sudoku.experience,
      rachaActual: sudoku.streakCurrent,
      rachaMaxima: sudoku.streakMax,
    },
    sudokuStats: {
      juegoId: GAME_ID_SUDOKU,
      elo: stats.elo,
      partidasJugadas: stats.partidasJugadas,
      victorias: stats.victorias,
      derrotas: stats.derrotas,
      empates: stats.empates,
    },
    bestTimes: sudoku.bestTimes.map((item) => ({
      dificultad: item.dificultad,
      tiempo: item.tiempo,
      jugadoEn: item.jugadoEn,
      puntaje: item.puntaje,
      resultado: item.resultado,
      cambioElo: item.cambioElo,
      seedId: item.seedId,
      seed: item.seed,
    })),
    achievementIds: sudoku.achievements
      .map((key) => ACHIEVEMENT_KEY_ID_MAP[key])
      .filter(Boolean),
  }
}
