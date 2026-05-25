import { Link, useNavigate, useParams } from 'react-router-dom'
import SudokuBoard from '../components/SudokuBoard.jsx'
import SudokuControlsPanel from '../components/SudokuControlsPanel.jsx'
import { SudokuGameProvider, formatSudokuTime } from '../context/SudokuGameContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useTournamentSudokuGame } from '../hooks/useTournamentSudokuGame.js'
import { useLiveHeartbeat } from '../hooks/useLiveHeartbeat.js'
import {
  formatTournamentDate,
  formatTournamentModeLabel,
  formatTournamentState,
  getTournamentVisibilityLabel,
  summarizeTournamentConfig,
} from '../lib/tournaments.js'
import '../styles/tournaments.css'

function TournamentSudokuPageContent() {
  const navigate = useNavigate()
  const { tournamentId } = useParams()
  const { accessToken } = useAuth()
  const {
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
    currentBoardSeed,
    loadTournamentSession,
    applyValue,
    undoLastMove,
    clearSelectedCell,
    setNoteMode,
    setHighlightEnabled,
    finalizeGame,
  } = useTournamentSudokuGame({
    tournamentId,
    accessToken,
  })

  const configSummary = summarizeTournamentConfig(tournament?.configuracion, tournament?.tipo)
  const timerCopy =
    isSeriesV2 || timeLimitSeconds === null
      ? formatSudokuTime(elapsedSeconds)
      : formatSudokuTime(timeRemainingSeconds)
  const timerLabel = isSeriesV2 ? 'Tiempo del tablero' : timeLimitSeconds === null ? 'Tiempo oficial' : 'Tiempo restante'
  const closingError = Boolean(pageError) && submissionRequested && !completedOutcome
  const resolvedTotalBoards = totalBoards || Number(game?.boardCount || 1)
  const seriesProgressLabel = `${completedBoardCount}/${resolvedTotalBoards} tableros completados`
  const continueButtonLabel = hasPendingNextBoard ? 'Continuar con el siguiente reto' : 'Mostrar siguiente reto'

  useLiveHeartbeat(
    {
      mode: 'torneo',
      difficulty: difficulty?.label || '',
      state: completedOutcome
        ? 'finished'
        : submissionRequested
          ? 'submitting'
          : controlsDisabled
            ? 'paused'
            : 'playing',
      tournamentId,
    },
    { enabled: Boolean(accessToken) },
  )

  if (loading) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h2>Preparando partida de torneo...</h2>
          <p>Estamos validando tu inscripción y cargando la configuración oficial.</p>
        </section>
      </main>
    )
  }

  if (pageError && !tournament) {
    return (
      <main className="tournaments-page">
        <section className="board-card tournament-empty">
          <h2>No pudimos iniciar esta partida</h2>
          <p>{pageError}</p>
          <div className="tournament-actions-stack">
            <button className="btn primary" type="button" onClick={loadTournamentSession}>
              Reintentar
            </button>
            <Link className="btn ghost" to={`/torneos/${tournamentId}`}>
              Volver al torneo
            </Link>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="tournaments-page">
      <section className="board-card tournament-detail-hero tournament-play-hero">
        <div className="tournament-detail-copy">
          <Link className="tournament-back-link" to={`/torneos/${tournamentId}`}>
            Volver al detalle
          </Link>
          <p className="eyebrow">Modo torneo</p>
          <h1>{tournament?.nombre || 'Torneo Sudoku'}</h1>
          <p className="lead">
            {isSeriesV2
              ? 'Juegas una serie oficial con dificultad ascendente. Cada reto suma puntos por separado y decides si continúas con el siguiente.'
              : 'Juegas una serie oficial de Sudokus bajo un tiempo total compartido. Cada tablero completado suma puntos como single player y conservas lo alcanzado si el tiempo se acaba.'}
          </p>

          <div className="tournament-badge-row">
            <span className="tournament-badge tournament-badge--success">
              {formatTournamentState(tournament?.estado, tournament)}
            </span>
            <span className="tournament-badge tournament-badge--outline">
              {formatTournamentModeLabel(tournament)}
            </span>
            <span className="tournament-badge tournament-badge--outline">
              {getTournamentVisibilityLabel(tournament)}
            </span>
          </div>

          <div className="tournament-chip-row">
            {configSummary.map((item) => (
              <span key={item} className="stat-chip">
                {item}
              </span>
            ))}
            <span className="stat-chip">Juego: Sudoku</span>
            <span className="stat-chip">Serie: {seriesProgressLabel}</span>
            {isSeriesV2 ? <span className="stat-chip">Puntaje acumulado: {accumulatedScore}</span> : null}
            <span className="stat-chip">
              Intento: {session?.intentoNumero || 1}/{game?.attemptLimit || 1}
            </span>
          </div>
        </div>

        <aside className="tournament-hero-aside">
          <dl className="tournament-meta-list tournament-meta-list--stacked">
            <div>
              <dt>{timerLabel}</dt>
              <dd>{timerCopy}</dd>
            </div>
            <div>
              <dt>Dificultad</dt>
              <dd>{difficulty.label}</dd>
            </div>
            <div>
              <dt>Tablero actual</dt>
              <dd>
                {currentBoardNumber}/{resolvedTotalBoards}
              </dd>
            </div>
            <div>
              <dt>Inicio del intento</dt>
              <dd>{formatTournamentDate(session?.fechaInicio, { kind: 'system' })}</dd>
            </div>
            <div>
              <dt>Pistas</dt>
              <dd>Deshabilitadas</dd>
            </div>
          </dl>
        </aside>
      </section>

      {pageStatus ? <p className="status ok">{pageStatus}</p> : null}
      {pageError && !closingError ? <p className="status error">{pageError}</p> : null}

      <section className={`board-card sudoku-game-card tournament-play-card${submissionRequested || isPlayerPaused ? ' paused' : ''}`}>
        <div className="sudoku-top-row">
          <div className="difficulty-wrap tournament-play-meta">
            <span className="difficulty-label">Juego: Sudoku competitivo</span>
            <span className="difficulty-label">Dificultad: {difficulty.label}</span>
            <span className="difficulty-label">
              Tablero actual: {currentBoardNumber}/{resolvedTotalBoards}
            </span>
            <span className="difficulty-label">
              Semilla oficial: {currentBoardSeed || session?.seed || game?.seed}
            </span>
          </div>

          <div className="sudoku-top-right">
            <span className="timer-display">{timerCopy}</span>
            <span className="stat-chip">Errores: {errorCount}</span>
            <span className="stat-chip">{seriesProgressLabel}</span>
            {isSeriesV2 ? (
              <button
                className="btn ghost btn-pause"
                type="button"
                onClick={isPlayerPaused ? resumeTournamentGame : pauseTournamentGame}
                disabled={submissionRequested || isCompleted}
              >
                {isPlayerPaused ? 'Reanudar' : 'Pausar'}
              </button>
            ) : null}
            <button className="btn ghost" type="button" onClick={() => navigate(`/torneos/${tournamentId}`)}>
              Volver
            </button>
          </div>
        </div>

        <div className="sudoku-main">
          <div className="sudoku-grid-wrap">
            <SudokuBoard ariaLabel="Tablero Sudoku del torneo" />
          </div>

          <SudokuControlsPanel
            noteMode={noteMode}
            highlightEnabled={highlightEnabled}
            onApplyValue={(num) => applyValue(num, noteMode)}
            onUndo={undoLastMove}
            onClearCell={clearSelectedCell}
            onHint={() => {}}
            showHint={false}
            showUndo
            onToggleNoteMode={() => {
              if (controlsDisabled) return
              setNoteMode((current) => !current)
            }}
            onToggleHighlight={() => {
              if (controlsDisabled) return
              setHighlightEnabled((current) => !current)
            }}
            getNumberHidden={(num) => correctCounts[num] >= 9}
            getNumberDisabled={(num) => correctCounts[num] >= 9}
            keypadDisabled={controlsDisabled}
            clearDisabled={controlsDisabled}
            undoDisabled={controlsDisabled || !canUndo}
            noteDisabled={controlsDisabled}
            highlightDisabled={controlsDisabled}
          >
            {isSeriesV2 && !closingError ? (
              <div className="tournament-actions-stack tournament-play-actions">
                <button
                  className="btn secondary"
                  type="button"
                  onClick={hasPendingNextBoard ? startNextSeriesBoard : requestNextSeriesBoard}
                  disabled={controlsDisabled}
                >
                  {continueButtonLabel}
                </button>
              </div>
            ) : null}
            {closingError ? (
              <div className="tournament-actions-stack tournament-play-actions">
                <button className="btn primary" type="button" onClick={finalizeGame}>
                  Reintentar envio del resultado
                </button>
              </div>
            ) : null}
          </SudokuControlsPanel>
        </div>

        <div className="sudoku-bottom">
          <div className="progress-wrapper" aria-label="Progreso del tablero">
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress.percentage}%` }} />
            </div>
            <p className="progress-text">
              {progress.correct}/{progress.editable} celdas correctas ({progress.percentage}%)
            </p>
          </div>

          <p className="status ok">Serie: {seriesProgressLabel}</p>

          <p className={`status${statusOk ? ' ok' : ''}`}>
            {submissionRequested && !isCompleted
              ? pendingRequestKind === 'ADVANCE'
                ? 'Estamos registrando el avance del reto actual.'
                : 'Estamos cerrando tu serie con el backend oficial del torneo.'
              : status}
          </p>
        </div>
      </section>

      {isPlayerPaused && !completedOutcome ? (
        <div className="sudoku-pause-overlay" role="dialog" aria-modal="true">
          <div className="sudoku-pause-card">
            <h3 className="sudoku-pause-title">Juego en pausa</h3>
            <p className="sudoku-pause-text">El tiempo oficial del reto esta detenido.</p>
            <button
              className="btn primary sudoku-pause-resume-btn"
              type="button"
              onClick={resumeTournamentGame}
              disabled={submissionRequested}
            >
              Reanudar
            </button>
          </div>
        </div>
      ) : null}

      {seriesPrompt && !completedOutcome && !isPlayerPaused ? (
        <div className="sudoku-pause-overlay" role="dialog" aria-modal="true">
          <div className="sudoku-pause-card sudoku-completion-card">
            <h3 className="sudoku-pause-title">
              {seriesPrompt.mode === 'CONTINUE_AFTER_COMPLETE' ? 'Reto completado' : 'Continuar al siguiente reto'}
            </h3>
            <p className="sudoku-pause-text">
              {seriesPrompt.mode === 'CONTINUE_AFTER_COMPLETE'
                ? `Tu reto actual ya fue registrado. ${seriesPrompt.nextBoardNumber ? `Deseas continuar con el reto ${seriesPrompt.nextBoardNumber}?` : 'Deseas continuar?'}` 
                : 'Esta seguro que desea continuar con el siguiente reto? Porque se le pondra puntaje de 0 en el actual.'}
            </p>
            {seriesPrompt.mode === 'CONTINUE_AFTER_COMPLETE' ? (
              <>
                <p className="sudoku-pause-text">Puntaje del reto: {seriesPrompt.boardScore}</p>
                <p className="sudoku-pause-text">Puntaje acumulado: {seriesPrompt.totalScore}</p>
              </>
            ) : null}
            <div className="tournament-actions-stack tournament-play-actions">
              <button
                className="btn primary"
                type="button"
                onClick={
                  seriesPrompt.mode === 'CONTINUE_AFTER_COMPLETE'
                    ? startNextSeriesBoard
                    : skipCurrentSeriesBoard
                }
                disabled={submissionRequested}
              >
                {seriesPrompt.mode === 'CONTINUE_AFTER_COMPLETE' ? 'Si, continuar' : 'Si, continuar y poner 0'}
              </button>
              <button
                className="btn ghost"
                type="button"
                onClick={() => setSeriesPrompt(null)}
                disabled={submissionRequested}
              >
                Seguir despues
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {completedOutcome ? (
        <div className="sudoku-pause-overlay" role="alertdialog" aria-modal="true">
          <div className="sudoku-pause-card sudoku-completion-card">
            <h3 className="sudoku-pause-title">
              {completedOutcome.outcome === 'EXPIRADA' ? 'Tiempo agotado' : 'Resultado registrado'}
            </h3>
            <p className="sudoku-pause-text">
              {completedOutcome.outcome === 'EXPIRADA'
                ? `Tu serie se cerro por limite de tiempo. Puntaje oficial: ${completedOutcome.score}`
                : `Puntaje oficial: ${completedOutcome.score}`}
            </p>
            <p className="sudoku-pause-text">
              Tiempo oficial: {formatSudokuTime(completedOutcome.elapsedSeconds)}
            </p>
            <p className="sudoku-pause-text">
              Serie completada: {completedOutcome.completedBoards}/{completedOutcome.totalBoards}
            </p>
            <div className="tournament-actions-stack tournament-play-actions">
              <Link className="btn primary" to={`/torneos/${tournamentId}`}>
                Volver al torneo
              </Link>
              <button className="btn ghost" type="button" onClick={loadTournamentSession}>
                Revisar si queda otro intento
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

function TournamentSudokuPage() {
  return (
    <SudokuGameProvider>
      <TournamentSudokuPageContent />
    </SudokuGameProvider>
  )
}

export default TournamentSudokuPage
