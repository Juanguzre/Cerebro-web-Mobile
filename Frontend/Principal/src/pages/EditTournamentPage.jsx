import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import TournamentForm from '../components/TournamentForm.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { canManageTournament } from '../lib/tournaments.js'
import { apiClient } from '../services/apiClient.js'

function EditTournamentPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { accessToken, isAuthenticated, user } = useAuth()
  const [tournament, setTournament] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadTournament() {
      setLoading(true)
      setError('')

      try {
        const data = await apiClient.getTournamentById(id, accessToken)

        if (!canManageTournament(data, user)) {
          throw new Error('No tienes permisos para editar este torneo.')
        }

        setTournament(data)
      } catch (err) {
        setError(err.message || 'No se pudo cargar el torneo.')
      } finally {
        setLoading(false)
      }
    }

    if (isAuthenticated) {
      loadTournament()
    } else {
      setLoading(false)
      setError('Debes iniciar sesión para editar un torneo.')
    }
  }, [id, accessToken, isAuthenticated, user])

  async function handleUpdateTournament(payload) {
    setSaving(true)
    setError('')

    try {
      const updated = await apiClient.updateTournament(id, payload, accessToken)
      navigate(`/torneos/${updated._id}`)
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el torneo.')
      throw err
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h3>Cargando torneo...</h3>
          <p>Estamos trayendo la información del torneo.</p>
        </section>
      </main>
    )
  }

  if (error || !tournament) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h3>No se pudo abrir la edición</h3>
          <p>{error || 'Torneo no encontrado.'}</p>
        </section>
      </main>
    )
  }

  return (
    <main className="tournaments-page">
      <section className="board-card tournament-panel">
        <div className="section-heading tournament-panel-heading">
          <div>
            <p className="section-kicker">Edición</p>
            <h1>Editar torneo</h1>
          </div>
        </div>

        {error ? <p className="status error">{error}</p> : null}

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

export default EditTournamentPage
