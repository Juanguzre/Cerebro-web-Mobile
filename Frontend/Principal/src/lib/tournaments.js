export const tournamentStateOptions = [
  { value: 'BORRADOR', label: 'Borrador' },
  { value: 'PROGRAMADO', label: 'Programado' },
  { value: 'ACTIVO', label: 'Activo' },
  { value: 'PAUSADO', label: 'Pausado' },
  { value: 'FINALIZADO', label: 'Finalizado' },
  { value: 'CANCELADO', label: 'Cancelado' },
]

export const tournamentTypeOptions = [
  { value: 'SERIE', label: 'Serie de retos' },
  { value: 'PVP', label: 'PvP por brackets' },
]

export const tournamentFormTypeOptions = [
  { value: 'SERIE_ASCENDENTE', label: 'Serie de retos con dificultad ascendente' },
  { value: 'SERIE_TIEMPO', label: 'Serie por tiempo' },
  { value: 'PVP', label: 'PvP por brackets' },
]

export const serieModeOptions = [
  { value: '2', label: 'Serie de retos con dificultad ascendente' },
  { value: '1', label: 'Serie por tiempo' },
]

export const tournamentRecurrenceOptions = [
  { value: 'NINGUNA', label: 'Sin recurrencia' },
  { value: 'DIARIA', label: 'Diaria' },
  { value: 'SEMANAL', label: 'Semanal' },
  { value: 'MENSUAL', label: 'Mensual' },
]

export const sudokuDifficultyOptions = [
  { value: '', label: 'Sin definir' },
  { value: 'Principiante', label: 'Principiante' },
  { value: 'Iniciado', label: 'Iniciado' },
  { value: 'Intermedio', label: 'Intermedio' },
  { value: 'Avanzado', label: 'Avanzado' },
  { value: 'Experto', label: 'Experto' },
  { value: 'Profesional', label: 'Profesional' },
]

export const serieBoardCountOptions = [
  { value: '1', label: '1 tablero' },
  { value: '6', label: '6 tableros' },
  { value: '12', label: '12 tableros' },
  { value: '18', label: '18 tableros' },
]

export const pvpDifficultyOptions = [
  { value: 'muy-facil', label: 'Principiante' },
  { value: 'facil', label: 'Iniciado' },
  { value: 'medio', label: 'Intermedio' },
  { value: 'dificil', label: 'Avanzado' },
  { value: 'experto', label: 'Experto' },
  { value: 'maestro', label: 'Profesional' },
]

export const pvpBracketSizeOptions = [
  { value: '4', label: '4 jugadores' },
  { value: '8', label: '8 jugadores' },
  { value: '16', label: '16 jugadores' },
]

const SERIE_CONFIG_KEYS = [
  'serieVersion',
  'dificultad',
  'numeroTableros',
  'duracionMaximaMin',
]

const PVP_CONFIG_KEYS = ['bracketMode', 'bracketSize', 'difficultyKey', 'maxErrores']
const ALL_MANAGED_CONFIG_KEYS = [...new Set([...SERIE_CONFIG_KEYS, ...PVP_CONFIG_KEYS])]

const LEGACY_CONFIG_KEYS = [
  'maxParticipantes',
  'intentosMaximos',
  'pistasMaximas',
  'seedFija',
  'permitirEmpates',
  'numeroPistas',
  'pistasPermitidas',
  'tableros',
  'cantidadTableros',
  'maxErrors',
  'erroresMaximos',
]

const HIDDEN_CONFIG_KEYS = ['esOficial', 'bracketSnapshot']
const TIME_RANKING_VALUES = new Set([
  'TIEMPO',
  'TIME',
  'TIEMPO_ASC',
  'ASC_TIEMPO',
  'POR_TIEMPO',
  'MENOR_TIEMPO',
])
const COMPACT_TIME_RANKING_VALUES = new Set([
  'SOLO_NOMBRE_TIEMPO',
  'SOLO_TIEMPO',
  'NOMBRE_TIEMPO',
  'COMPACTO_TIEMPO',
  'NAME_TIME',
])

const PVP_DIFFICULTY_LABEL_BY_KEY = Object.fromEntries(
  pvpDifficultyOptions.map((option) => [option.value, option.label]),
)

const CONFIG_ENTRY_DEFINITIONS_BY_TYPE = {
  PVP: [
    {
      key: 'bracketMode',
      label: 'Bracket',
      format: (value) =>
        String(value || '').trim().toUpperCase() === 'ELIMINACION_SIMPLE'
          ? 'Eliminacion simple'
          : String(value),
    },
    {
      key: 'bracketSize',
      label: 'Cupos',
      format: (value) => `${value} jugadores`,
    },
    {
      key: 'difficultyKey',
      label: 'Dificultad PvP',
      format: (value) => PVP_DIFFICULTY_LABEL_BY_KEY[String(value || '').trim()] || String(value),
    },
    {
      key: 'maxErrores',
      label: 'Errores maximos',
      format: (value) => `${value} error(es)`,
    },
  ],
}

function resolveSerieConfigVersion(configuracion) {
  const config = isPlainObject(configuracion) ? configuracion : {}
  if (Number(config.serieVersion) === 2) return 2
  return 1
}

function formatSerieModeLabelFromVersion(serieVersion) {
  return Number(serieVersion) === 2
    ? 'Serie de retos con dificultad ascendente'
    : 'Serie por tiempo'
}

function formatSerieBoardCountLabel(totalBoards, serieVersion = 1) {
  const normalizedBoards = Number(totalBoards)
  if (Number(serieVersion) === 2) {
    if (normalizedBoards === 1) return '1 tablero'
    if (normalizedBoards === 6) return '6 tableros (uno por dificultad)'
    if (normalizedBoards === 12) return '12 tableros (dos por dificultad)'
    if (normalizedBoards === 18) return '18 tableros (tres por dificultad)'
  }

  if (normalizedBoards === 1) return '1 tablero'
  return `${normalizedBoards || totalBoards} tableros`
}

const LEGACY_TOURNAMENT_TYPE_LABELS = {
  PUNTOS: 'Puntos',
  TIEMPO: 'Tiempo',
  PVP: 'PvP',
}

const TOURNAMENT_TIME_ZONE = 'America/Bogota'
const TOURNAMENT_UTC_OFFSET = '-05:00'
const TOURNAMENT_DATE_KIND_SCHEDULE = 'schedule'
const TOURNAMENT_DATE_KIND_SYSTEM = 'system'

const tournamentDateTimePartsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TOURNAMENT_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const allowedTransitions = {
  BORRADOR: ['ACTIVO', 'CANCELADO'],
  PROGRAMADO: ['ACTIVO', 'PAUSADO', 'CANCELADO'],
  ACTIVO: ['PAUSADO', 'CANCELADO'],
  PAUSADO: ['ACTIVO', 'CANCELADO'],
  FINALIZADO: [],
  CANCELADO: [],
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function normalizeTournamentType(value) {
  return String(value || '').trim().toUpperCase() === 'PVP' ? 'PVP' : 'SERIE'
}

function normalizeConfigToken(value) {
  return String(value || '').trim().toUpperCase().replace(/[\s-]+/g, '_')
}

export function getTournamentRankingOrder(configuracion) {
  const config = isPlainObject(configuracion) ? configuracion : {}
  const normalized = normalizeConfigToken(
    config.rankingOrden ?? config.ordenRanking ?? config.rankingOrder,
  )
  return TIME_RANKING_VALUES.has(normalized) ? 'TIEMPO' : 'PUNTAJE'
}

export function shouldUseCompactTimeRanking(configuracion) {
  const config = isPlainObject(configuracion) ? configuracion : {}
  if (getTournamentRankingOrder(config) !== 'TIEMPO') return false

  const normalizedDisplay = normalizeConfigToken(
    config.rankingVista ?? config.vistaRanking ?? config.rankingDisplay,
  )
  return (
    config.rankingSoloNombreTiempo === true ||
    COMPACT_TIME_RANKING_VALUES.has(normalizedDisplay)
  )
}

export function normalizeTournamentFormType(value) {
  const normalized = String(value || '').trim().toUpperCase()
  if (normalized === 'PVP') return 'PVP'
  if (normalized === 'SERIE_TIEMPO') return 'SERIE_TIEMPO'
  return 'SERIE_ASCENDENTE'
}

export function resolveTournamentPayloadType(formType) {
  return normalizeTournamentFormType(formType) === 'PVP' ? 'PVP' : 'SERIE'
}

export function resolveSerieVersionFromFormType(formType, fallbackSerieVersion = '2') {
  const normalized = normalizeTournamentFormType(formType)
  if (normalized === 'SERIE_TIEMPO') return '1'
  if (normalized === 'SERIE_ASCENDENTE') return '2'
  return String(fallbackSerieVersion || '2')
}

export function resolveTournamentFormType(tournamentType, configuracion = {}) {
  const normalizedType = normalizeTournamentType(tournamentType)
  if (normalizedType === 'PVP') return 'PVP'
  return resolveSerieConfigVersion(configuracion) === 1 ? 'SERIE_TIEMPO' : 'SERIE_ASCENDENTE'
}

function getConfigDefinitionsByType(tournamentType) {
  return CONFIG_ENTRY_DEFINITIONS_BY_TYPE[normalizeTournamentType(tournamentType)] || []
}

function formatLabelFromValue(value) {
  const normalized = String(value || '').trim().toUpperCase()
  const option =
    tournamentStateOptions.find((item) => item.value === normalized) ||
    tournamentTypeOptions.find((item) => item.value === normalized) ||
    tournamentRecurrenceOptions.find((item) => item.value === normalized)

  if (option) return option.label
  if (LEGACY_TOURNAMENT_TYPE_LABELS[normalized]) return LEGACY_TOURNAMENT_TYPE_LABELS[normalized]
  if (!normalized) return 'Sin definir'
  return normalized.charAt(0) + normalized.slice(1).toLowerCase()
}

export function getTournamentFormDefaults() {
  const now = new Date()
  const start = new Date(now.getTime() + 60 * 60 * 1000)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)

  return {
    nombre: '',
    descripcion: '',
    esPublico: true,
    tipo: 'SERIE_ASCENDENTE',
    fechaInicioLocal: toDateTimeLocal(start.toISOString()),
    fechaFinLocal: toDateTimeLocal(end.toISOString()),
    recurrencia: 'NINGUNA',
    serieVersion: '2',
    numeroTableros: '6',
    dificultad: 'Intermedio',
    duracionMaximaMin: '15',
    bracketMode: 'ELIMINACION_SIMPLE',
    bracketSize: '8',
    difficultyKey: 'medio',
    maxErrores: '4',
  }
}

function normalizeTournamentDateInput(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''

  const withTimeSeparator = raw.includes(' ') ? raw.replace(' ', 'T') : raw
  const withExpandedTimezone = withTimeSeparator.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
  return withExpandedTimezone.replace(/\.(\d{3})\d+/, '.$1')
}

function resolveTournamentDateCandidate(normalizedValue, kind) {
  const hasExplicitTimezone = /(?:[zZ]|[+-]\d{2}:\d{2})$/.test(normalizedValue)
  const isoWithoutZonePattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/

  if (hasExplicitTimezone || !isoWithoutZonePattern.test(normalizedValue)) {
    return normalizedValue
  }

  return kind === TOURNAMENT_DATE_KIND_SCHEDULE
    ? `${normalizedValue}${TOURNAMENT_UTC_OFFSET}`
    : `${normalizedValue}Z`
}

function formatBogotaDateTimeLocal(date) {
  const parts = tournamentDateTimePartsFormatter
    .formatToParts(date)
    .reduce((accumulator, part) => {
      if (part.type !== 'literal') {
        accumulator[part.type] = part.value
      }
      return accumulator
    }, {})

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

export function parseTournamentDateValue(value, options = {}) {
  const normalized = normalizeTournamentDateInput(value)
  if (!normalized) return null

  const kind =
    options.kind === TOURNAMENT_DATE_KIND_SCHEDULE
      ? TOURNAMENT_DATE_KIND_SCHEDULE
      : TOURNAMENT_DATE_KIND_SYSTEM
  const candidate = resolveTournamentDateCandidate(normalized, kind)
  const parsed = new Date(candidate)

  if (Number.isNaN(parsed.getTime())) return null
  return parsed
}

export function getTournamentTimestamp(value, options = {}) {
  return parseTournamentDateValue(value, options)?.getTime() ?? 0
}

export function toDateTimeLocal(value) {
  const date = parseTournamentDateValue(value, { kind: TOURNAMENT_DATE_KIND_SCHEDULE })
  if (!date) return ''
  return formatBogotaDateTimeLocal(date)
}

export function fromDateTimeLocal(value, options = {}) {
  const raw = String(value || '').trim()
  if (!raw) return undefined

  if (options.keepOriginal && String(options.originalRaw || '').trim()) {
    return String(options.originalRaw).trim()
  }

  const localIsoNoZone = raw.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/)
  if (localIsoNoZone) return `${localIsoNoZone[0].slice(0, 16)}`

  const date = parseTournamentDateValue(raw, { kind: TOURNAMENT_DATE_KIND_SCHEDULE })
  if (!date) return undefined
  return formatBogotaDateTimeLocal(date)
}

export function formatTournamentDate(value, options = {}) {
  const raw = String(value || '').trim()
  if (!raw) return 'Sin definir'

  const date = parseTournamentDateValue(raw, options)
  if (!date) {
    return raw.replace('T', ' ')
  }

  return new Intl.DateTimeFormat('es-CO', {
    timeZone: TOURNAMENT_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function hasTournamentStarted(tournament, referenceDate = new Date()) {
  const start = parseTournamentDateValue(tournament?.fechaInicio, { kind: TOURNAMENT_DATE_KIND_SCHEDULE })
  if (!start) return true

  const current = referenceDate instanceof Date ? referenceDate : new Date(referenceDate)
  if (Number.isNaN(current.getTime())) return true

  return current.getTime() >= start.getTime()
}

function resolveTournamentStateContext(value, tournament) {
  if (isPlainObject(value) && !tournament) {
    return {
      normalized: String(value.estado || '').trim().toUpperCase(),
      tournament: value,
    }
  }

  return {
    normalized: String(value || tournament?.estado || '').trim().toUpperCase(),
    tournament: isPlainObject(tournament) ? tournament : null,
  }
}

export function formatTournamentState(value, tournament = null) {
  const { normalized, tournament: sourceTournament } = resolveTournamentStateContext(value, tournament)

  if (
    sourceTournament &&
    (normalized === 'ACTIVO' || normalized === 'PROGRAMADO') &&
    !hasTournamentStarted(sourceTournament)
  ) {
    return 'No ha iniciado'
  }

  if (normalized === 'PROGRAMADO') return 'No ha iniciado'
  if (normalized === 'ACTIVO' && sourceTournament) return 'Ya inicio'

  return formatLabelFromValue(normalized)
}

export function formatTournamentType(value) {
  return formatLabelFromValue(value)
}

export function formatTournamentModeLabel(tournament) {
  const tournamentType = normalizeTournamentType(tournament?.tipo)
  if (tournamentType === 'PVP') {
    return formatTournamentType(tournamentType)
  }

  return formatSerieModeLabelFromVersion(
    resolveSerieConfigVersion(tournament?.configuracion),
  )
}

export function formatTournamentRecurrence(value) {
  return formatLabelFromValue(value)
}

export function getTournamentVisibilityLabel(tournament) {
  return tournament?.esPublico === false ? 'Privado' : 'Publico'
}

export function getTournamentStatusTone(value, tournament = null) {
  const { normalized, tournament: sourceTournament } = resolveTournamentStateContext(value, tournament)
  if (
    sourceTournament &&
    (normalized === 'ACTIVO' || normalized === 'PROGRAMADO') &&
    !hasTournamentStarted(sourceTournament)
  ) {
    return 'info'
  }
  if (normalized === 'ACTIVO') return 'success'
  if (normalized === 'PROGRAMADO') return 'info'
  if (normalized === 'PAUSADO') return 'warning'
  if (normalized === 'CANCELADO') return 'danger'
  if (normalized === 'FINALIZADO') return 'muted'
  return 'draft'
}

export function getAllowedTournamentTransitions(value) {
  const normalized = String(value || '').trim().toUpperCase()
  return allowedTransitions[normalized] || []
}

export function canManageTournament(tournament, user) {
  const currentUserIds = [user?.id, user?.sub]
    .map((value) => String(value || '').trim())
    .filter(Boolean)
  const ownerId = String(tournament?.creadorId || '').trim()
  return Boolean(ownerId) && currentUserIds.includes(ownerId)
}

export function isOfficialTournament(tournament) {
  return tournament?.esOficial === true || tournament?.configuracion?.esOficial === true
}

export function isAvailableOfficialTournament(tournament) {
  const state = String(tournament?.estado || '').trim().toUpperCase()
  return isOfficialTournament(tournament) && (state === 'ACTIVO' || state === 'PROGRAMADO')
}

function isOpaqueUserId(value) {
  const normalized = String(value || '').trim()
  if (!normalized) return false
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(normalized)) {
    return true
  }
  return /^[A-Za-z0-9_-]{20,}$/.test(normalized) && !/\s/.test(normalized)
}

export function getTournamentOwnerLabel(tournament, user) {
  const ownerName = String(tournament?.creadorNombre || '').trim()
  const ownerId = String(tournament?.creadorId || '').trim()
  if (ownerName && ownerName !== ownerId && !isOpaqueUserId(ownerName)) return ownerName

  if (canManageTournament(tournament, user)) return String(user?.name || '').trim() || 'Tu'

  if (!ownerId) return 'Sin creador'
  return ownerId
}

export function buildTournamentInviteLink(tournamentId, codigoAcceso = '') {
  const normalizedTournamentId = String(tournamentId || '').trim()
  if (!normalizedTournamentId) return ''

  const rawBase = import.meta.env.BASE_URL || '/'
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const inviteUrl = new URL(`${normalizedBase}torneos/${normalizedTournamentId}`, `${origin}/`)
  const normalizedCode = String(codigoAcceso || '').trim()

  if (normalizedCode) {
    inviteUrl.searchParams.set('codigo', normalizedCode)
  }

  return inviteUrl.toString()
}

export function splitTournamentConfig(configuracion, tournamentType = 'SERIE') {
  const config = isPlainObject(configuracion) ? configuracion : {}
  const extras = {}
  const normalizedType = normalizeTournamentType(tournamentType)
  const serieVersion = resolveSerieConfigVersion(config)

  const common = {
    serieVersion: String(serieVersion),
    dificultad:
      Object.prototype.hasOwnProperty.call(config, 'dificultad') && config.dificultad !== null
        ? String(config.dificultad)
        : '',
    numeroTableros:
      Object.prototype.hasOwnProperty.call(config, 'numeroTableros') && config.numeroTableros !== null
        ? String(config.numeroTableros)
        : '',
    duracionMaximaMin:
      Object.prototype.hasOwnProperty.call(config, 'duracionMaximaMin') && config.duracionMaximaMin !== null
        ? String(config.duracionMaximaMin)
        : '',
    bracketMode:
      Object.prototype.hasOwnProperty.call(config, 'bracketMode') && config.bracketMode !== null
        ? String(config.bracketMode)
        : 'ELIMINACION_SIMPLE',
    bracketSize:
      Object.prototype.hasOwnProperty.call(config, 'bracketSize') && config.bracketSize !== null
        ? String(config.bracketSize)
        : '8',
    difficultyKey:
      Object.prototype.hasOwnProperty.call(config, 'difficultyKey') && config.difficultyKey !== null
        ? String(config.difficultyKey)
        : 'medio',
    maxErrores:
      Object.prototype.hasOwnProperty.call(config, 'maxErrores') && config.maxErrores !== null
        ? String(config.maxErrores)
        : Object.prototype.hasOwnProperty.call(config, 'maxErrors') && config.maxErrors !== null
          ? String(config.maxErrors)
          : Object.prototype.hasOwnProperty.call(config, 'erroresMaximos') && config.erroresMaximos !== null
            ? String(config.erroresMaximos)
        : '4',
  }

  Object.entries(config).forEach(([key, value]) => {
    if (!ALL_MANAGED_CONFIG_KEYS.includes(key) && !LEGACY_CONFIG_KEYS.includes(key)) {
      extras[key] = value
    }
  })

  if (normalizedType === 'PVP' && !common.bracketMode) {
    common.bracketMode = 'ELIMINACION_SIMPLE'
  }

  return { common, extras }
}

export function buildTournamentConfig(tournamentTypeOrCommon, commonValuesOrExtras = {}, maybeExtraValues = {}) {
  const hasExplicitType = typeof tournamentTypeOrCommon === 'string'
  const tournamentType = normalizeTournamentType(hasExplicitType ? tournamentTypeOrCommon : 'SERIE')
  const common = hasExplicitType ? commonValuesOrExtras || {} : tournamentTypeOrCommon || {}
  const extras = isPlainObject(hasExplicitType ? maybeExtraValues : commonValuesOrExtras)
    ? (hasExplicitType ? maybeExtraValues : commonValuesOrExtras)
    : {}
  const config = { ...extras }

  if (tournamentType === 'PVP') {
    const bracketSize = Number(common.bracketSize)
    const difficultyKey = String(common.difficultyKey || '').trim()
    const bracketMode = String(common.bracketMode || 'ELIMINACION_SIMPLE').trim().toUpperCase()
    const maxErrores = Number(common.maxErrores)

    config.bracketMode = bracketMode || 'ELIMINACION_SIMPLE'

    if (String(common.bracketSize || '').trim() && Number.isFinite(bracketSize)) {
      config.bracketSize = bracketSize
    }
    if (difficultyKey) {
      config.difficultyKey = difficultyKey
    }
    if (
      String(common.maxErrores ?? '').trim() &&
      Number.isFinite(maxErrores) &&
      maxErrores >= 0 &&
      maxErrores <= 99
    ) {
      config.maxErrores = Math.trunc(maxErrores)
    }

    return config
  }

  const numeroTableros = Number(common.numeroTableros)
  const hasExplicitLegacySerie =
    Number(common.serieVersion) === 1 || String(common.duracionMaximaMin || '').trim().length > 0
  const looksLikeAscendingSerie = [1, 6, 12, 18].includes(numeroTableros)
  const serieVersion =
    Number(common.serieVersion) === 2 || (!hasExplicitLegacySerie && looksLikeAscendingSerie)
      ? 2
      : 1

  config.serieVersion = serieVersion
  if (String(common.numeroTableros || '').trim() && Number.isFinite(numeroTableros)) {
    config.numeroTableros = numeroTableros
  }

  if (serieVersion === 2) {
    if (numeroTableros === 1 && String(common.dificultad || '').trim()) {
      config.dificultad = String(common.dificultad).trim()
    }
    return config
  }

  const duracionMaximaMin = Number(common.duracionMaximaMin)
  if (String(common.dificultad || '').trim()) {
    config.dificultad = String(common.dificultad).trim()
  }
  if (String(common.duracionMaximaMin || '').trim() && Number.isFinite(duracionMaximaMin)) {
    config.duracionMaximaMin = duracionMaximaMin
  }

  return config
}

export function summarizeTournamentConfig(configuracion, tournamentType = 'SERIE') {
  return describeTournamentConfig(configuracion, tournamentType)
    .map((item) => `${item.label}: ${item.value}`)
    .slice(0, 4)
}

function formatGenericConfigValue(value) {
  if (typeof value === 'boolean') return value ? 'Si' : 'No'
  if (value === null || value === undefined || value === '') return 'Sin definir'
  if (Array.isArray(value)) {
    return value.length ? value.map((item) => String(item)).join(', ') : '[]'
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value)
    } catch {
      return '[objeto]'
    }
  }

  return String(value)
}

export function describeTournamentConfig(configuracion, tournamentType = 'SERIE') {
  const config = isPlainObject(configuracion) ? configuracion : {}
  const entries = []
  const normalizedType = normalizeTournamentType(tournamentType)
  const serieVersion = resolveSerieConfigVersion(config)

  if (normalizedType === 'SERIE') {
    if (
      Object.prototype.hasOwnProperty.call(config, 'serieVersion') ||
      Object.prototype.hasOwnProperty.call(config, 'duracionMaximaMin') ||
      Object.prototype.hasOwnProperty.call(config, 'numeroTableros')
    ) {
      entries.push({
        key: 'serieVersion',
        label: 'Modo',
        value: formatSerieModeLabelFromVersion(serieVersion),
      })
    }

    if (Object.prototype.hasOwnProperty.call(config, 'numeroTableros') && config.numeroTableros !== null && config.numeroTableros !== '') {
      entries.push({
        key: 'numeroTableros',
        label: 'Serie',
        value: formatSerieBoardCountLabel(config.numeroTableros, serieVersion),
      })
    }

    if (Object.prototype.hasOwnProperty.call(config, 'dificultad') && config.dificultad !== null && config.dificultad !== '') {
      entries.push({
        key: 'dificultad',
        label: 'Dificultad',
        value: String(config.dificultad),
      })
    }

    if (serieVersion !== 2 && Object.prototype.hasOwnProperty.call(config, 'duracionMaximaMin') && config.duracionMaximaMin !== null && config.duracionMaximaMin !== '') {
      entries.push({
        key: 'duracionMaximaMin',
        label: 'Tiempo maximo',
        value: `${config.duracionMaximaMin} min`,
      })
    }
  }

  const definitions = getConfigDefinitionsByType(normalizedType)

  definitions.forEach((definition) => {
    if (!Object.prototype.hasOwnProperty.call(config, definition.key)) {
      return
    }

    const rawValue = config[definition.key]
    if (rawValue === undefined || rawValue === null || rawValue === '') {
      return
    }

    entries.push({
      key: definition.key,
      label: definition.label,
      value: definition.format(rawValue),
    })
  })

  Object.entries(config)
    .filter(([key, value]) => {
      if (ALL_MANAGED_CONFIG_KEYS.includes(key)) return false
      if (HIDDEN_CONFIG_KEYS.includes(key)) return false
      if (value === undefined || value === null || value === '') return false
      return true
    })
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey, 'es'))
    .forEach(([key, value]) => {
      entries.push({
        key,
        label: key,
        value: formatGenericConfigValue(value),
      })
    })

  return entries
}

export function stringifyTournamentExtras(extras) {
  if (!isPlainObject(extras) || !Object.keys(extras).length) {
    return '{}'
  }

  try {
    return JSON.stringify(extras, null, 2)
  } catch {
    return '{}'
  }
}

export function parseTournamentExtras(text) {
  const raw = String(text || '').trim()
  if (!raw) return {}

  const parsed = JSON.parse(raw)
  if (!isPlainObject(parsed)) {
    throw new Error('La configuracion avanzada debe ser un objeto JSON.')
  }
  return parsed
}
