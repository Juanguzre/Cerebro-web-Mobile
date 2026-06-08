import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import {
  canManageTournament,
  formatTournamentDate,
  formatTournamentModeLabel,
  formatTournamentState,
  getTournamentOwnerLabel,
  getTournamentStatusTone,
  getTournamentVisibilityLabel,
  isOfficialTournament,
  summarizeTournamentConfig,
} from '../lib/tournaments.js'
import { apiClient } from '../services/apiClient.js'

function TournamentDetailsPage() {
  const { id } = useParams()
  const { accessToken, user } = useAuth()
  const [tournament, setTournament] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadTournament() {
      setLoading(true)
      setError('')

      try {
        const data = await apiClient.getTournamentById(id, accessToken)
        setTournament(data)
      } catch (err) {
        setError(err.message || 'Could not load tournament.')
      } finally {
        setLoading(false)
      }
    }

    loadTournament()
  }, [id, accessToken])

  if (loading) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h3>Loading tournament...</h3>
        </section>
      </main>
    )
  }

  if (error || !tournament) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h3>Error</h3>
          <p>{error || 'Tournament not found.'}</p>
        </section>
      </main>
    )
  }

  const isOwner = canManageTournament(tournament, user)
  const configSummary = summarizeTournamentConfig(tournament.configuracion, tournament.tipo)

  return (
    <main className="tournaments-page">
      <section className="board-card tournament-panel">
        <div className="tournament-card-top">
          <div>
            <p className="section-kicker">{formatTournamentModeLabel(tournament)}</p>
            <h1>{tournament.nombre}</h1>
          </div>

          <div className="tournament-badge-row">
            {isOfficialTournament(tournament) ? (
              <span className="tournament-badge tournament-badge--warning">Oficial</span>
            ) : null}
            <span className={`tournament-badge tournament-badge--${getTournamentStatusTone(tournament.estado, tournament)}`}>
              {formatTournamentState(tournament.estado, tournament)}
            </span>
          </div>
        </div>

        <p className="mode-copy">{tournament.descripcion || 'Sin descripción.'}</p>

        <dl className="tournament-meta-list">
          <div>
            <dt>Inicio</dt>
            <dd>{formatTournamentDate(tournament.fechaInicio, { kind: 'schedule' })}</dd>
          </div>
          <div>
            <dt>Fin</dt>
            <dd>{formatTournamentDate(tournament.fechaFin, { kind: 'schedule' })}</dd>
          </div>
          <div>
            <dt>Visibilidad</dt>
            <dd>{getTournamentVisibilityLabel(tournament)}</dd>
          </div>
          <div>
            <dt>Creador</dt>
            <dd>{getTournamentOwnerLabel(tournament, user)}</dd>
          </div>
        </dl>

        <div className="tournament-chip-row">
          {configSummary.map((item) => (
            <span key={item} className="stat-chip">
              {item}
            </span>
          ))}
        </div>

        <div className="tournament-card-actions">
          {isOwner ? (
            <Link className="btn primary" to={`/torneos/${tournament._id}/editar`}>
              Editar torneo
            </Link>
          ) : null}

          <Link className="btn ghost" to="/torneos">
            Volver
          </Link>
        </div>
      </section>
    </main>
  )
}

export default TournamentDetailsPage
