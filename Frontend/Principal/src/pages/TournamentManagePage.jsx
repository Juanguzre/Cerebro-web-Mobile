import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import TournamentForm from '../components/TournamentForm.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import {
  buildTournamentInviteLink,
  canManageTournament,
  describeTournamentConfig,
  formatTournamentDate,
  formatTournamentModeLabel,
  formatTournamentRecurrence,
  formatTournamentState,
  getAllowedTournamentTransitions,
  isAvailableOfficialTournament,
  isOfficialTournament,
  getTournamentOwnerLabel,
  getTournamentStatusTone,
  getTournamentVisibilityLabel,
  shouldUseCompactTimeRanking,
  summarizeTournamentConfig,
} from '../lib/tournaments.js'
import { apiClient } from '../services/apiClient.js'
import '../styles/tournaments.css'

function formatElapsedSeconds(value) {
  const total = Number(value || 0)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`
}

function getBracketStatusLabel(value) {
  const status = String(value || '').trim().toUpperCase()
  if (status === 'LISTO') return 'Listo'
  if (status === 'FINALIZADO') return 'Finalizado'
  if (status === 'PENDIENTE') return 'Pendiente'
  return status || 'Sin estado'
}

function getBracketStatusTone(value) {
  const status = String(value || '').trim().toUpperCase()
  if (status === 'LISTO') return 'ok'
  if (status === 'FINALIZADO') return 'warning'
  return 'outline'
}

function getRankingPodiumClass(position) {
  const normalizedPosition = Number(position)
  if (normalizedPosition === 1) return 'tournament-ranking-row--gold'
  if (normalizedPosition === 2) return 'tournament-ranking-row--silver'
  if (normalizedPosition === 3) return 'tournament-ranking-row--bronze'
  return ''
}

function isUserInBracketMatch(match, userId) {
  const normalizedUserId = String(userId || '').trim()
  if (!normalizedUserId) return false

  return [match?.playerA?.userId, match?.playerB?.userId]
    .map((value) => String(value || '').trim())
    .includes(normalizedUserId)
}

function getBracketChampionMatch(rounds) {
  const finalRound = Array.isArray(rounds) && rounds.length ? rounds[rounds.length - 1] : null
  const matches = Array.isArray(finalRound?.matches) ? finalRound.matches : []
  return matches.find((match) => String(match?.winner?.userId || '').trim()) || null
}

function TournamentManagePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { tournamentId } = useParams()
  const [searchParams] = useSearchParams()
  const { accessToken, isAuthenticated, user } = useAuth()
  const [tournament, setTournament] = useState(null)
  const [participants, setParticipants] = useState([])
  const [ranking, setRanking] = useState([])
  const [bracket, setBracket] = useState(null)
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [pageStatus, setPageStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const inviteCodeFromQuery = String(searchParams.get('codigo') || '').trim()
  const loginTarget = {
    pathname: location.pathname,
    search: location.search,
  }

  async function loadTournamentData() {
    if (!tournamentId) {
      setLoading(false)
      return
    }

    if (!accessToken && inviteCodeFromQuery) {
      setTournament(null)
      setParticipants([])
      setRanking([])
      setBracket(null)
      setPageError('')
      setLoading(false)
      return
    }

    setLoading(true)
    setPageError('')
    setParticipants([])
    setRanking([])
    setBracket(null)

    try {
      const tournamentPayload = accessToken
        ? await apiClient.getTournament(tournamentId, accessToken)
        : await apiClient.getPublicTournament(tournamentId)
      const tournamentData = tournamentPayload || null
      const currentType = String(tournamentData?.tipo || '').trim().toUpperCase()

      const [participantsPayload, rankingPayload, bracketPayload] = await Promise.all([
        accessToken
          ? apiClient.getTournamentParticipants(tournamentId, accessToken).catch(() => [])
          : apiClient.getPublicTournamentParticipants(tournamentId).catch(() => []),
        accessToken
          ? apiClient.getTournamentRanking(tournamentId, accessToken).catch(() => [])
          : apiClient.getPublicTournamentRanking(tournamentId).catch(() => []),
        currentType === 'PVP'
          ? accessToken
            ? apiClient.getTournamentBracket(tournamentId, accessToken).catch(() => null)
            : apiClient.getPublicTournamentBracket(tournamentId).catch(() => null)
          : Promise.resolve(null),
      ])

      setTournament(tournamentData)
      setParticipants(participantsPayload || [])
      setRanking(rankingPayload || [])
      setBracket(bracketPayload || null)
    } catch (error) {
      setPageError(error.message || 'No se pudo cargar el torneo.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTournamentData()
  }, [accessToken, inviteCodeFromQuery, tournamentId])

  useEffect(() => {
    if (inviteCodeFromQuery) {
      setJoinCode(inviteCodeFromQuery)
    }
  }, [inviteCodeFromQuery, tournamentId])

  const isManager = canManageTournament(tournament, user)
  const currentUserId = String(user?.sub || user?.id || '').trim()
  const isParticipant = participants.some((participant) => String(participant?.usuarioId || '').trim() === currentUserId)
  const allowedTransitions = getAllowedTournamentTransitions(tournament?.estado)
  const visibleTransitions = allowedTransitions.filter((state) => state !== 'CANCELADO')
  const configSummary = summarizeTournamentConfig(tournament?.configuracion, tournament?.tipo)
  const configDetails = describeTournamentConfig(tournament?.configuracion, tournament?.tipo)
  const currentState = String(tournament?.estado || '').trim().toUpperCase()
  const currentType = String(tournament?.tipo || '').trim().toUpperCase()
  const isPvpTournament = currentType === 'PVP'
  const compactTimeRanking =
    !isPvpTournament && shouldUseCompactTimeRanking(tournament?.configuracion)
  const bracketRounds = Array.isArray(bracket?.rounds) ? bracket.rounds : []
  const bracketChampionMatch = isPvpTournament ? getBracketChampionMatch(bracketRounds) : null
  const bracketChampionName = String(bracketChampionMatch?.winner?.name || '').trim()
  const currentUserPvpMatch =
    isPvpTournament
      ? bracketRounds
          .flatMap((round) => (Array.isArray(round?.matches) ? round.matches : []))
          .find((match) => String(match?.status || '').trim().toUpperCase() === 'LISTO' && isUserInBracketMatch(match, currentUserId)) || null
      : null
  const isClosedState = currentState === 'FINALIZADO' || currentState === 'CANCELADO'
  const shouldSignalOfficialJoin = isAvailableOfficialTournament(tournament) && !isParticipant && !isClosedState
  const canPlayTournament = isAuthenticated && isParticipant && currentState === 'ACTIVO' && !isPvpTournament
  const canOpenPvpMatch = isAuthenticated && isParticipant && currentState === 'ACTIVO' && isPvpTournament && Boolean(currentUserPvpMatch)
  const inviteLink =
    tournament?.esPublico === false
      ? buildTournamentInviteLink(tournament?._id, tournament?.codigoAcceso)
      : ''
  const inviteJoinAvailable = isAuthenticated && !tournament && Boolean(inviteCodeFromQuery)

  function getParticipantLabel(row) {
    const displayName = String(row?.usuarioNombre || '').trim()
    const userId = String(row?.usuarioId || '').trim()
    if (displayName && displayName !== userId) return displayName
    if (userId && userId === currentUserId) {
      const currentUserName = String(user?.name || '').trim()
      if (currentUserName) return currentUserName
    }
    return userId || 'Usuario'
  }

  async function handleCopyValue(value, successMessage) {
    const normalizedValue = String(value || '').trim()
    if (!normalizedValue) {
      setPageError('No habia informacion para copiar.')
      return
    }

    try {
      await navigator.clipboard.writeText(normalizedValue)
      setPageError('')
      setPageStatus(successMessage)
    } catch {
      setPageStatus('')
      setPageError('No se pudo copiar al portapapeles.')
    }
  }

  async function handleUpdateTournament(payload) {
    setSaving(true)
    setPageStatus('')

    try {
      const updated = await apiClient.updateTournament(tournamentId, payload, accessToken)
      setTournament(updated)
      setPageStatus('Torneo actualizado correctamente.')
    } finally {
      setSaving(false)
    }
  }

  async function handleChangeState(nextState) {
    setActionBusy(true)
    setPageStatus('')
    setPageError('')

    try {
      const updated = await apiClient.updateTournamentState(tournamentId, { estado: nextState }, accessToken)
      setTournament(updated)
      setPageStatus(`Estado actualizado a ${String(nextState || '').toLowerCase()}.`)
    } catch (error) {
      setPageError(error.message || 'No se pudo cambiar el estado del torneo.')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleCancelTournament() {
    const confirmed = window.confirm('Se cancelara el torneo. Esta accion no se puede deshacer.')
    if (!confirmed) return

    setActionBusy(true)
    setPageStatus('')
    setPageError('')

    try {
      await apiClient.deleteTournament(tournamentId, accessToken)
      setPageStatus('Torneo cancelado correctamente.')
      navigate('/torneos', { replace: true })
    } catch (error) {
      setPageError(error.message || 'No se pudo cancelar el torneo.')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleJoinTournament() {
    setActionBusy(true)
    setPageStatus('')
    setPageError('')

    try {
      const requiresCode = tournament?.esPublico === false || Boolean(inviteCodeFromQuery)
      const resolvedJoinCode =
        requiresCode && !joinCode.trim() && isManager ? String(tournament?.codigoAcceso || '').trim() : joinCode.trim()
      await apiClient.joinTournament(
        tournamentId,
        requiresCode ? { codigoAcceso: resolvedJoinCode } : {},
        accessToken,
      )
      window.dispatchEvent(new Event('cerebro:tournaments-updated'))
      setPageStatus('Te uniste al torneo correctamente.')
      setJoinCode('')
      if (inviteCodeFromQuery) {
        navigate(`/torneos/${tournamentId}`, { replace: true })
      }
      await loadTournamentData()
    } catch (error) {
      setPageError(error.message || 'No fue posible unirte al torneo.')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleOpenPvpMatch() {
    setActionBusy(true)
    setPageStatus('')
    setPageError('')

    try {
      const response = await apiClient.openTournamentPvpMatch(tournamentId, accessToken)
      const matchPath = String(response?.matchPath || '').trim()
      if (!matchPath) {
        throw new Error('No se pudo resolver la ruta del cruce PvP.')
      }

      navigate(matchPath)
    } catch (error) {
      setPageError(error.message || 'No fue posible abrir tu cruce PvP.')
    } finally {
      setActionBusy(false)
    }
  }

  if (loading) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h2>Cargando detalle del torneo...</h2>
          <p>Estamos recuperando participantes, ranking y configuración actual.</p>
        </section>
      </main>
    )
  }

  if (!isAuthenticated && inviteCodeFromQuery) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h2>Esta invitación privada requiere sesión</h2>
          <p>
            Te compartieron un enlace con código precargado. Inicia sesión y volveremos a este
            torneo para que puedas unirte sin perder la invitación.
          </p>
          <button
            className="btn primary"
            type="button"
            onClick={() => navigate('/login', { state: { from: loginTarget } })}
          >
            Iniciar sesión
          </button>
        </section>
      </main>
    )
  }

  if (pageError && !tournament) {
    if (inviteJoinAvailable) {
      return (
        <main className="tournaments-page">
          <section className="board-card tournament-empty">
            <h2>Invitacion privada detectada</h2>
            <p>
              No podemos mostrar el detalle todavía, pero si tienes acceso puedes unirte con el
              código precargado y luego abrir el torneo normalmente.
            </p>
            <div className="tournament-join-box tournament-join-box--narrow">
              <label className="auth-field">
                <span>Codigo de acceso</span>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value)}
                  placeholder="Ingresa el código"
                  disabled={actionBusy}
                />
              </label>
              <button className="btn primary" type="button" disabled={actionBusy} onClick={handleJoinTournament}>
                {actionBusy ? 'Uniéndote...' : 'Unirme con este código'}
              </button>
              <Link className="btn ghost" to="/torneos">
                Volver al panel
              </Link>
            </div>
            {pageError ? <p className="status error">{pageError}</p> : null}
          </section>
        </main>
      )
    }

    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h2>No pudimos abrir este torneo</h2>
          <p>{pageError}</p>
          <Link className="btn primary" to="/torneos">
            Volver al panel
          </Link>
        </section>
      </main>
    )
  }

  return (
    <main className="tournaments-page">
      <section className="board-card tournament-detail-hero">
        <div className="tournament-detail-copy">
          <Link className="tournament-back-link" to="/torneos">
            Volver a torneos
          </Link>
          <p className="eyebrow">Gestión de torneo</p>
          <h1>{tournament?.nombre || 'Torneo sin nombre'}</h1>
          <p className="lead">{tournament?.descripcion || 'Sin descripción.'}</p>

          <div className="tournament-badge-row">
            {isOfficialTournament(tournament) ? (
              <span className="tournament-badge tournament-badge--warning">Oficial</span>
            ) : null}
            <span className={`tournament-badge tournament-badge--${getTournamentStatusTone(tournament?.estado)}`}>
              {formatTournamentState(tournament?.estado)}
            </span>
            <span className="tournament-badge tournament-badge--outline">
              {formatTournamentModeLabel(tournament)}
            </span>
            <span className="tournament-badge tournament-badge--outline">
              {getTournamentVisibilityLabel(tournament)}
            </span>
          </div>
        </div>

        <aside className="tournament-hero-aside">
          <dl className="tournament-meta-list tournament-meta-list--stacked">
            <div>
              <dt>Creador</dt>
              <dd>{getTournamentOwnerLabel(tournament, user)}</dd>
            </div>
            <div>
              <dt>Inicio</dt>
              <dd>{formatTournamentDate(tournament?.fechaInicio, { kind: 'schedule' })}</dd>
            </div>
            <div>
              <dt>Fin</dt>
              <dd>{formatTournamentDate(tournament?.fechaFin, { kind: 'schedule' })}</dd>
            </div>
            <div>
              <dt>Recurrencia</dt>
              <dd>{formatTournamentRecurrence(tournament?.recurrencia)}</dd>
            </div>
          </dl>

          {isManager && tournament?.esPublico === false && tournament?.codigoAcceso ? (
            <div className="tournament-secret-box tournament-secret-box--large">
              <span>Codigo privado</span>
              <strong>{tournament.codigoAcceso}</strong>
              <div className="tournament-actions-stack">
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() =>
                    handleCopyValue(
                      tournament.codigoAcceso,
                      'Codigo privado copiado al portapapeles.',
                    )
                  }
                >
                  Copiar código
                </button>
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() =>
                    handleCopyValue(
                      inviteLink,
                      'Enlace de invitación copiado al portapapeles.',
                    )
                  }
                >
                  Copiar invitación
                </button>
              </div>
            </div>
          ) : null}
        </aside>
      </section>

      {pageStatus ? <p className="status ok">{pageStatus}</p> : null}
      {pageError ? <p className="status error">{pageError}</p> : null}

      <section className="tournament-detail-grid">
        <article className="board-card tournament-panel">
          <div className="section-heading tournament-panel-heading">
            <div>
              <p className="section-kicker">Configuracion</p>
              <h2>{isManager ? 'Edita tu torneo' : 'Resumen del torneo'}</h2>
            </div>
            <span className="chip">{isManager ? 'Editable' : 'Solo lectura'}</span>
          </div>

          {isManager ? (
            <TournamentForm
              mode="edit"
              initialTournament={tournament}
              busy={saving}
              submitLabel="Guardar cambios"
              onSubmit={handleUpdateTournament}
            />
          ) : (
            <div className="tournament-readonly">
              {configSummary.length ? (
                <div className="tournament-chip-row">
                  {configSummary.map((item) => (
                    <span key={item} className="stat-chip">
                      {item}
                    </span>
                  ))}
                </div>
              ) : null}

              {configDetails.length ? (
                <dl className="tournament-config-list">
                  {configDetails.map((item) => (
                    <div key={item.key} className="tournament-config-item">
                      <dt>{item.label}</dt>
                      <dd>{item.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <div className="tournament-chip-row">
                  <span className="stat-chip">Sin reglas base configuradas</span>
                </div>
              )}
            </div>
          )}
        </article>

        <aside className="board-card tournament-panel tournament-actions-panel">
          <div className="section-heading tournament-panel-heading">
            <div>
              <p className="section-kicker">Acciones</p>
              <h2>{isManager ? 'Administra el torneo' : 'Participación'}</h2>
            </div>
          </div>

          {isManager ? (
            <>
              <p className="mode-copy">
                El backend valida las transiciones permitidas. Solo veras acciones compatibles con
                el estado actual.
              </p>
              <div className="tournament-actions-stack">
                {visibleTransitions.length ? (
                  visibleTransitions.map((nextState) => (
                    <button
                      key={nextState}
                      className="btn ghost"
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleChangeState(nextState)}
                    >
                      Pasar a {String(nextState).toLowerCase()}
                    </button>
                  ))
                ) : (
                  <p className="status">Este estado ya no admite transiciones manuales.</p>
                )}
                {isClosedState ? null : (
                  <button className="btn danger" type="button" disabled={actionBusy} onClick={handleCancelTournament}>
                    Cancelar torneo
                  </button>
                )}
              </div>
              {isParticipant ? (
                <p className="status ok">Tambien estas inscrito como jugador en este torneo.</p>
              ) : isClosedState ? (
                <p className="status">El torneo ya no admite nuevas inscripciones.</p>
              ) : (
                <button
                  className={`btn primary${shouldSignalOfficialJoin ? ' btn--tournament-signal' : ''}`}
                  type="button"
                  disabled={actionBusy}
                  onClick={handleJoinTournament}
                >
                  {actionBusy ? 'Inscribiendote...' : 'Inscribirme para jugar'}
                </button>
              )}
              {canPlayTournament ? (
                <button className="btn primary" type="button" onClick={() => navigate(`/torneos/${tournamentId}/jugar`)}>
                  Jugar torneo
                </button>
              ) : null}
              {canOpenPvpMatch ? (
                <button className="btn primary" type="button" disabled={actionBusy} onClick={handleOpenPvpMatch}>
                  Abrir cruce PvP
                </button>
              ) : null}
            </>
          ) : !isAuthenticated ? (
            <>
              <p className="mode-copy">
                Puedes revisar este torneo libremente. Para unirte o crear el tuyo, necesitas iniciar
                sesión.
              </p>
              <button
                className="btn primary"
                type="button"
                onClick={() => navigate('/login', { state: { from: loginTarget } })}
              >
                Iniciar sesión
              </button>
            </>
          ) : (
            <>
              <p className="mode-copy">
                {isParticipant
                  ? canPlayTournament
                    ? 'Ya estas inscrito. Puedes entrar a jugar este torneo ahora mismo.'
                    : 'Ya estas inscrito en este torneo.'
                  : isClosedState
                    ? 'Este torneo ya no acepta nuevas inscripciones.'
                    : 'Puedes unirte si el torneo sigue disponible.'}
              </p>

              {canPlayTournament ? (
                <button className="btn primary" type="button" onClick={() => navigate(`/torneos/${tournamentId}/jugar`)}>
                  Jugar torneo
                </button>
              ) : null}
              {canOpenPvpMatch ? (
                <button className="btn primary" type="button" disabled={actionBusy} onClick={handleOpenPvpMatch}>
                  Abrir cruce PvP
                </button>
              ) : null}

              {isParticipant || isClosedState ? null : (
                <div className="tournament-join-box">
                  {tournament?.esPublico === false ? (
                    <>
                      <label className="auth-field">
                        <span>Codigo de acceso</span>
                        <input
                          type="text"
                          value={joinCode}
                          onChange={(event) => setJoinCode(event.target.value)}
                          placeholder="Ingresa el código"
                          disabled={actionBusy}
                        />
                      </label>
                      <p className="status">
                        {inviteCodeFromQuery
                          ? 'Abriste una invitación privada: el código ya viene precargado.'
                          : 'Pide al creador el código o el enlace de invitación para poder unirte.'}
                      </p>
                    </>
                  ) : null}

                  <button
                    className={`btn primary${shouldSignalOfficialJoin ? ' btn--tournament-signal' : ''}`}
                    type="button"
                    disabled={actionBusy}
                    onClick={handleJoinTournament}
                  >
                    {actionBusy ? 'Uniéndote...' : 'Unirme al torneo'}
                  </button>
                </div>
              )}
            </>
          )}
        </aside>
      </section>

      <section className="tournament-detail-grid">
        <article className="board-card tournament-panel">
          <div className="section-heading tournament-panel-heading">
            <div>
              <p className="section-kicker">Participantes</p>
              <h2>Jugadores inscritos</h2>
            </div>
            <span className="chip">{participants.length}</span>
          </div>

          {participants.length ? (
            <div className="tournament-table-wrap">
              <table className="tournament-table">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Fecha de unión</th>
                  </tr>
                </thead>
                <tbody>
                  {participants.map((participant) => (
                    <tr key={participant._id || `${participant.usuarioId}-${participant.fechaUnion}`}>
                      <td>{getParticipantLabel(participant)}</td>
                      <td>{formatTournamentDate(participant.fechaUnion)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tournament-empty tournament-empty--compact">
              <h3>Aún no hay inscripciones</h3>
              <p>Cuando un jugador se una al torneo, aparecerá listado aquí.</p>
            </div>
          )}
        </article>

        {currentType === 'PVP' ? (
          <article className="board-card tournament-panel">
            <div className="section-heading tournament-panel-heading">
              <div>
                <p className="section-kicker">Bracket</p>
                <h2>Llave del torneo PvP</h2>
              </div>
              <span className="chip">{bracketRounds.length}</span>
            </div>

            {bracketRounds.length ? (
              <div className="tournament-bracket">
                <div className="tournament-chip-row">
                  <span className="stat-chip">
                    Bracket: {String(bracket?.bracketMode || 'ELIMINACION_SIMPLE').replaceAll('_', ' ').toLowerCase()}
                  </span>
                  <span className="stat-chip">Cupos: {bracket?.bracketSize || '-'}</span>
                </div>

                {bracketChampionName || currentUserPvpMatch ? (
                  <div className="tournament-bracket-summary-grid">
                    {bracketChampionName ? (
                      <article className="tournament-bracket-summary-card tournament-bracket-summary-card--champion">
                        <span>Campeón actual</span>
                        <strong>{bracketChampionName}</strong>
                        <p>
                          {bracketChampionMatch?.roundTitle
                            ? `Ganó la ${String(bracketChampionMatch.roundTitle).toLowerCase()}.`
                            : 'Ganó el torneo PvP.'}
                        </p>
                      </article>
                    ) : null}

                    {currentUserPvpMatch ? (
                      <article className="tournament-bracket-summary-card">
                        <span>Tu cruce actual</span>
                        <strong>
                          {currentUserPvpMatch.roundTitle} · Match {currentUserPvpMatch.matchNumber}
                        </strong>
                        <p>
                          {currentUserPvpMatch.playerA.name} vs {currentUserPvpMatch.playerB.name}
                        </p>
                      </article>
                    ) : null}
                  </div>
                ) : null}

                <div className="tournament-bracket-rounds">
                  {bracketRounds.map((round) => (
                    <section key={round.roundNumber} className="tournament-bracket-round">
                      <header className="tournament-bracket-round-head">
                        <strong>{round.title}</strong>
                        <span>Ronda {round.roundNumber}</span>
                      </header>

                      <div className="tournament-bracket-match-list">
                        {round.matches.map((match) => (
                          <article
                            key={match.matchId || `${round.roundNumber}-${match.matchNumber}`}
                            className={[
                              'tournament-bracket-match',
                              isUserInBracketMatch(match, currentUserId) ? 'tournament-bracket-match--mine' : '',
                              String(match?.winner?.userId || '').trim() ? 'tournament-bracket-match--finished' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                          >
                            <div className="tournament-bracket-match-head">
                              <span>Match {match.matchNumber}</span>
                              <span className={`tournament-bracket-status tournament-bracket-status--${getBracketStatusTone(match.status)}`}>
                                {getBracketStatusLabel(match.status)}
                              </span>
                            </div>
                            {isUserInBracketMatch(match, currentUserId) ? (
                              <span className="tournament-bracket-flag">Tu cruce</span>
                            ) : null}
                            <div className="tournament-bracket-player-row">
                              <span
                                className={
                                  match.winner?.userId &&
                                  match.winner.userId === match.playerA.userId
                                    ? 'tournament-bracket-player tournament-bracket-player--winner'
                                    : 'tournament-bracket-player'
                                }
                              >
                                {match.playerA.name}
                              </span>
                              <span className="tournament-bracket-vs">vs</span>
                              <span
                                className={
                                  match.winner?.userId &&
                                  match.winner.userId === match.playerB.userId
                                    ? 'tournament-bracket-player tournament-bracket-player--winner'
                                    : 'tournament-bracket-player'
                                }
                                >
                                {match.playerB.name}
                              </span>
                            </div>
                            {match.winner?.userId ? (
                              <p className="tournament-bracket-winner">
                                Ganador: <strong>{match.winner.name}</strong>
                              </p>
                            ) : null}
                            {match.pvpMatchId ? (
                              <p className="tournament-bracket-meta">Match PvP: {match.pvpMatchId}</p>
                            ) : null}
                            {canOpenPvpMatch && currentUserPvpMatch?.roundNumber === match.roundNumber && currentUserPvpMatch?.matchNumber === match.matchNumber ? (
                              <div className="tournament-bracket-inline-actions">
                                <button className="btn primary" type="button" disabled={actionBusy} onClick={handleOpenPvpMatch}>
                                  Abrir cruce PvP
                                </button>
                              </div>
                            ) : null}
                          </article>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            ) : (
              <div className="tournament-empty tournament-empty--compact">
                <h3>La llave aun no esta lista</h3>
                <p>
                  {currentState === 'ACTIVO'
                    ? 'Estamos preparando los cruces del torneo PvP.'
                    : 'La llave se generara automaticamente cuando el torneo pase a ACTIVO y complete su cupo.'}
                </p>
              </div>
            )}
          </article>
        ) : null}

        <article className="board-card tournament-panel">
          <div className="section-heading tournament-panel-heading">
            <div>
              <p className="section-kicker">Ranking</p>
              <h2>Resultados del torneo</h2>
            </div>
            <span className="chip">{ranking.length}</span>
          </div>

          {ranking.length ? (
            <div className="tournament-table-wrap">
              <table className="tournament-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Usuario</th>
                    {!compactTimeRanking ? <th>{isPvpTournament ? 'Victorias' : 'Puntaje'}</th> : null}
                    <th>{isPvpTournament ? 'Resultado' : 'Tiempo'}</th>
                    {!compactTimeRanking ? <th>{isPvpTournament ? 'Cierre' : 'Registro'}</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((row, index) => {
                    const position = row?.puestoFinal || index + 1

                    return (
                      <tr
                        key={row._id || `${row.usuarioId}-${row.fechaRegistro}`}
                        className={getRankingPodiumClass(position)}
                      >
                        <td>{position}</td>
                        <td>{getParticipantLabel(row)}</td>
                        {!compactTimeRanking ? (
                          <td>{isPvpTournament ? row?.victorias ?? row?.puntaje ?? 0 : row.puntaje}</td>
                        ) : null}
                        <td>{isPvpTournament ? row?.resultadoPvp || 'Sin definir' : formatElapsedSeconds(row.tiempo)}</td>
                        {!compactTimeRanking ? <td>{formatTournamentDate(row.fechaRegistro)}</td> : null}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tournament-empty tournament-empty--compact">
              <h3>No hay resultados todavía</h3>
              <p>El ranking aparecerá automáticamente cuando se registren puntajes.</p>
            </div>
          )}
        </article>
      </section>
    </main>
  )
}

export default TournamentManagePage
