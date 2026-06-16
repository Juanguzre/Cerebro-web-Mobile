import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TournamentForm from '../components/TournamentForm.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { apiClient } from '../services/apiClient.js'

function CreateTournamentPage() {
  const navigate = useNavigate()
  const { accessToken, isAuthenticated } = useAuth()
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  async function handleCreateTournament(payload) {
    setCreating(true)
    setError('')

    try {
      console.log('Creating tournament with payload:', payload)
      const created = await apiClient.createTournament(payload, accessToken)
      navigate(`/torneos/${created._id}`)
    } catch (err) {
      setError(err.message || 'No se pudo crear el torneo.')
      throw err
    } finally {
      setCreating(false)
    }
  }

  if (!isAuthenticated) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h3>Debes iniciar sesión</h3>
          <p>Necesitas una cuenta para crear torneos.</p>
        </section>
      </main>
    )
  }

  return (
    <main className="tournaments-page">
      <section className="board-card tournament-panel">
        <div className="section-heading tournament-panel-heading">
          <div>
            <p className="section-kicker">Nuevo torneo</p>
            <h1>Crear torneo</h1>
          </div>
        </div>

        {error ? <p className="status error">{error}</p> : null}

        <TournamentForm
          mode="create"
          initialTournament={null}
          busy={creating}
          submitLabel="Crear torneo"
          onSubmit={handleCreateTournament}
        />
      </section>
    </main>
  )
}

export default CreateTournamentPage
