import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import {
  canManageTournament,
  formatTournamentDate,
  formatTournamentModeLabel,
  formatTournamentState,
  getTournamentOwnerLabel,
  getTournamentStatusTone,
  getTournamentTimestamp,
  isOfficialTournament,
} from '../lib/tournaments.js'
import { apiClient } from '../services/apiClient.js'
import '../styles/tournaments.css'

function getTournamentStateValue(tournament) {
  return String(tournament?.estado || '').trim().toUpperCase()
}

function isOfficialOpenTournament(tournament) {
  const state = getTournamentStateValue(tournament)
  return isOfficialTournament(tournament) && ['PROGRAMADO', 'ACTIVO', 'PAUSADO'].includes(state)
}

function isOfficialFinalizedJoinedTournament(tournament) {
  const state = getTournamentStateValue(tournament)
  return isOfficialTournament(tournament) && tournament?.inscrito === true && state === 'FINALIZADO'
}

function isOwnedTournament(tournament, user) {
  return canManageTournament(tournament, user)
}

function isJoinedOtherTournament(tournament, user) {
  return (
    !isOfficialTournament(tournament) &&
    !canManageTournament(tournament, user) &&
    tournament?.inscrito === true
  )
}

function shouldShowTournamentByDefault(tournament, user) {
  return (
    isOfficialOpenTournament(tournament) ||
    isOfficialFinalizedJoinedTournament(tournament) ||
    isOwnedTournament(tournament, user) ||
    isJoinedOtherTournament(tournament, user)
  )
}

function getTournamentPriority(tournament, user) {
  if (isOfficialOpenTournament(tournament)) return 1
  if (isOfficialFinalizedJoinedTournament(tournament)) return 2
  if (isOwnedTournament(tournament, user)) return 3
  if (isJoinedOtherTournament(tournament, user)) return 4
  return 99
}

function sortTournaments(rows, user) {
  return [...(rows || [])].sort((left, right) => {
    const leftPriority = getTournamentPriority(left, user)
    const rightPriority = getTournamentPriority(right, user)

    if (leftPriority !== rightPriority) {
      return leftPriority - rightPriority
    }

    const leftDate = left?.fechaInicio
      ? getTournamentTimestamp(left.fechaInicio, { kind: 'schedule' })
      : getTournamentTimestamp(left?.fechaCreacion || 0, { kind: 'system' })

    const rightDate = right?.fechaInicio
      ? getTournamentTimestamp(right.fechaInicio, { kind: 'schedule' })
      : getTournamentTimestamp(right?.fechaCreacion || 0, { kind: 'system' })

    return rightDate - leftDate
  })
}

function TournamentsPage() {
  const navigate = useNavigate()
  const { accessToken, isAuthenticated, user } = useAuth()

  const [tournaments, setTournaments] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')
  const [pageStatus, setPageStatus] = useState('')
  const [privateJoinCode, setPrivateJoinCode] = useState('')
  const [privateJoinBusy, setPrivateJoinBusy] = useState(false)

  async function loadTournaments() {
    setLoading(true)
    setFetchError('')
    setPageStatus('')

    try {
      const payload =
        isAuthenticated && accessToken
          ? await apiClient.getTournaments(accessToken)
          : await apiClient.getPublicTournaments()

      const visibleByDefault = (payload || []).filter((row) =>
        shouldShowTournamentByDefault(row, user),
      )

      setTournaments(sortTournaments(visibleByDefault, user))
    } catch (error) {
      setFetchError(error.message || 'No se pudieron cargar los torneos.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTournaments()
  }, [accessToken, isAuthenticated, user?.id, user?.sub])

  async function handleOpenPrivateTournamentByCode() {
    const normalizedCode = String(privateJoinCode || '').trim().toUpperCase()

    if (!normalizedCode) {
      setPageStatus('')
      setFetchError('Escribe un codigo de acceso para continuar.')
      return
    }

    setPrivateJoinBusy(true)
    setFetchError('')
    setPageStatus('')

    try {
      const tournament = await apiClient.resolveTournamentByAccessCode(
        { codigoAcceso: normalizedCode },
        accessToken,
      )

      if (!tournament?._id) {
        throw new Error('No encontramos un torneo privado disponible con ese codigo.')
      }

      navigate(`/torneos/${tournament._id}?codigo=${encodeURIComponent(normalizedCode)}`)
    } catch (error) {
      setPageStatus('')
      setFetchError(
        error.message || 'No encontramos un torneo privado disponible con ese codigo.',
      )
    } finally {
      setPrivateJoinBusy(false)
    }
  }

  function renderRowTags(tournament) {
    const isOwner = canManageTournament(tournament, user)
    const isJoined = tournament?.inscrito === true && !isOwner
    const isOfficial = isOfficialTournament(tournament)

    return (
      <div className="tournament-badge-row">
        {isOfficial ? (
          <span className="tournament-badge tournament-badge--warning">Oficial</span>
        ) : null}

        {isOwner ? (
          <span className="tournament-badge tournament-badge--info">Propio</span>
        ) : null}

        {isJoined ? (
          <span className="tournament-badge tournament-badge--success">Inscrito</span>
        ) : null}
      </div>
    )
  }

  return (
    <main className="tournaments-page">
      <section className="board-card tournament-panel">
        <div className="section-heading tournament-panel-heading">
          <div>
            <h1>Torneos</h1>
          </div>
          <span className="chip">{tournaments.length} visibles</span>
        </div>

        <div className="tournament-filters">
          <button
            className="btn primary"
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                navigate('/login', { state: { from: { pathname: '/torneos/crear' } } })
                return
              }

              navigate('/torneos/crear')
            }}
          >
            Crear torneo
          </button>

          <button
            className="btn ghost"
            type="button"
            onClick={loadTournaments}
            disabled={loading}
          >
            {loading ? 'Actualizando...' : 'Actualizar'}
          </button>

          {isAuthenticated ? (
            <>
              <input
                className="tournament-toolbar-code-input"
                type="text"
                value={privateJoinCode}
                onChange={(event) => setPrivateJoinCode(event.target.value.toUpperCase())}
                placeholder="Código"
                autoComplete="off"
                disabled={privateJoinBusy}
              />

              <button
                className="btn ghost"
                type="button"
                disabled={privateJoinBusy}
                onClick={handleOpenPrivateTournamentByCode}
              >
                {privateJoinBusy ? 'Buscando...' : 'Abrir'}
              </button>
            </>
          ) : null}
        </div>

        {pageStatus ? <p className="status ok">{pageStatus}</p> : null}
        {fetchError ? <p className="status error">{fetchError}</p> : null}
      </section>

      {loading ? (
        <section className="board-card tournament-empty">
          <h3>Cargando torneos...</h3>
          <p>Traemos la información más reciente para que puedas consultarla.</p>
        </section>
      ) : tournaments.length ? (
        <section className="board-card tournament-panel">
          <div className="tournament-table-wrapper">
            <table className="tournament-table">
              <thead>
                <tr>
                  <th>Torneo</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Inicio</th>
                  <th>Fin</th>
                  <th>Creador</th>
                  <th>Marcas</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {tournaments.map((tournament) => {
                  const isOwner = canManageTournament(tournament, user)
                  const isOfficial = isOfficialTournament(tournament)

                  return (
                    <tr key={tournament._id}>
                      <td>
                        <div className="tournament-table-name-cell">
                          <strong>{tournament.nombre || 'Torneo sin nombre'}</strong>
                        </div>
                      </td>

                      <td>{formatTournamentModeLabel(tournament)}</td>

                      <td>
                        <span
                          className={`tournament-badge tournament-badge--${getTournamentStatusTone(
                            tournament.estado,
                            tournament,
                          )}`}
                        >
                          {formatTournamentState(tournament.estado, tournament)}
                        </span>
                      </td>

                      <td>{formatTournamentDate(tournament.fechaInicio, { kind: 'schedule' })}</td>

                      <td>{formatTournamentDate(tournament.fechaFin, { kind: 'schedule' })}</td>

                      <td>{isOfficial ? '—' : getTournamentOwnerLabel(tournament, user)}</td>

                      <td>{renderRowTags(tournament)}</td>

                      <td>
                        <div className="tournament-table-actions">
                          <Link className="btn ghost" to={`/torneos/${tournament._id}`}>
                            Ver
                          </Link>

                          {isOwner ? (
                            <Link
                              className="btn ghost"
                              to={`/torneos/${tournament._id}/editar`}
                            >
                              Editar
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="board-card tournament-empty">
          <h3>No hay torneos para mostrar</h3>
          <p>Aquí verás torneos oficiales abiertos, propios o en los que ya estés inscrito.</p>
        </section>
      )}
    </main>
  )
}

export default TournamentsPage
