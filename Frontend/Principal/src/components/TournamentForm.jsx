import { useEffect, useState } from 'react'
import {
  buildTournamentConfig,
  fromDateTimeLocal,
  getTournamentFormDefaults,
  normalizeTournamentFormType,
  parseTournamentDateValue,
  serieBoardCountOptions,
  pvpBracketSizeOptions,
  pvpDifficultyOptions,
  resolveSerieVersionFromFormType,
  resolveTournamentFormType,
  resolveTournamentPayloadType,
  splitTournamentConfig,
  sudokuDifficultyOptions,
  toDateTimeLocal,
  tournamentFormTypeOptions,
  tournamentRecurrenceOptions,
} from '../lib/tournaments.js'

function buildInitialFormState(initialTournament) {
  const defaults = getTournamentFormDefaults()

  if (!initialTournament) {
    return {
      ...defaults,
      configExtras: {},
      originalFechaInicioRaw: '',
      originalFechaFinRaw: '',
      fechaInicioDirty: false,
      fechaFinDirty: false,
    }
  }

  const tournamentFormType = resolveTournamentFormType(
    initialTournament.tipo || defaults.tipo,
    initialTournament.configuracion,
  )
  const tournamentType = resolveTournamentPayloadType(tournamentFormType)
  const { common, extras } = splitTournamentConfig(initialTournament.configuracion, tournamentType)

  return {
    nombre: String(initialTournament.nombre || ''),
    descripcion: String(initialTournament.descripcion || ''),
    esPublico: initialTournament.esPublico !== false,
    tipo: tournamentFormType,
    fechaInicioLocal: toDateTimeLocal(initialTournament.fechaInicio) || defaults.fechaInicioLocal,
    fechaFinLocal: toDateTimeLocal(initialTournament.fechaFin) || defaults.fechaFinLocal,
    recurrencia: String(initialTournament.recurrencia || 'NINGUNA').toUpperCase(),
    serieVersion: resolveSerieVersionFromFormType(
      tournamentFormType,
      common.serieVersion || defaults.serieVersion,
    ),
    numeroTableros: common.numeroTableros || defaults.numeroTableros,
    dificultad: common.dificultad || defaults.dificultad,
    duracionMaximaMin: common.duracionMaximaMin || defaults.duracionMaximaMin,
    bracketMode: common.bracketMode || defaults.bracketMode,
    bracketSize: common.bracketSize || defaults.bracketSize,
    difficultyKey: common.difficultyKey || defaults.difficultyKey,
    maxErrores: common.maxErrores || defaults.maxErrores,
    configExtras: extras,
    originalFechaInicioRaw: String(initialTournament.fechaInicio || ''),
    originalFechaFinRaw: String(initialTournament.fechaFin || ''),
    fechaInicioDirty: false,
    fechaFinDirty: false,
  }
}

function TournamentForm({
  mode = 'create',
  initialTournament = null,
  busy = false,
  submitLabel = 'Guardar torneo',
  onSubmit,
}) {
  const [formData, setFormData] = useState(() => buildInitialFormState(initialTournament))
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    setFormData(buildInitialFormState(initialTournament))
    setErrorMessage('')
  }, [initialTournament])

  function handleInputChange(event) {
    const { name, type, checked, value } = event.target
    const nextValue = type === 'checkbox' ? checked : value

    setFormData((current) => {
      if (name === 'tipo') {
        const tournamentFormType = normalizeTournamentFormType(nextValue)
        return {
          ...current,
          tipo: tournamentFormType,
          serieVersion: resolveSerieVersionFromFormType(tournamentFormType, current.serieVersion),
        }
      }

      return {
        ...current,
        [name]: nextValue,
        ...(name === 'fechaInicioLocal' ? { fechaInicioDirty: true } : null),
        ...(name === 'fechaFinLocal' ? { fechaFinDirty: true } : null),
      }
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    const nombre = String(formData.nombre || '').trim()
    const descripcion = String(formData.descripcion || '').trim()
    const tournamentFormType = normalizeTournamentFormType(formData.tipo)
    const tournamentType = resolveTournamentPayloadType(tournamentFormType)

    if (!nombre) {
      setErrorMessage('El torneo necesita un nombre.')
      return
    }

    if (!descripcion) {
      setErrorMessage('El torneo necesita una descripcion.')
      return
    }

    if (tournamentType === 'PVP') {
      const bracketSize = Number(formData.bracketSize)
      const difficultyKey = String(formData.difficultyKey || '').trim()
      const maxErrores = Number(formData.maxErrores)

      if (![4, 8, 16].includes(bracketSize)) {
        setErrorMessage('Debes seleccionar un bracket valido de 4, 8 o 16 jugadores.')
        return
      }

      if (!difficultyKey) {
        setErrorMessage('Debes seleccionar una dificultad PvP.')
        return
      }

      if (!Number.isFinite(maxErrores) || maxErrores < 0 || maxErrores > 99) {
        setErrorMessage('Debes definir un numero maximo de errores entre 0 y 99.')
        return
      }
    } else {
      const serieVersion =
        Number(resolveSerieVersionFromFormType(tournamentFormType, formData.serieVersion)) === 2
          ? 2
          : 1
      const numeroTableros = Number(formData.numeroTableros)
      const dificultad = String(formData.dificultad || '').trim()
      const duracionMaximaMin = Number(formData.duracionMaximaMin)

      if (serieVersion === 2 && ![1, 6, 12, 18].includes(numeroTableros)) {
        setErrorMessage('Debes escoger una serie valida de 1, 6, 12 o 18 tableros.')
        return
      }

      if (serieVersion === 2 && numeroTableros === 1 && !dificultad) {
        setErrorMessage('Debes seleccionar una dificultad cuando la serie tiene un solo tablero.')
        return
      }

      if (serieVersion === 1 && (!Number.isFinite(numeroTableros) || numeroTableros <= 0)) {
        setErrorMessage('Debes indicar un numero valido de tableros para la serie por tiempo.')
        return
      }

      if (serieVersion === 1 && !dificultad) {
        setErrorMessage('Debes seleccionar una dificultad para la serie por tiempo.')
        return
      }

      if (
        serieVersion === 1 &&
        (!Number.isFinite(duracionMaximaMin) || duracionMaximaMin <= 0)
      ) {
        setErrorMessage('Debes definir un tiempo maximo valido en minutos para la serie por tiempo.')
        return
      }
    }

    const payload = {
      nombre,
      descripcion,
      esPublico: Boolean(formData.esPublico),
      tipo: tournamentType,
      fechaInicio: fromDateTimeLocal(formData.fechaInicioLocal, {
        keepOriginal: !formData.fechaInicioDirty,
        originalRaw: formData.originalFechaInicioRaw,
      }),
      fechaFin: fromDateTimeLocal(formData.fechaFinLocal, {
        keepOriginal: !formData.fechaFinDirty,
        originalRaw: formData.originalFechaFinRaw,
      }),
      recurrencia: String(formData.recurrencia || 'NINGUNA').trim().toUpperCase(),
      configuracion: buildTournamentConfig(
        tournamentType,
        {
          serieVersion: resolveSerieVersionFromFormType(tournamentFormType, formData.serieVersion),
          numeroTableros: formData.numeroTableros,
          dificultad: formData.dificultad,
          duracionMaximaMin: formData.duracionMaximaMin,
          bracketMode: formData.bracketMode,
          bracketSize: formData.bracketSize,
          difficultyKey: formData.difficultyKey,
          maxErrores: formData.maxErrores,
        },
        formData.configExtras,
      ),
    }

    const fechaInicio = parseTournamentDateValue(payload.fechaInicio, { kind: 'schedule' })
    const fechaFin = parseTournamentDateValue(payload.fechaFin, { kind: 'schedule' })

    if (!fechaInicio || !fechaFin) {
      setErrorMessage('Las fechas del torneo no son validas.')
      return
    }

    if (fechaFin <= fechaInicio) {
      setErrorMessage('La fecha de fin debe ser posterior a la fecha de inicio.')
      return
    }

    try {
      await onSubmit(payload)
    } catch (error) {
      setErrorMessage(error.message || 'No se pudo guardar el torneo.')
    }
  }

  const isEditMode = mode === 'edit'
  const currentFormType = normalizeTournamentFormType(formData.tipo)
  const currentType = resolveTournamentPayloadType(currentFormType)
  const currentSerieVersion =
    Number(resolveSerieVersionFromFormType(currentFormType, formData.serieVersion)) === 2 ? 2 : 1
  const currentSerieBoardCount = Number(formData.numeroTableros)

  return (
    <form className="tournament-form" onSubmit={handleSubmit}>
      <div className="tournament-form-grid">
        <label className="auth-field">
          <span>Nombre</span>
          <input
            type="text"
            name="nombre"
            value={formData.nombre}
            onChange={handleInputChange}
            placeholder="Ej. Torneo relampago"
            disabled={busy}
            required
          />
        </label>

        <label className="auth-field">
          <span>Formato</span>
          <select
            name="tipo"
            value={formData.tipo}
            onChange={handleInputChange}
            disabled={busy}
          >
            {tournamentFormTypeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="auth-field tournament-form-field-full">
          <span>Descripcion</span>
          <textarea
            name="descripcion"
            value={formData.descripcion}
            onChange={handleInputChange}
            placeholder="Describe la dinamica, premio o reglas del torneo."
            disabled={busy}
            rows={4}
            required
          />
        </label>

        <label className="auth-field">
          <span>Fecha de inicio</span>
          <input
            type="datetime-local"
            name="fechaInicioLocal"
            value={formData.fechaInicioLocal}
            onChange={handleInputChange}
            disabled={busy}
            required
          />
        </label>

        <label className="auth-field">
          <span>Fecha de fin</span>
          <input
            type="datetime-local"
            name="fechaFinLocal"
            value={formData.fechaFinLocal}
            onChange={handleInputChange}
            disabled={busy}
            required
          />
        </label>

        <label className="auth-field">
          <span>Recurrencia</span>
          <select
            name="recurrencia"
            value={formData.recurrencia}
            onChange={handleInputChange}
            disabled={busy}
          >
            {tournamentRecurrenceOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <div className="auth-field tournament-visibility-toggle">
          <span>Visibilidad</span>
          <div className="tournament-toggle-row">
            <input
              id={`tournament-public-${mode}`}
              type="checkbox"
              name="esPublico"
              checked={formData.esPublico}
              onChange={handleInputChange}
              disabled={busy}
            />
            <label htmlFor={`tournament-public-${mode}`}>
              {formData.esPublico ? 'Torneo publico' : 'Torneo privado'}
            </label>
          </div>
          <small>
            {formData.esPublico
              ? 'Cualquier usuario autenticado puede inscribirse.'
              : 'El backend generara un codigo de acceso automaticamente.'}
          </small>
        </div>
      </div>

      <div className="tournament-form-section">
        <div className="section-heading tournament-inline-heading">
          <div>
            <p className="section-kicker">Reglas base</p>
            <h3>
              {currentType === 'PVP'
                ? isEditMode
                  ? 'Ajusta el bracket PvP'
                  : 'Define el bracket PvP'
                : isEditMode
                  ? 'Ajusta la serie oficial'
                  : 'Define la serie oficial'}
            </h3>
          </div>
        </div>

        {currentType === 'PVP' ? (
          <div className="tournament-form-grid">
            <label className="auth-field">
              <span>Dificultad PvP</span>
              <select
                name="difficultyKey"
                value={formData.difficultyKey}
                onChange={handleInputChange}
                disabled={busy}
                required
              >
                {pvpDifficultyOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="auth-field">
              <span>Cupos del bracket</span>
              <select
                name="bracketSize"
                value={formData.bracketSize}
                onChange={handleInputChange}
                disabled={busy}
                required
              >
                {pvpBracketSizeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="auth-field">
              <span>Formato de llave</span>
              <div className="tournament-static-field">Eliminacion simple</div>
            </div>

            <label className="auth-field">
              <span>Errores maximos</span>
              <input
                type="number"
                name="maxErrores"
                min="0"
                max="99"
                step="1"
                value={formData.maxErrores}
                onChange={handleInputChange}
                disabled={busy}
                required
              />
            </label>

            <div className="auth-field tournament-form-field-full">
              <span>Reglas fijas</span>
              <div className="tournament-static-field tournament-static-field--stacked">
                <strong>Esta fase prepara el torneo PvP.</strong>
                <span>Los brackets y cruces se activaran en el siguiente tramo.</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="tournament-form-grid">
            {currentSerieVersion === 1 ? (
              <>
                <label className="auth-field">
                  <span>Dificultad</span>
                  <select
                    name="dificultad"
                    value={formData.dificultad}
                    onChange={handleInputChange}
                    disabled={busy}
                    required
                  >
                    {sudokuDifficultyOptions
                      .filter((option) => option.value)
                      .map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="auth-field">
                  <span>Numero de tableros</span>
                  <input
                    type="number"
                    name="numeroTableros"
                    min="1"
                    step="1"
                    value={formData.numeroTableros}
                    onChange={handleInputChange}
                    disabled={busy}
                    required
                  />
                </label>

                <label className="auth-field">
                  <span>Tiempo maximo (min)</span>
                  <input
                    type="number"
                    name="duracionMaximaMin"
                    min="1"
                    step="1"
                    value={formData.duracionMaximaMin}
                    onChange={handleInputChange}
                    disabled={busy}
                    required
                  />
                </label>

                <div className="auth-field tournament-form-field-full">
                  <span>Reglas fijas</span>
                  <div className="tournament-static-field tournament-static-field--stacked">
                    <strong>Todos juegan la misma serie oficial de Sudokus.</strong>
                    <span>El puntaje final es la suma de los tableros que logres completar.</span>
                    <span>Si el tiempo se acaba, conservas el puntaje acumulado hasta ese momento.</span>
                  </div>
                </div>
              </>
            ) : (
              <>
            <label className="auth-field">
              <span>Serie de tableros</span>
              <select
                name="numeroTableros"
                value={formData.numeroTableros}
                onChange={handleInputChange}
                disabled={busy}
                required
              >
                {serieBoardCountOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {currentSerieBoardCount === 1 ? (
              <label className="auth-field">
                <span>Dificultad</span>
                <select
                  name="dificultad"
                  value={formData.dificultad}
                  onChange={handleInputChange}
                  disabled={busy}
                  required
                >
                  {sudokuDifficultyOptions
                    .filter((option) => option.value)
                    .map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <div className="auth-field">
                <span>Dificultad</span>
                <div className="tournament-static-field">
                  {currentSerieBoardCount === 18
                    ? 'Ascendente: tres tableros por cada dificultad.'
                    : currentSerieBoardCount === 12
                      ? 'Ascendente: dos tableros por cada dificultad.'
                      : 'Ascendente: un tablero por cada dificultad.'}
                </div>
              </div>
            )}

            <div className="auth-field tournament-form-field-full">
              <span>Reglas fijas</span>
              <div className="tournament-static-field tournament-static-field--stacked">
                <strong>Todos juegan la misma serie oficial de Sudokus.</strong>
                <span>1 tablero: eliges la dificultad manualmente.</span>
                <span>6 tableros: una partida por cada dificultad.</span>
                <span>12 tableros: dos partidas por cada dificultad.</span>
                <span>18 tableros: tres partidas por cada dificultad.</span>
                <span>Si dejas un reto inactivo por 4 horas, queda en 0 y avanza al siguiente.</span>
              </div>
            </div>
              </>
            )}
          </div>
        )}
      </div>

      {errorMessage ? <p className="status error">{errorMessage}</p> : null}

      <div className="tournament-form-actions">
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'Guardando...' : submitLabel}
        </button>
        <button
          className="btn ghost"
          type="button"
          disabled={busy}
          onClick={() => {
            setFormData(buildInitialFormState(initialTournament))
            setErrorMessage('')
          }}
        >
          Restablecer
        </button>
      </div>
    </form>
  )
}

export default TournamentForm
