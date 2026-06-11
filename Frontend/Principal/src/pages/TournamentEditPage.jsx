import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import TournamentForm from '../components/TournamentForm.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { canManageTournament } from '../lib/tournaments.js'
import { apiClient } from '../services/apiClient.js'
import '../styles/tournaments.css'

function TournamentEditPage() {
  const navigate = useNavigate()
  const { tournamentId } = useParams()
  const { accessToken, user } = useAuth()

  const [tournament, setTournament] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [pageError, setPageError] = useState('')
  const [pageStatus, setPageStatus] = useState('')

  useEffect(() => {
    async function loadTournament() {
      if (!tournamentId || !accessToken) {
        setLoading(false)
        return
      }

      setLoading(true)
      setPageError('')
      setPageStatus('')

      try {
        const payload = await apiClient.getTournament(tournamentId, accessToken)
        setTournament(payload || null)
      } catch (error) {
        setPageError(error.message || 'No se pudo cargar el torneo.')
      } finally {
        setLoading(false)
      }
    }

    loadTournament()
  }, [tournamentId, accessToken])

  useEffect(() => {
    if (!loading && tournament && !canManageTournament(tournament, user)) {
      navigate(`/torneos/${tournamentId}`, { replace: true })
    }
  }, [loading, tournament, user, navigate, tournamentId])

  async function handleUpdateTournament(payload) {
    setSaving(true)
    setPageStatus('')
    setPageError('')

    try {
      const updated = await apiClient.updateTournament(tournamentId, payload, accessToken)
      setTournament(updated)
      setPageStatus('Torneo actualizado correctamente.')
    } catch (error) {
      setPageError(error.message || 'No se pudo actualizar el torneo.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h2>Cargando torneo...</h2>
          <p>Estamos preparando la edición del torneo.</p>
        </section>
      </main>
    )
  }

  if (pageError && !tournament) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h2>No pudimos abrir la edición</h2>
          <p>{pageError}</p>
          <Link className="btn primary" to="/torneos">
            Volver a torneos
          </Link>
        </section>
      </main>
    )
  }

  if (!tournament) {
    return null
  }

  return (
    <main className="tournaments-page">
      <section className="board-card tournament-panel">
        <div className="section-heading tournament-panel-heading">
          <div>
            <Link className="tournament-back-link" to={`/torneos/${tournamentId}`}>
              Volver al torneo
            </Link>
            <h1>Editar torneo</h1>
            <p className="lead">{tournament?.nombre || 'Torneo sin nombre'}</p>
          </div>
          <span className="chip">Editable</span>
        </div>

        {pageStatus ? <p className="status ok">{pageStatus}</p> : null}
        {pageError ? <p className="status error">{pageError}</p> : null}

        <TournamentForm
          mode="edit"
          initialTournament={tournament}
          busy={saving}
          submitLabel="Guardar cambios"
          onSubmit={handleUpdateTournament}
        />
      </section>
    </main>
  )
}

export default TournamentEditPage
