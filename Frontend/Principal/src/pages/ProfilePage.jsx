import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { apiClient } from '../services/apiClient.js'
import { ACHIEVEMENT_ID_KEY_MAP } from '../lib/achievementIds.js'
import {
  getGuestPersonalTracking,
  GUEST_PERSONAL_TRACKING_UPDATED_EVENT,
} from '../lib/guestPersonalTracking.js'
import { difficultyLevels } from '../lib/sudoku.js'
import {
  formatTournamentState,
  getTournamentOwnerLabel,
} from '../lib/tournaments.js'
import ProfileCard from '../components/ProfileCard.jsx'
import '../styles/profile.css'

const DEFAULT_PROFILE_NAME = 'Invitado#0001'
const GAME_ID_SUDOKU = 'uVsB-k2rjora'

async function loadAchievementsFromRemote(accessToken) {
  try {
    const myAchievements = await apiClient.getMyAchievements(accessToken)
    if (!Array.isArray(myAchievements)) return new Set()

    const unlockedKeys = myAchievements
      .map((item) => ACHIEVEMENT_ID_KEY_MAP[String(item?.logroId || '').trim()])
      .filter(Boolean)

    return new Set(unlockedKeys)
  } catch {
    return new Set()
  }
}

const DEFAULT_PROFILE_MODE_STATS = {
  sudoku: [
    'Partidas jugadas: -',
    'Elo: -',
    'Liga: -',
    ...difficultyLevels.map((difficulty) => `Mejor tiempo ${difficulty.label}: -`),
  ],
  torneos: [
    'Torneos jugados: -',
    'Participaciones: -',
    'Mejor puntaje: -',
    'Puntaje promedio: -',
  ],
  pvp: [
    'Partidas PvP: -',
    'Victorias: - | Derrotas: -',
    'ELO PvP: -',
    'Win rate: -',
  ],
}

function getUnlockedKeysByRules(partidasJugadas = 0, elo = 0) {
  const unlocked = []
  if (partidasJugadas >= 1) unlocked.push('first-game')
  if (partidasJugadas >= 5) unlocked.push('five-games')
  if (partidasJugadas >= 10) unlocked.push('ten-games')
  if (elo > 500) unlocked.push('score-over-500')
  return unlocked
}

function getFrameByElo(elo = 0) {
  if (elo >= 301) return 'frame-platinum'
  if (elo >= 201) return 'frame-gold'
  if (elo >= 101) return 'frame-silver'
  if (elo >= 0) return 'frame-bronze'
  return 'frame-royal'
}

function getProfileDisplayName(userObj) {
  if (!userObj) return DEFAULT_PROFILE_NAME
  if (userObj.name) return userObj.name
  if (userObj.email) return String(userObj.email).split('@')[0]
  const rawId = userObj.id || userObj.sub
  if (!rawId) return DEFAULT_PROFILE_NAME
  return `Jugador#${String(rawId).slice(-4)}`
}

function formatElapsedSeconds(value) {
  const total = Number(value)
  if (!Number.isFinite(total) || total < 0) return 'Sin registro'
  const minutes = Math.floor(total / 60)
  const seconds = Math.floor(total % 60)
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`
}

function buildBestSudokuTimeStats(bestTimes) {
  const rows = Array.isArray(bestTimes) ? bestTimes : []
  const timeByDifficulty = new Map(
    rows
      .map((item) => [
        String(item?.dificultad || '').trim().toLowerCase(),
        item?.tiempo,
      ])
      .filter(([difficulty]) => difficulty),
  )

  return difficultyLevels.map((difficulty) => {
    const time = timeByDifficulty.get(difficulty.label.toLowerCase())
    return `Mejor tiempo ${difficulty.label}: ${
      time === undefined ? '-' : formatElapsedSeconds(time)
    }`
  })
}

function ProfilePage() {
  const navigate = useNavigate()
  const { isAuthenticated, user, accessToken, logout } = useAuth()
  const currentUserId = String(user?.sub || user?.id || '').trim()

  const [profileData, setProfileData] = useState({
    name: DEFAULT_PROFILE_NAME,
    nivel: 47,
    experiencia: 680,
    rachaActual: 0,
  })
  const [profileModeStats, setProfileModeStats] = useState({
    ...DEFAULT_PROFILE_MODE_STATS,
  })
  const [unlockedBadges, setUnlockedBadges] = useState(new Set())
  const [selectedFrame, setSelectedFrame] = useState('frame-royal')

  // Persistir el marco seleccionado en el backend
  const handleFrameChange = async (newFrame) => {
    setSelectedFrame(newFrame)
    if (isAuthenticated && accessToken) {
      try {
        await apiClient.updateProfileFrame(accessToken, newFrame)
      } catch (e) {
        // Opcional: mostrar error al usuario
        // console.error('No se pudo guardar el marco', e)
      }
    }
  }
  const [loading, setLoading] = useState(false)
  const [tournamentHistory, setTournamentHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [activeMode, setActiveMode] = useState('sudoku')

  const loadGuestProfileData = () => {
    const guestTracking = getGuestPersonalTracking()
    const guestSudoku = guestTracking.sudoku
    const guestStats = guestSudoku.stats
    const guestElo = Number(guestStats.elo ?? 0)
    const guestPartidas = Number(guestStats.partidasJugadas ?? 0)
    const guestLiga =
      guestElo >= 2501
        ? 'Maestro'
        : guestElo >= 2001
          ? 'Diamante'
          : guestElo >= 1501
            ? 'Platino'
            : guestElo >= 1001
              ? 'Oro'
              : guestElo >= 501
                ? 'Plata'
                : guestElo >= 0
                  ? 'Bronce'
                  : '-'

    setProfileData({
      name: DEFAULT_PROFILE_NAME,
      nivel: Number(guestSudoku.level ?? 1),
      experiencia: Number(guestSudoku.experience ?? 0),
      rachaActual: Number(guestSudoku.streakCurrent ?? 0),
    })
    setProfileModeStats({
      ...DEFAULT_PROFILE_MODE_STATS,
      sudoku: [
        `Partidas jugadas: ${guestPartidas}`,
        `Elo: ${guestElo}`,
        `Liga: ${guestLiga}`,
        ...buildBestSudokuTimeStats(guestSudoku.bestTimes),
      ],
    })
    setUnlockedBadges(new Set(guestSudoku.achievements || []))
    setSelectedFrame(getFrameByElo(guestElo))
    setTournamentHistory([])
    setHistoryLoading(false)
    setActiveMode('sudoku')
  }

  useEffect(() => {
    if (!isAuthenticated || !user) {
      loadGuestProfileData()
      return
    }

    const displayName = getProfileDisplayName(user)

    setProfileData((prev) => ({
      ...prev,
      name: displayName,
      nivel: user.nivel ?? prev.nivel ?? 47,
      experiencia: user.experiencia ?? prev.experiencia ?? 680,
      rachaActual: prev.rachaActual || Number(user.rachaActual ?? 0),
    }))
  }, [isAuthenticated, user])

  useEffect(() => {
    if (isAuthenticated) return undefined

    function handleGuestTrackingUpdate() {
      loadGuestProfileData()
    }

    window.addEventListener(
      GUEST_PERSONAL_TRACKING_UPDATED_EVENT,
      handleGuestTrackingUpdate,
    )
    return () =>
      window.removeEventListener(
        GUEST_PERSONAL_TRACKING_UPDATED_EVENT,
        handleGuestTrackingUpdate,
      )
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setUnlockedBadges(new Set())
      return
    }

    loadRemoteAchievements()
  }, [isAuthenticated, accessToken])

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      return
    }

    loadProfileDataFromApi()
  }, [isAuthenticated, accessToken])

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !currentUserId) {
      return
    }

    loadSudokuStats()
  }, [isAuthenticated, accessToken, currentUserId])

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !currentUserId) {
      return
    }

    loadTournamentStats()
    loadTournamentHistory()
    loadPvpStats()
  }, [isAuthenticated, accessToken, currentUserId])

  useEffect(() => {
    const onStatsUpdate = () => {
      if (!isAuthenticated || !accessToken) return

      loadProfileDataFromApi()
      loadSudokuStats()
      loadTournamentStats()
      loadTournamentHistory()
      loadPvpStats()
      loadRemoteAchievements()
    }

    window.addEventListener('sudokuStatsUpdated', onStatsUpdate)
    return () => window.removeEventListener('sudokuStatsUpdated', onStatsUpdate)
  }, [isAuthenticated, accessToken, currentUserId])

  const loadProfileDataFromApi = async () => {
    try {
      const perfil = await apiClient.getMyProfile(accessToken).catch(() => null)

      if (perfil) {
        setProfileData((prev) => ({
          ...prev,
          nivel: perfil.nivel ?? prev.nivel,
          experiencia: perfil.experiencia ?? prev.experiencia,
          rachaActual: perfil.rachaActual ?? prev.rachaActual,
        }))
        if (perfil.marco) {
          setSelectedFrame(perfil.marco)
        }
      }
    } catch {
      // Keep current values on failure.
    }
  }

  const loadRemoteAchievements = async () => {
    const remoteUnlocked = await loadAchievementsFromRemote(accessToken)
    setUnlockedBadges(remoteUnlocked)
  }

  const loadSudokuStats = async () => {
    setLoading(true)
    try {
      const [stats, bestTimesPayload] = await Promise.all([
        apiClient.getMyGameStats(accessToken, GAME_ID_SUDOKU).catch(() => null),
        currentUserId && typeof apiClient.getBestSudokuTimesByDifficulty === 'function'
          ? apiClient
              .getBestSudokuTimesByDifficulty(accessToken, currentUserId)
              .catch(() => null)
          : Promise.resolve(null),
      ])

      if (stats) {
        const elo = Number(stats.elo ?? 0)
        const partidasJugadas = Number(stats.partidasJugadas ?? 0)
        const liga =
          elo >= 2501
            ? 'Maestro'
            : elo >= 2001
              ? 'Diamante'
              : elo >= 1501
                ? 'Platino'
                : elo >= 1001
                  ? 'Oro'
                  : elo >= 501
                    ? 'Plata'
                    : elo >= 0
                      ? 'Bronce'
                      : '-'

        const frame = getFrameByElo(elo)
        const localUnlocked = new Set(getUnlockedKeysByRules(partidasJugadas, elo))

        setUnlockedBadges((prev) => new Set([...prev, ...localUnlocked]))

        setProfileModeStats((prev) => ({
          ...prev,
          sudoku: [
            `Partidas jugadas: ${partidasJugadas}`,
            `Elo: ${elo}`,
            `Liga: ${liga}`,
            ...buildBestSudokuTimeStats(bestTimesPayload?.mejoresTiempos),
          ],
        }))

        setSelectedFrame(frame)
      }
    } catch {
      // Keep current values on failure.
    } finally {
      setLoading(false)
    }
  }

  const loadTournamentStats = async () => {
    if (!currentUserId) return

    try {
      const rows = await apiClient
        .getTournamentResultsByUser(currentUserId, accessToken)
        .catch(() => [])

      const results = Array.isArray(rows) ? rows : []
      const uniqueTournamentCount = new Set(
        results.map((item) => String(item?.torneoId || '').trim()).filter(Boolean),
      ).size
      const participaciones = results.length
      const scores = results
        .map((item) => Number(item?.puntaje))
        .filter((value) => Number.isFinite(value))

      const bestScore = scores.length ? Math.max(...scores) : null
      const averageScore = scores.length
        ? Math.round(scores.reduce((acc, value) => acc + value, 0) / scores.length)
        : null

      setProfileModeStats((prev) => ({
        ...prev,
        torneos: [
          `Torneos jugados: ${uniqueTournamentCount}`,
          `Participaciones: ${participaciones}`,
          `Mejor puntaje: ${bestScore ?? '-'}`,
          `Puntaje promedio: ${averageScore ?? '-'}`,
        ],
      }))
    } catch {
      setProfileModeStats((prev) => ({
        ...prev,
        torneos: [...DEFAULT_PROFILE_MODE_STATS.torneos],
      }))
    }
  }

  const loadPvpStats = async () => {
    try {
      const ranking = await apiClient.getMyPvpRanking(accessToken).catch(() => null)
      const elo = Number(ranking?.elo)
      const victorias = Number(ranking?.victorias)
      const derrotas = Number(ranking?.derrotas)

      if (
        !Number.isFinite(elo) ||
        !Number.isFinite(victorias) ||
        !Number.isFinite(derrotas)
      ) {
        setProfileModeStats((prev) => ({
          ...prev,
          pvp: [...DEFAULT_PROFILE_MODE_STATS.pvp],
        }))
        return
      }

      const total = Math.max(0, victorias + derrotas)
      const winRate = total > 0 ? `${((victorias / total) * 100).toFixed(1)}%` : '-'

      setProfileModeStats((prev) => ({
        ...prev,
        pvp: [
          `Partidas PvP: ${total}`,
          `Victorias: ${victorias} | Derrotas: ${derrotas}`,
          `ELO PvP: ${elo}`,
          `Win rate: ${winRate}`,
        ],
      }))
    } catch {
      setProfileModeStats((prev) => ({
        ...prev,
        pvp: [...DEFAULT_PROFILE_MODE_STATS.pvp],
      }))
    }
  }

  const loadTournamentHistory = async () => {
    setHistoryLoading(true)

    try {
      const rows = await apiClient.getMyTournamentHistory(accessToken).catch(() => [])
      setTournamentHistory(Array.isArray(rows) ? rows : [])
    } catch {
      setTournamentHistory([])
    } finally {
      setHistoryLoading(false)
    }
  }

  const handleDeactivateProfile = async () => {
    if (!isAuthenticated || !accessToken) return

    const confirmDeactivation = window.confirm(
      '¿Estás seguro de que deseas desactivar tu perfil? Esta acción no se puede deshacer.',
    )

    if (!confirmDeactivation) return

    try {
      await apiClient.deactivateProfile(accessToken)
      alert('Tu perfil ha sido desactivado. Serás desconectado.')
      await logout()
      navigate({ pathname: '/', hash: '#' }, { replace: true })
    } catch (error) {
      alert('No se pudo desactivar el perfil. Intenta nuevamente más tarde.')
    }
  }

  const handleLogout = async () => {
    if (!isAuthenticated) return

    await logout()
    navigate('/', { replace: true })
  }

  return (
    <main className="profile-page">
      <div className="game-header">
        <h2>Perfil de usuario</h2>
      </div>

      <ProfileCard
        profileData={profileData}
        profileModeStats={profileModeStats}
        isAuthenticated={isAuthenticated}
        loading={loading}
        unlockedBadges={unlockedBadges}
        selectedFrame={selectedFrame}
        activeMode={activeMode}
        onModeChange={setActiveMode}
        onFrameChange={handleFrameChange}
      />

      {isAuthenticated && (
        <div className="profile-account-actions">
          <button className="btn ghost" type="button" onClick={handleLogout}>
            Cerrar sesion
          </button>
          <button
            className="btn danger"
            type="button"
            onClick={handleDeactivateProfile}
          >
            Desactivar perfil
          </button>
        </div>
      )}

      {isAuthenticated && activeMode === 'torneos' ? (
        <section className="board-card profile-history-panel">
          <div className="profile-history-head">
            <div>
              <p className="profile-history-kicker">Torneos</p>
              <h3>Resultados de torneos donde participaste</h3>
            </div>
          </div>

          {historyLoading ? (
            <p className="profile-history-empty">Cargando tu historial de torneos...</p>
          ) : tournamentHistory.length ? (
            <div className="profile-history-grid">
              {tournamentHistory.map((tournament) => (
                <article
                  key={tournament._id || `${tournament.nombre}-${tournament.fechaFin}`}
                  className="profile-history-card"
                >
                  <div className="profile-history-card-head">
                    <p className="profile-history-state">
                      {formatTournamentState(tournament?.estado, tournament)}
                    </p>
                    <h4>{tournament?.nombre || 'Torneo sin nombre'}</h4>
                  </div>

                  <dl className="profile-history-meta">
                    {(() => {
                      const isPvpTournament = String(tournament?.tipo || '').trim().toUpperCase() === 'PVP'

                      return (
                        <>
                          <div>
                            <dt>Creador</dt>
                            <dd>{getTournamentOwnerLabel(tournament, user)}</dd>
                          </div>
                          <div>
                            <dt>{isPvpTournament ? 'Victorias' : 'Puntaje'}</dt>
                            <dd>{tournament?.miPuntaje ?? 'Sin registro'}</dd>
                          </div>
                          <div>
                            <dt>{isPvpTournament ? 'Resultado' : 'Tiempo'}</dt>
                            <dd>
                              {isPvpTournament
                                ? tournament?.miResultadoPvp || 'Sin registro'
                                : formatElapsedSeconds(tournament?.miTiempo)}
                            </dd>
                          </div>
                          <div>
                            <dt>Puesto</dt>
                            <dd>{tournament?.miPosicion ? `#${tournament.miPosicion}` : 'Sin puesto'}</dd>
                          </div>
                        </>
                      )
                    })()}
                  </dl>

                  <div className="profile-history-actions">
                    <Link className="btn ghost" to={`/torneos/${tournament._id}`}>
                      Ver detalle del torneo
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="profile-history-empty">
              Cuando participes en torneos que ya finalizaron, aparecerán aquí.
            </p>
          )}
        </section>
      ) : null}
    </main>
  )
}

export default ProfilePage
