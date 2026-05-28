import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RobleService } from 'src/roble/roble.service';
import { CreateTorneoDto } from './dto/create-torneo.dto';
import { CreateResultadoDto } from './dto/create-resultado.dto';
import { EstadoTorneo } from './enums/estado-torneo.enum';
import { generarCodigoAcceso } from 'src/common/utils/codigo-acceso.util';
import { UpdateTorneoDto } from './dto/update-torneo.dto';
import {
  calculateSudokuBoardScore,
  calculateSudokuSeriesAggregateScore,
  createSudokuSeriesProgress,
  createSudokuPuzzle,
  generateSudokuSolution,
  isSolvedSudokuBoard,
  resolveSudokuTournamentDifficulty,
  resolveSudokuTournamentSeed,
  type SudokuSeriesProgressState,
  validateSudokuBoardShape,
  validateSudokuNotesShape,
} from './utils/sudoku-tournament.util';

type TorneoRecord = {
  _id?: string;
  nombre: string;
  descripcion: string;
  creadorId: string;
  creadorNombre?: string | null;
  inscrito?: boolean;
  codigoAcceso: string | null;
  esPublico: boolean;
  estado: string;
  tipo: string;
  fechaInicio: string;
  fechaFin: string;
  recurrencia: string | null;
  configuracion: Record<string, unknown> | null;
  fechaCreacion: string;
};

type ParticipanteRecord = {
  _id?: string;
  torneoId: string;
  usuarioId: string;
  usuarioNombre?: string | null;
  fechaUnion: string;
};

type ResultadoRecord = {
  _id?: string;
  torneoId: string;
  usuarioId: string;
  usuarioNombre?: string | null;
  puntaje: number;
  tiempo: number;
  fechaRegistro: string;
  puestoFinal?: number | null;
  victorias?: number | null;
  resultadoPvp?: string | null;
};

type RankingSortMode = 'PUNTAJE' | 'TIEMPO';

type PerfilBasicoRecord = {
  _id?: string;
  usuarioId: string;
  nombre?: string | null;
};

type SudokuSeedRecord = {
  id?: string;
  _id?: string;
  seed?: string | number | null;
  dificultad?: string | null;
  huecos?: string | number | null;
};

type SesionTorneoRecord = {
  _id?: string;
  torneoId: string;
  usuarioId: string;
  usuarioNombre?: string | null;
  juegoId: string;
  estado: string;
  seed: string | null;
  seedId: string | null;
  intentoNumero: number;
  fechaInicio: string;
  fechaFin: string | null;
  tiempoTranscurrido: number | null;
  puntajeFinal: number | null;
  errores: number | null;
  pistasUsadas: number | null;
  serieProgress?: SudokuSeriesProgressState | null;
};

type TorneoSessionAuditRow = {
  usuarioId: string;
  usuarioNombre?: string | null;
  fechaUnion: string | null;
  sesiones: SesionTorneoRecord[];
  resultado: ResultadoRecord | null;
  estadoDiagnostico: string;
  detalleDiagnostico: string;
};

type TorneoSessionAuditResponse = {
  torneoId: string;
  generadoEn: string;
  errores: Record<string, string>;
  resumen: {
    inscritos: number;
    resultados: number;
    sesiones: number;
    conResultado: number;
    sinResultado: number;
    sinSesion: number;
    conSesionIniciada: number;
    conSesionFinalizada: number;
    conSesionExpirada: number;
    conSesionAbandonada: number;
    sesionesHuerfanas: number;
    resultadosHuerfanos: number;
  };
  participantes: TorneoSessionAuditRow[];
  sesionesHuerfanas: SesionTorneoRecord[];
  resultadosHuerfanos: ResultadoRecord[];
};

type SudokuTournamentBoardDefinition = {
  index: number;
  seed: string;
  seedId?: string | null;
  difficultyKey?: string;
  difficultyLabel?: string;
  holes?: number;
};

type SudokuTournamentRules = {
  juegoId: 'sudoku';
  difficultyKey: string;
  difficultyLabel: string;
  holes: number;
  seed: string;
  seedId: string | null;
  hintLimit: 0;
  timeLimitSeconds: number;
  attemptLimit: number;
  boardCount: number;
  boards: SudokuTournamentBoardDefinition[];
  torneoTipo: string;
  serieVersion?: number;
  progressionMode?: 'LEGACY' | 'ASCENDENTE';
  boardTimeoutSeconds?: number | null;
};

type TournamentSessionCompletionSummary = {
  outcome: 'FINALIZADA' | 'EXPIRADA';
  elapsedSeconds: number;
  score: number;
  timeLimitSeconds: number | null;
  completedBoards: number;
  totalBoards: number;
};

type StartTournamentSessionResponse = {
  tournament: TorneoRecord;
  session: SesionTorneoRecord;
  game: SudokuTournamentRules;
  resumed: boolean;
  notice?: string | null;
  completedOutcome?: TournamentSessionCompletionSummary | null;
};

type FinishTournamentSessionResponse = {
  tournament: TorneoRecord;
  session: SesionTorneoRecord;
  result: ResultadoRecord | null;
  outcome: 'FINALIZADA' | 'EXPIRADA';
  elapsedSeconds: number;
  score: number;
  timeLimitSeconds: number | null;
  completedBoards: number;
  totalBoards: number;
};

type AdvanceTournamentSeriesBoardResponse = {
  tournament: TorneoRecord;
  session: SesionTorneoRecord;
  game: SudokuTournamentRules;
  boardOutcome:
    | 'COMPLETADO'
    | 'OMITIDO'
    | 'VENCIDO'
    | 'SIGUIENTE_INICIADO'
    | 'PAUSADO'
    | 'REANUDADO';
  boardScore: number;
  totalScore: number;
  completedBoards: number;
  totalBoards: number;
  nextBoardNumber: number | null;
  nextBoardStarted: boolean;
  notice?: string | null;
  completedOutcome?: TournamentSessionCompletionSummary | null;
};

type HistorialParticipacionRecord = TorneoRecord & {
  fechaUnion: string | null;
  miPosicion: number | null;
  miPuntaje: number | null;
  miTiempo: number | null;
  miFechaRegistro: string | null;
  miResultadoPvp?: string | null;
};

type PvpPlacementRecord = {
  userId: string;
  userName: string;
  wins: number;
  place: number;
  resultLabel: string;
};

type PvpBracketSlot = 'A' | 'B';

type PvpBracketMatchRecord = {
  _id?: string;
  torneoId: string;
  rondaNumero: number;
  rondaTitulo: string;
  matchNumero: number;
  estado: string;
  jugadorAId: string | null;
  jugadorANombre?: string | null;
  jugadorBId: string | null;
  jugadorBNombre?: string | null;
  ganadorId: string | null;
  ganadorNombre?: string | null;
  siguienteRondaNumero: number | null;
  siguienteMatchNumero: number | null;
  siguienteSlot: PvpBracketSlot | null;
  pvpMatchId: string | null;
  fechaCreacion: string;
  fechaActualizacion: string;
};

type PvpBracketMatchView = {
  matchId: string | null;
  roundNumber: number;
  roundTitle: string;
  matchNumber: number;
  status: string;
  playerA: {
    userId: string | null;
    name: string;
  };
  playerB: {
    userId: string | null;
    name: string;
  };
  winner: {
    userId: string | null;
    name: string;
  } | null;
  nextMatch: {
    roundNumber: number;
    matchNumber: number;
    slot: PvpBracketSlot;
  } | null;
  pvpMatchId: string | null;
};

type PvpBracketRoundView = {
  roundNumber: number;
  title: string;
  matches: PvpBracketMatchView[];
};

type PvpBracketView = {
  torneoId: string;
  tournamentType: string;
  bracketMode: string;
  bracketSize: number;
  generatedAt: string | null;
  rounds: PvpBracketRoundView[];
};

type PvpBackendMatchPayload = {
  _id?: string;
  torneoId?: string | null;
  difficultyKey?: string | null;
  jugador1Id?: string | null;
  jugador2Id?: string | null;
  estado?: string | null;
  maxErrores?: number | null;
};

type OpenTournamentPvpMatchResponse = {
  tournamentId: string;
  pvpMatchId: string;
  difficultyKey: string;
  maxErrores: number | null;
  shouldAutoJoin: boolean;
  matchPath: string;
  bracketMatch: PvpBracketMatchView;
};

type SyncTournamentPvpMatchPayload = {
  externalMatchId: string;
  torneoId?: string | null;
  status: string;
  winnerUserId?: string | null;
};

@Injectable()
export class TorneosService {
  private readonly TABLE_TORNEOS = 'Torneos';
  private readonly TABLE_PARTICIPANTES = 'Participantes';
  private readonly TABLE_RESULTADOS = 'ResultadosTorneo';
  private readonly TABLE_SESIONES = 'SesionesTorneo';
  private readonly TABLE_SEEDS_SUDOKU = 'seedsSudoku';
  private readonly TABLE_PVP_BRACKET = 'BracketTorneoPvp';
  private readonly PVP_BRACKET_SNAPSHOT_KEY = 'bracketSnapshot';
  private readonly SESSION_STATUS_INICIADA = 'INICIADA';
  private readonly SESSION_STATUS_FINALIZADA = 'FINALIZADA';
  private readonly SESSION_STATUS_ABANDONADA = 'ABANDONADA';
  private readonly SESSION_STATUS_EXPIRADA = 'EXPIRADA';
  private readonly TOURNAMENT_GAME_SUDOKU = 'sudoku';
  private readonly TOURNAMENT_TYPE_SERIE = 'SERIE';
  private readonly TOURNAMENT_TYPE_PVP = 'PVP';
  private readonly DEFAULT_TOURNAMENT_DURATION_MINUTES = 15;
  private readonly DEFAULT_TOURNAMENT_BOARD_COUNT = 1;
  private readonly SERIE_V2_BOARD_COUNT_OPTIONS = [1, 6, 12, 18] as const;
  private readonly SERIE_V2_CONFIG_VERSION = 2;
  private readonly SERIE_V2_BOARD_TIMEOUT_SECONDS = 4 * 60 * 60;
  private readonly ASCENDING_SUDOKU_DIFFICULTY_KEYS = [
    'muy-facil',
    'facil',
    'medio',
    'dificil',
    'experto',
    'maestro',
  ] as const;
  private readonly DEFAULT_PVP_BRACKET_SIZE = 8;
  private readonly DEFAULT_PVP_DIFFICULTY_KEY = 'medio';
  private readonly DEFAULT_PVP_BRACKET_MODE = 'ELIMINACION_SIMPLE';
  private readonly PVP_MAX_ERRORES_UPPER_BOUND = 99;
  private readonly DEFAULT_PVP_BACKEND_BASE_URL = 'http://localhost:3001';
  private readonly PVP_BRACKET_SIZES = [4, 8, 16] as const;
  private readonly PVP_BRACKET_STATUS_PENDING = 'PENDIENTE';
  private readonly PVP_BRACKET_STATUS_READY = 'LISTO';
  private readonly PVP_BRACKET_STATUS_FINISHED = 'FINALIZADO';
  private readonly RANKING_SORT_SCORE: RankingSortMode = 'PUNTAJE';
  private readonly RANKING_SORT_TIME: RankingSortMode = 'TIEMPO';
  private readonly RANKING_DISPLAY_NAME_TIME = 'SOLO_NOMBRE_TIEMPO';
  private readonly PVP_DIFFICULTY_LABEL_BY_KEY: Record<string, string> = {
    'muy-facil': 'Principiante',
    facil: 'Iniciado',
    medio: 'Intermedio',
    dificil: 'Avanzado',
    experto: 'Experto',
    maestro: 'Profesional',
  };

  constructor(private readonly roble: RobleService) {}

  private isPlainObject(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  private isAdminRole(userRole?: string): boolean {
    return String(userRole ?? '').trim().toLowerCase() === 'admin';
  }

  private canManageTournament(
    torneo: TorneoRecord,
    usuarioId: string,
    userRole?: string,
  ): boolean {
    return torneo.creadorId === usuarioId || this.isAdminRole(userRole);
  }

  private toUpperSafe(value: unknown): string {
    if (typeof value !== 'string') return '';
    return value.trim().toUpperCase();
  }

  private normalizeUserId(value: unknown): string {
    return String(value ?? '').trim();
  }

  private toSafeInteger(value: unknown): number | null {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return null;
    }
    return Math.trunc(parsed);
  }

  private getTournamentConfig(
    torneo: Pick<TorneoRecord, 'configuracion'>,
  ): Record<string, unknown> {
    return this.isPlainObject(torneo.configuracion) ? torneo.configuracion : {};
  }

  private normalizeRankingSortMode(value: unknown): RankingSortMode {
    const normalized = this.toUpperSafe(value).replace(/[\s-]+/g, '_');
    if (
      [
        'TIEMPO',
        'TIME',
        'TIEMPO_ASC',
        'ASC_TIEMPO',
        'POR_TIEMPO',
        'MENOR_TIEMPO',
      ].includes(normalized)
    ) {
      return this.RANKING_SORT_TIME;
    }

    return this.RANKING_SORT_SCORE;
  }

  private getRankingSortMode(
    torneo: Pick<TorneoRecord, 'configuracion'>,
  ): RankingSortMode {
    const config = this.getTournamentConfig(torneo);
    return this.normalizeRankingSortMode(
      config.rankingOrden ?? config.ordenRanking ?? config.rankingOrder,
    );
  }

  private sanitizeRankingPreferences(
    config: Record<string, unknown>,
  ): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    const rawRankingOrder =
      config.rankingOrden ?? config.ordenRanking ?? config.rankingOrder;
    const rawRankingDisplay =
      config.rankingVista ?? config.vistaRanking ?? config.rankingDisplay;
    const normalizedDisplay = this.toUpperSafe(rawRankingDisplay).replace(
      /[\s-]+/g,
      '_',
    );

    if (rawRankingOrder !== undefined) {
      sanitized.rankingOrden = this.normalizeRankingSortMode(rawRankingOrder);
    }

    if (
      config.rankingSoloNombreTiempo === true ||
      [
        'SOLO_NOMBRE_TIEMPO',
        'SOLO_TIEMPO',
        'NOMBRE_TIEMPO',
        'COMPACTO_TIEMPO',
        'NAME_TIME',
      ].includes(normalizedDisplay)
    ) {
      sanitized.rankingVista = this.RANKING_DISPLAY_NAME_TIME;
    }

    return sanitized;
  }

  private sanitizeTournamentConfigForViewer(
    torneo: Pick<TorneoRecord, 'configuracion'>,
  ): Record<string, unknown> | null {
    if (!this.isPlainObject(torneo.configuracion)) {
      return torneo.configuracion ?? null;
    }

    const sanitizedConfig = { ...torneo.configuracion };
    delete sanitizedConfig[this.PVP_BRACKET_SNAPSHOT_KEY];
    return sanitizedConfig;
  }

  private resolvePositiveLimit(value: unknown): number | null {
    const parsed = this.toSafeInteger(value);
    if (parsed === null || parsed <= 0) {
      return null;
    }
    return parsed;
  }

  private parseTournamentType(
    value: unknown,
    options: { fallback?: string; strict?: boolean } = {},
  ): string {
    const normalized = this.toUpperSafe(value);
    if (!normalized) {
      return options.fallback ?? this.TOURNAMENT_TYPE_SERIE;
    }

    if (
      normalized === this.TOURNAMENT_TYPE_SERIE ||
      normalized === this.TOURNAMENT_TYPE_PVP
    ) {
      return normalized;
    }

    if (options.strict) {
      throw new BadRequestException(
        'El tipo de torneo debe ser SERIE o PVP.',
      );
    }

    return options.fallback ?? this.TOURNAMENT_TYPE_SERIE;
  }

  private getTournamentType(torneo: Pick<TorneoRecord, 'tipo'>): string {
    return this.parseTournamentType(torneo.tipo);
  }

  private isPvpTournament(torneo: Pick<TorneoRecord, 'tipo'>): boolean {
    return this.getTournamentType(torneo) === this.TOURNAMENT_TYPE_PVP;
  }

  private resolvePvpDifficultyKey(value: unknown): string | null {
    const raw = String(value ?? '').trim();
    if (!raw) return null;

    const directKey = raw.toLowerCase();
    if (this.PVP_DIFFICULTY_LABEL_BY_KEY[directKey]) {
      return directKey;
    }

    const byLabel = Object.entries(this.PVP_DIFFICULTY_LABEL_BY_KEY).find(
      ([, label]) => label.toLowerCase() === raw.toLowerCase(),
    );
    return byLabel?.[0] ?? null;
  }

  private resolvePvpBracketSize(value: unknown): number | null {
    const parsed = this.resolvePositiveLimit(value);
    if (parsed === null) return null;
    return this.PVP_BRACKET_SIZES.includes(parsed as (typeof this.PVP_BRACKET_SIZES)[number])
      ? parsed
      : null;
  }

  private resolvePvpMaxErrores(value: unknown): number | null {
    if (value === undefined || value === null || value === '') return null;
    const parsed = this.toSafeInteger(value);
    if (
      parsed === null ||
      parsed < 0 ||
      parsed > this.PVP_MAX_ERRORES_UPPER_BOUND
    ) {
      return null;
    }
    return parsed;
  }

  private resolveSerieBoardCount(
    value: unknown,
    options: { allowLegacy?: boolean } = {},
  ): number | null {
    const parsed = this.resolvePositiveLimit(value);
    if (parsed === null) return null;
    if (
      this.SERIE_V2_BOARD_COUNT_OPTIONS.includes(
        parsed as (typeof this.SERIE_V2_BOARD_COUNT_OPTIONS)[number],
      )
    ) {
      return parsed;
    }

    return options.allowLegacy ? parsed : null;
  }

  private isSerieTournamentV2Config(config: Record<string, unknown>): boolean {
    return this.toSafeInteger(config.serieVersion) === this.SERIE_V2_CONFIG_VERSION;
  }

  private sanitizeSerieTournamentConfig(
    config: Record<string, unknown>,
    strictMode: boolean,
  ): Record<string, unknown> {
    const rawDifficulty = String(config.dificultad ?? '').trim();
    const resolvedDurationMinutes = this.resolvePositiveLimit(config.duracionMaximaMin);
    const resolvedBoardCount = this.resolveSerieBoardCount(
      config.numeroTableros ?? config.cantidadTableros ?? config.tableros,
      { allowLegacy: true },
    );
    const requestedSerieVersion = this.toSafeInteger(config.serieVersion);
    const isExplicitLegacyConfig =
      requestedSerieVersion === 1 ||
      Object.prototype.hasOwnProperty.call(config, 'duracionMaximaMin');
    const looksLikeSerieV2Config =
      resolvedBoardCount !== null &&
      this.SERIE_V2_BOARD_COUNT_OPTIONS.includes(
        resolvedBoardCount as (typeof this.SERIE_V2_BOARD_COUNT_OPTIONS)[number],
      );
    const isSerieV2 =
      requestedSerieVersion === this.SERIE_V2_CONFIG_VERSION ||
      (!isExplicitLegacyConfig &&
        (this.isSerieTournamentV2Config(config) || looksLikeSerieV2Config));

    if (strictMode && isSerieV2 && resolvedBoardCount === null) {
      throw new BadRequestException(
        'Debes escoger una serie valida de 1, 6, 12 o 18 tableros.',
      );
    }

    if (strictMode && isSerieV2 && resolvedBoardCount === 1 && !rawDifficulty) {
      throw new BadRequestException(
        'Debes seleccionar una dificultad cuando la serie tiene un solo tablero.',
      );
    }

    const difficulty = resolveSudokuTournamentDifficulty(rawDifficulty);

    if (isSerieV2) {
      return {
        serieVersion: this.SERIE_V2_CONFIG_VERSION,
        numeroTableros:
          resolvedBoardCount ?? this.DEFAULT_TOURNAMENT_BOARD_COUNT,
        ...(resolvedBoardCount === 1 ? { dificultad: difficulty.label } : {}),
        esOficial: config.esOficial === true,
        ...this.sanitizeRankingPreferences(config),
      };
    }

    if (strictMode && resolvedDurationMinutes === null) {
      throw new BadRequestException(
        'Debes definir la duracion maxima en minutos para la serie por tiempo.',
      );
    }

    return {
      serieVersion: 1,
      duracionMaximaMin:
        resolvedDurationMinutes ?? this.DEFAULT_TOURNAMENT_DURATION_MINUTES,
      dificultad: difficulty.label,
      numeroTableros:
        resolvedBoardCount ?? this.DEFAULT_TOURNAMENT_BOARD_COUNT,
      esOficial: config.esOficial === true,
      ...this.sanitizeRankingPreferences(config),
    };
  }

  private sanitizePvpTournamentConfig(
    config: Record<string, unknown>,
    strictMode: boolean,
  ): Record<string, unknown> {
    const resolvedDifficultyKey = this.resolvePvpDifficultyKey(
      config.difficultyKey ?? config.dificultad,
    );
    const resolvedBracketSize = this.resolvePvpBracketSize(
      config.bracketSize ?? config.maxParticipantes ?? config.cupos,
    );
    const hasMaxErrores = ['maxErrores', 'maxErrors', 'erroresMaximos'].some(
      (key) => Object.prototype.hasOwnProperty.call(config, key),
    );
    const resolvedMaxErrores = this.resolvePvpMaxErrores(
      config.maxErrores ?? config.maxErrors ?? config.erroresMaximos,
    );
    const bracketMode = this.toUpperSafe(
      config.bracketMode ?? config.formato ?? this.DEFAULT_PVP_BRACKET_MODE,
    );

    if (strictMode && !resolvedDifficultyKey) {
      throw new BadRequestException(
        'Debes seleccionar una dificultad valida para el torneo PvP.',
      );
    }

    if (strictMode && resolvedBracketSize === null) {
      throw new BadRequestException(
        'Debes configurar un bracket valido de 4, 8 o 16 jugadores.',
      );
    }

    if (strictMode && hasMaxErrores && resolvedMaxErrores === null) {
      throw new BadRequestException(
        'Debes configurar un numero maximo de errores entre 0 y 99 para el torneo PvP.',
      );
    }

    if (
      strictMode &&
      bracketMode &&
      bracketMode !== this.DEFAULT_PVP_BRACKET_MODE
    ) {
      throw new BadRequestException(
        'Por ahora solo se soporta eliminacion simple en torneos PvP.',
      );
    }

    const sanitizedConfig: Record<string, unknown> = {
      bracketMode: this.DEFAULT_PVP_BRACKET_MODE,
      bracketSize: resolvedBracketSize ?? this.DEFAULT_PVP_BRACKET_SIZE,
      difficultyKey:
        resolvedDifficultyKey ?? this.DEFAULT_PVP_DIFFICULTY_KEY,
      esOficial: config.esOficial === true,
    };

    if (resolvedMaxErrores !== null) {
      sanitizedConfig.maxErrores = resolvedMaxErrores;
    }

    const existingSnapshot = this.readStoredPvpBracketSnapshotFromConfig(config);
    if (existingSnapshot) {
      sanitizedConfig[this.PVP_BRACKET_SNAPSHOT_KEY] = existingSnapshot;
    }

    return sanitizedConfig;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }

  private isMissingPvpBracketTableError(error: unknown): boolean {
    const message = this.getErrorMessage(error).toLowerCase();
    return (
      message.includes(this.TABLE_PVP_BRACKET.toLowerCase()) &&
      (message.includes('does not exist') ||
        message.includes('no existe') ||
        message.includes('42p01') ||
        message.includes('relation'))
    );
  }

  private readStoredPvpBracketSnapshotFromConfig(
    config: Record<string, unknown>,
  ): PvpBracketView | null {
    const snapshot = config[this.PVP_BRACKET_SNAPSHOT_KEY];
    if (!this.isPlainObject(snapshot)) {
      return null;
    }

    const rounds = Array.isArray(snapshot.rounds) ? snapshot.rounds : [];
    const generatedAt =
      typeof snapshot.generatedAt === 'string' ? snapshot.generatedAt : null;
    const torneoId =
      typeof snapshot.torneoId === 'string' ? snapshot.torneoId : '';
    const tournamentType =
      typeof snapshot.tournamentType === 'string'
        ? snapshot.tournamentType
        : this.TOURNAMENT_TYPE_PVP;
    const bracketMode =
      typeof snapshot.bracketMode === 'string'
        ? snapshot.bracketMode
        : this.DEFAULT_PVP_BRACKET_MODE;
    const bracketSize =
      this.resolvePvpBracketSize(snapshot.bracketSize) ??
      this.DEFAULT_PVP_BRACKET_SIZE;

    return {
      torneoId,
      tournamentType,
      bracketMode,
      bracketSize,
      generatedAt,
      rounds: rounds as PvpBracketRoundView[],
    };
  }

  private readStoredPvpBracketSnapshot(
    torneo: Pick<TorneoRecord, '_id' | 'tipo' | 'configuracion'>,
  ): PvpBracketView | null {
    const config = this.getTournamentConfig(torneo);
    const snapshot = this.readStoredPvpBracketSnapshotFromConfig(config);
    if (!snapshot) {
      return null;
    }

    return {
      ...snapshot,
      torneoId: snapshot.torneoId || String(torneo._id || '').trim(),
      tournamentType: this.getTournamentType(torneo),
      bracketMode:
        String(snapshot.bracketMode || '').trim().toUpperCase() ||
        this.DEFAULT_PVP_BRACKET_MODE,
      bracketSize:
        this.resolvePvpBracketSize(snapshot.bracketSize) ??
        this.DEFAULT_PVP_BRACKET_SIZE,
    };
  }

  private async persistStoredPvpBracketSnapshot(
    accessToken: string,
    torneo: TorneoRecord,
    bracket: PvpBracketView,
  ): Promise<PvpBracketView> {
    if (!torneo._id) {
      return bracket;
    }

    const currentConfig = this.getTournamentConfig(torneo);
    await this.roble.update<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
      '_id',
      torneo._id,
      {
        configuracion: {
          ...currentConfig,
          [this.PVP_BRACKET_SNAPSHOT_KEY]: bracket,
        },
      },
    );

    return bracket;
  }

  private sanitizeTournamentConfig(
    value: unknown,
    options: { strict?: boolean; tournamentType?: unknown } = {},
  ): Record<string, unknown> {
    const config = this.isPlainObject(value) ? value : {};
    const strictMode = options.strict === true;
    const tournamentType = this.parseTournamentType(
      options.tournamentType,
      { fallback: this.TOURNAMENT_TYPE_SERIE },
    );

    if (tournamentType === this.TOURNAMENT_TYPE_PVP) {
      return this.sanitizePvpTournamentConfig(config, strictMode);
    }

    return this.sanitizeSerieTournamentConfig(config, strictMode);
  }

  private normalizeSudokuSeedValue(value: unknown): string | null {
    if (value === undefined || value === null) return null;
    const normalized = String(value).trim();
    if (!normalized) return null;

    if (/^-?\d+(\.\d+)?$/.test(normalized)) {
      const asNumber = Number(normalized);
      return Number.isFinite(asNumber) ? String(asNumber) : normalized;
    }

    return normalized;
  }

  private getSudokuSeedRecordId(record: SudokuSeedRecord): string | null {
    return this.normalizeUserId(record?.id) || this.normalizeUserId(record?._id) || null;
  }

  private resolveSudokuSeedHoles(
    record: SudokuSeedRecord,
    difficulty: { label: string },
  ): number {
    const parsed = Number(record.huecos);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.floor(parsed);
    }

    throw new BadRequestException(
      `El valor de huecos para "${difficulty.label}" es invalido en seedsSudoku.`,
    );
  }

  private async readSudokuSeedsByDifficulty(
    accessToken: string,
    difficulty: { key: string; label: string },
  ): Promise<SudokuSeedRecord[]> {
    const byLabel = await this.roble.read<SudokuSeedRecord>(
      accessToken,
      this.TABLE_SEEDS_SUDOKU,
      { dificultad: difficulty.label },
    );

    if (Array.isArray(byLabel) && byLabel.length) {
      return byLabel;
    }

    if (difficulty.key && difficulty.key !== difficulty.label) {
      const byKey = await this.roble.read<SudokuSeedRecord>(
        accessToken,
        this.TABLE_SEEDS_SUDOKU,
        { dificultad: difficulty.key },
      );

      if (Array.isArray(byKey) && byKey.length) {
        return byKey;
      }
    }

    throw new BadRequestException(
      `No hay seeds configuradas para la dificultad "${difficulty.label}" en seedsSudoku.`,
    );
  }

  private pickOfficialSudokuSeedRecord(
    rows: SudokuSeedRecord[],
    selectionSource: string,
    occurrenceOffset: number,
    difficulty: { label: string },
  ): SudokuSeedRecord {
    const candidates = rows
      .filter((row) => this.normalizeSudokuSeedValue(row?.seed))
      .sort((left, right) => {
        const leftKey = `${this.getSudokuSeedRecordId(left) ?? ''}:${this.normalizeSudokuSeedValue(left.seed) ?? ''}`;
        const rightKey = `${this.getSudokuSeedRecordId(right) ?? ''}:${this.normalizeSudokuSeedValue(right.seed) ?? ''}`;
        return leftKey.localeCompare(rightKey, 'en');
      });

    if (!candidates.length) {
      throw new BadRequestException(
        `Las seeds configuradas para "${difficulty.label}" no tienen valores validos.`,
      );
    }

    const selector = Number(
      resolveSudokuTournamentSeed(undefined, selectionSource),
    );
    const baseIndex =
      Math.abs(Math.trunc(Number.isFinite(selector) ? selector : 0)) %
      candidates.length;
    return candidates[(baseIndex + occurrenceOffset) % candidates.length];
  }

  private buildOfficialSudokuBoardDefinition(
    record: SudokuSeedRecord,
    difficulty: { key: string; label: string; holes: number },
    index: number,
  ): SudokuTournamentBoardDefinition {
    const seed = this.normalizeSudokuSeedValue(record.seed);
    if (!seed) {
      throw new BadRequestException(
        `La seed seleccionada para "${difficulty.label}" es invalida.`,
      );
    }

    return {
      index,
      seed,
      seedId: this.getSudokuSeedRecordId(record),
      difficultyKey: difficulty.key,
      difficultyLabel: difficulty.label,
      holes: this.resolveSudokuSeedHoles(record, difficulty),
    };
  }

  private resolveSerieBoardDifficulty(
    boardCount: number,
    boardIndex: number,
    selectedDifficulty?: unknown,
  ): { key: string; label: string; holes: number } {
    if (boardCount === 1) {
      return resolveSudokuTournamentDifficulty(selectedDifficulty);
    }

    const difficultyCount = this.ASCENDING_SUDOKU_DIFFICULTY_KEYS.length;
    const difficultyIndex =
      boardCount > difficultyCount && boardCount % difficultyCount === 0
        ? Math.min(
            difficultyCount - 1,
            Math.floor(boardIndex / (boardCount / difficultyCount)),
          )
        : boardIndex % difficultyCount;
    const difficultyKey = this.ASCENDING_SUDOKU_DIFFICULTY_KEYS[difficultyIndex];
    return resolveSudokuTournamentDifficulty(difficultyKey);
  }

  private async buildTournamentBoardDefinitions(
    accessToken: string,
    args: {
      torneo: Pick<TorneoRecord, '_id' | 'nombre' | 'fechaInicio'>;
      boardCount: number;
      selectionSource: string;
      fixedDifficulty?: {
        key: string;
        label: string;
        holes: number;
      };
      selectedDifficulty?: unknown;
    },
  ): Promise<SudokuTournamentBoardDefinition[]> {
    const rowsByDifficulty = new Map<string, Promise<SudokuSeedRecord[]>>();
    const occurrenceByDifficulty = new Map<string, number>();

    const readRows = (difficulty: { key: string; label: string }) => {
      const cacheKey = difficulty.label;
      const cached = rowsByDifficulty.get(cacheKey);
      if (cached) return cached;

      const rowsPromise = this.readSudokuSeedsByDifficulty(accessToken, difficulty);
      rowsByDifficulty.set(cacheKey, rowsPromise);
      return rowsPromise;
    };

    const boards: SudokuTournamentBoardDefinition[] = [];
    for (let index = 0; index < args.boardCount; index += 1) {
      const difficulty =
        args.fixedDifficulty ??
        this.resolveSerieBoardDifficulty(
          args.boardCount,
          index,
          args.selectedDifficulty,
        );
      const occurrenceKey = difficulty.key;
      const occurrence = occurrenceByDifficulty.get(occurrenceKey) ?? 0;
      occurrenceByDifficulty.set(occurrenceKey, occurrence + 1);

      const rows = await readRows(difficulty);
      const selectionSource = [
        args.selectionSource,
        args.torneo._id ?? args.torneo.nombre,
        args.torneo.fechaInicio,
        difficulty.key,
      ]
        .filter(Boolean)
        .join(':');
      const record = this.pickOfficialSudokuSeedRecord(
        rows,
        selectionSource,
        occurrence,
        difficulty,
      );
      boards.push(this.buildOfficialSudokuBoardDefinition(record, difficulty, index + 1));
    }

    return boards;
  }

  private parseTournamentDate(value: unknown): Date | null {
    const raw = String(value ?? '').trim();
    if (!raw) {
      return null;
    }

    const isoWithoutZonePattern =
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
    const normalized = isoWithoutZonePattern.test(raw) ? `${raw}-05:00` : raw;
    const parsed = new Date(normalized);

    if (Number.isNaN(parsed.getTime())) {
      return null;
    }

    return parsed;
  }

  private async getTournamentRules(
    accessToken: string,
    torneo: TorneoRecord,
  ): Promise<SudokuTournamentRules> {
    const tournamentType = this.getTournamentType(torneo);
    if (tournamentType !== this.TOURNAMENT_TYPE_SERIE) {
      throw new BadRequestException(
        'Los torneos PvP aun no habilitan sesiones de Sudoku.',
      );
    }

    const config = this.sanitizeTournamentConfig(this.getTournamentConfig(torneo), {
      tournamentType,
    });
    const boardCount =
      this.resolvePositiveLimit(config.numeroTableros) ??
      this.DEFAULT_TOURNAMENT_BOARD_COUNT;
    const selectionSource = [
      String(config.seedFija ?? '').trim() || null,
      torneo._id ?? torneo.nombre,
      torneo.fechaInicio,
      String(config.dificultad ?? boardCount),
    ]
      .filter(Boolean)
      .join(':');

    if (this.isSerieTournamentV2Config(config)) {
      const boards = await this.buildTournamentBoardDefinitions(accessToken, {
        torneo,
        boardCount,
        selectionSource,
        selectedDifficulty: config.dificultad,
      });
      const firstBoard = boards[0];

      return {
        juegoId: this.TOURNAMENT_GAME_SUDOKU,
        difficultyKey: firstBoard?.difficultyKey ?? 'medio',
        difficultyLabel: firstBoard?.difficultyLabel ?? 'Intermedio',
        holes: firstBoard?.holes ?? 40,
        seed: firstBoard.seed,
        seedId: firstBoard.seedId ?? null,
        hintLimit: 0,
        timeLimitSeconds: this.SERIE_V2_BOARD_TIMEOUT_SECONDS,
        attemptLimit: 1,
        boardCount,
        boards,
        torneoTipo: tournamentType,
        serieVersion: this.SERIE_V2_CONFIG_VERSION,
        progressionMode: 'ASCENDENTE',
        boardTimeoutSeconds: this.SERIE_V2_BOARD_TIMEOUT_SECONDS,
      };
    }

    const difficulty = resolveSudokuTournamentDifficulty(config.dificultad);
    const timeLimitMinutes =
      this.resolvePositiveLimit(config.duracionMaximaMin) ??
      this.DEFAULT_TOURNAMENT_DURATION_MINUTES;
    const boards = await this.buildTournamentBoardDefinitions(accessToken, {
      torneo,
      boardCount,
      selectionSource,
      fixedDifficulty: difficulty,
    });
    const firstBoard = boards[0];

    return {
      juegoId: this.TOURNAMENT_GAME_SUDOKU,
      difficultyKey: difficulty.key,
      difficultyLabel: difficulty.label,
      holes: difficulty.holes,
      seed: firstBoard.seed,
      seedId: firstBoard.seedId ?? null,
      hintLimit: 0,
      timeLimitSeconds: timeLimitMinutes * 60,
      attemptLimit: 1,
      boardCount,
      boards,
      torneoTipo: tournamentType,
      serieVersion: 1,
      progressionMode: 'LEGACY',
      boardTimeoutSeconds: null,
    };
  }

  private buildSerieV2SessionProgress(
    rules: SudokuTournamentRules,
    startedAt: string,
  ): SudokuSeriesProgressState {
    if (rules.serieVersion !== this.SERIE_V2_CONFIG_VERSION) {
      throw new BadRequestException(
        'La sesion por tablero solo aplica a la nueva serie ascendente.',
      );
    }

    return createSudokuSeriesProgress({
      boards: rules.boards.map((board, index) => ({
        index: board.index || index + 1,
        seed: board.seed,
        seedId: board.seedId ?? null,
        difficultyKey: board.difficultyKey || rules.difficultyKey,
        difficultyLabel: board.difficultyLabel || rules.difficultyLabel,
        holes: Number(board.holes) || rules.holes,
      })),
      startedAt,
      boardTimeoutSeconds:
        rules.boardTimeoutSeconds ?? this.SERIE_V2_BOARD_TIMEOUT_SECONDS,
    });
  }

  private cloneSerieProgress(
    progress: SudokuSeriesProgressState,
  ): SudokuSeriesProgressState {
    return {
      ...progress,
      boards: progress.boards.map((board) => ({ ...board })),
    };
  }

  private serializeSerieProgress(progress: SudokuSeriesProgressState): string {
    const payload = {
      v: this.SERIE_V2_CONFIG_VERSION,
      c: progress.currentBoardIndex,
      a: progress.accumulatedScore,
      t: progress.boardTimeoutSeconds,
      b: progress.boards.map((board) => ({
        s: board.status,
        sa: board.startedAt,
        da: board.deadlineAt,
        pa: board.pausedAt,
        ca: board.completedAt,
        bs: board.boardState,
        ns: board.notesState,
        e: board.elapsedSeconds,
        p: board.score,
        r: board.errorCount,
        h: board.hintsUsed,
      })),
    };

    return `serie-v2:${Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')}`;
  }

  private decodeSerieProgress(
    serializedValue: unknown,
    rules: SudokuTournamentRules,
    startedAt: string,
  ): SudokuSeriesProgressState | null {
    const raw = String(serializedValue ?? '').trim();
    if (!raw.startsWith('serie-v2:')) {
      return null;
    }

    try {
      const encodedPayload = raw.slice('serie-v2:'.length);
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as {
        v?: number;
        c?: number;
        a?: number;
        t?: number;
        b?: Array<{
          s?: string;
          sa?: string | null;
          da?: string | null;
          pa?: string | null;
          ca?: string | null;
          bs?: unknown;
          ns?: unknown;
          e?: number;
          p?: number;
          r?: number;
          h?: number;
        }>;
      };

      if (Number(parsed?.v) !== this.SERIE_V2_CONFIG_VERSION) {
        return null;
      }

      const baseProgress = this.buildSerieV2SessionProgress(rules, startedAt);
      const serializedBoards = Array.isArray(parsed?.b) ? parsed.b : [];

      return {
        ...baseProgress,
        currentBoardIndex: Math.max(
          0,
          Math.trunc(Number(parsed?.c) || 0),
        ),
        accumulatedScore: Math.max(
          0,
          Math.trunc(Number(parsed?.a) || 0),
        ),
        boardTimeoutSeconds: Math.max(
          1,
          Math.trunc(
            Number(parsed?.t || baseProgress.boardTimeoutSeconds) ||
              baseProgress.boardTimeoutSeconds,
          ),
        ),
        boards: baseProgress.boards.map((board, index) => {
          const serializedBoard = serializedBoards[index] ?? {};
          return {
            ...board,
            status:
              serializedBoard.s === 'COMPLETADO' ||
              serializedBoard.s === 'OMITIDO' ||
              serializedBoard.s === 'VENCIDO' ||
              serializedBoard.s === 'EN_CURSO'
                ? serializedBoard.s
                : 'PENDIENTE',
            startedAt:
              typeof serializedBoard.sa === 'string' ? serializedBoard.sa : null,
            deadlineAt:
              typeof serializedBoard.da === 'string' ? serializedBoard.da : null,
            pausedAt:
              typeof serializedBoard.pa === 'string' ? serializedBoard.pa : null,
            completedAt:
              typeof serializedBoard.ca === 'string' ? serializedBoard.ca : null,
            boardState: validateSudokuBoardShape(serializedBoard.bs),
            notesState: validateSudokuNotesShape(serializedBoard.ns),
            elapsedSeconds: Math.max(
              0,
              Math.trunc(Number(serializedBoard.e) || 0),
            ),
            score: Math.max(0, Math.trunc(Number(serializedBoard.p) || 0)),
            errorCount: Math.max(
              0,
              Math.trunc(Number(serializedBoard.r) || 0),
            ),
            hintsUsed: Math.max(
              0,
              Math.trunc(Number(serializedBoard.h) || 0),
            ),
          };
        }),
      };
    } catch {
      return null;
    }
  }

  private withHydratedSerieSession(
    session: SesionTorneoRecord,
    rules: SudokuTournamentRules,
    progress?: SudokuSeriesProgressState | null,
  ): SesionTorneoRecord {
    const hydratedProgress =
      progress ??
      session.serieProgress ??
      this.decodeSerieProgress(session.seedId, rules, session.fechaInicio) ??
      null;

    return {
      ...session,
      seedId: rules.seedId,
      serieProgress: hydratedProgress,
    };
  }

  private getSerieProgress(
    session: SesionTorneoRecord,
    rules: SudokuTournamentRules,
  ): SudokuSeriesProgressState {
    const progress = session.serieProgress;
    if (progress?.version === this.SERIE_V2_CONFIG_VERSION) {
      return this.cloneSerieProgress(progress);
    }

    const decodedProgress = this.decodeSerieProgress(
      session.seedId,
      rules,
      session.fechaInicio,
    );
    if (decodedProgress) {
      return decodedProgress;
    }

    return this.buildSerieV2SessionProgress(rules, session.fechaInicio);
  }

  private countCompletedSerieBoards(progress: SudokuSeriesProgressState): number {
    return progress.boards.reduce(
      (total, board) => total + (board.status === 'COMPLETADO' ? 1 : 0),
      0,
    );
  }

  private getSerieAccumulatedErrors(progress: SudokuSeriesProgressState): number {
    return progress.boards.reduce(
      (total, board) => total + Math.max(0, Math.trunc(Number(board.errorCount) || 0)),
      0,
    );
  }

  private getSerieAccumulatedHints(progress: SudokuSeriesProgressState): number {
    return progress.boards.reduce(
      (total, board) => total + Math.max(0, Math.trunc(Number(board.hintsUsed) || 0)),
      0,
    );
  }

  private getSerieAccumulatedElapsedSeconds(
    progress: SudokuSeriesProgressState,
  ): number {
    return progress.boards.reduce(
      (total, board) => total + Math.max(0, Math.trunc(Number(board.elapsedSeconds) || 0)),
      0,
    );
  }

  private getSerieCurrentBoardIndex(progress: SudokuSeriesProgressState): number {
    const configuredIndex = Math.trunc(Number(progress.currentBoardIndex) || 0);
    if (
      configuredIndex >= 0 &&
      configuredIndex < progress.boards.length &&
      progress.boards[configuredIndex]
    ) {
      return configuredIndex;
    }

    const nextPendingIndex = progress.boards.findIndex(
      (board) =>
        board.status === 'PENDIENTE' || board.status === 'EN_CURSO',
    );
    return nextPendingIndex >= 0 ? nextPendingIndex : Math.max(0, progress.boards.length - 1);
  }

  private getSerieBoardElapsedSeconds(
    board: SudokuSeriesProgressState['boards'][number],
    referenceDate = new Date(),
  ): number {
    const storedElapsed = Math.max(
      0,
      Math.trunc(Number(board.elapsedSeconds) || 0),
    );
    const startedAt = this.parseTournamentDate(board.startedAt);
    if (!startedAt) {
      return storedElapsed;
    }

    if (board.status !== 'EN_CURSO') {
      return storedElapsed;
    }

    if (this.parseTournamentDate(board.pausedAt)) {
      return storedElapsed;
    }

    const computedElapsed = Math.max(
      0,
      Math.floor((referenceDate.getTime() - startedAt.getTime()) / 1000),
    );
    return Math.max(storedElapsed, computedElapsed);
  }

  private isSerieBoardPaused(
    board: SudokuSeriesProgressState['boards'][number] | null | undefined,
  ): boolean {
    return Boolean(
      board &&
        board.status === 'EN_CURSO' &&
        this.parseTournamentDate(board.pausedAt),
    );
  }

  private pauseSerieBoard(
    board: SudokuSeriesProgressState['boards'][number],
    boardState: number[][],
    notesState: number[][][],
    errorCount: number | null | undefined = board.errorCount,
    hintsUsed: number | null | undefined = board.hintsUsed,
    referenceDate = new Date(),
  ): void {
    board.elapsedSeconds = this.getSerieBoardElapsedSeconds(board, referenceDate);
    board.pausedAt = referenceDate.toISOString();
    board.boardState = boardState.map((row) => [...row]);
    board.notesState = notesState.map((row) => row.map((cell) => [...cell]));
    board.errorCount = Math.max(0, Math.trunc(Number(errorCount) || 0));
    board.hintsUsed = Math.max(0, Math.trunc(Number(hintsUsed) || 0));
  }

  private resumeSerieBoard(
    progress: SudokuSeriesProgressState,
    boardIndex: number,
    referenceDate = new Date(),
  ): void {
    const targetBoard = progress.boards[boardIndex];
    if (!targetBoard) {
      return;
    }

    const elapsedSeconds = this.getSerieBoardElapsedSeconds(
      targetBoard,
      referenceDate,
    );
    const remainingSeconds = Math.max(
      1,
      Math.trunc(Number(progress.boardTimeoutSeconds) || 0) - elapsedSeconds,
    );

    targetBoard.status = 'EN_CURSO';
    targetBoard.elapsedSeconds = elapsedSeconds;
    targetBoard.startedAt = new Date(
      referenceDate.getTime() - elapsedSeconds * 1000,
    ).toISOString();
    targetBoard.deadlineAt = new Date(
      referenceDate.getTime() + remainingSeconds * 1000,
    ).toISOString();
    targetBoard.pausedAt = null;
  }

  private startSerieBoard(
    progress: SudokuSeriesProgressState,
    boardIndex: number,
    referenceDate = new Date(),
  ): void {
    const targetBoard = progress.boards[boardIndex];
    if (!targetBoard) {
      return;
    }

    const startedAt = referenceDate.toISOString();
    targetBoard.status = 'EN_CURSO';
    targetBoard.startedAt = startedAt;
    targetBoard.deadlineAt = new Date(
      referenceDate.getTime() + progress.boardTimeoutSeconds * 1000,
    ).toISOString();
    targetBoard.pausedAt = null;
    targetBoard.completedAt = null;
    targetBoard.boardState = null;
    targetBoard.notesState = null;
    targetBoard.elapsedSeconds = 0;
    targetBoard.score = 0;
    targetBoard.errorCount = 0;
    targetBoard.hintsUsed = 0;
    progress.currentBoardIndex = boardIndex;
  }

  private getNextPendingSerieBoardIndex(
    progress: SudokuSeriesProgressState,
    afterIndex: number,
  ): number {
    for (let index = afterIndex + 1; index < progress.boards.length; index += 1) {
      if (progress.boards[index]?.status === 'PENDIENTE') {
        return index;
      }
    }

    return -1;
  }

  private buildSerieCompletionSummary(
    progress: SudokuSeriesProgressState,
    outcome: 'FINALIZADA' | 'EXPIRADA',
  ): TournamentSessionCompletionSummary {
    return {
      outcome,
      elapsedSeconds: this.getSerieAccumulatedElapsedSeconds(progress),
      score: Math.max(0, Math.trunc(Number(progress.accumulatedScore) || 0)),
      timeLimitSeconds: null,
      completedBoards: this.countCompletedSerieBoards(progress),
      totalBoards: progress.totalBoards || progress.boards.length,
    };
  }

  private async getTournamentParticipantCount(
    accessToken: string,
    torneoId: string,
  ): Promise<number> {
    const participantes = await this.roble.read<ParticipanteRecord>(
      accessToken,
      this.TABLE_PARTICIPANTES,
      { torneoId },
    );
    return participantes.length;
  }

  private getPvpBracketSizeForTournament(
    torneo: Pick<TorneoRecord, 'tipo' | 'configuracion'>,
  ): number | null {
    if (!this.isPvpTournament(torneo)) {
      return null;
    }

    const config = this.sanitizeTournamentConfig(this.getTournamentConfig(torneo), {
      tournamentType: torneo.tipo,
    });
    return this.resolvePvpBracketSize(config.bracketSize);
  }

  private async isPvpTournamentFull(
    accessToken: string,
    torneo: TorneoRecord,
  ): Promise<boolean> {
    const bracketSize = this.getPvpBracketSizeForTournament(torneo);
    if (bracketSize === null || !torneo._id) {
      return false;
    }

    const currentParticipants = await this.getTournamentParticipantCount(
      accessToken,
      torneo._id,
    );
    return currentParticipants >= bracketSize;
  }

  private async getTournamentParticipantCountPublic(
    torneoId: string,
  ): Promise<number> {
    const participantes = await this.roble.readWithServiceAccount<ParticipanteRecord>(
      this.TABLE_PARTICIPANTES,
      { torneoId },
    );
    return participantes.length;
  }

  private async isPvpTournamentFullPublic(torneo: TorneoRecord): Promise<boolean> {
    const bracketSize = this.getPvpBracketSizeForTournament(torneo);
    if (bracketSize === null || !torneo._id) {
      return false;
    }

    const currentParticipants = await this.getTournamentParticipantCountPublic(
      torneo._id,
    );
    return currentParticipants >= bracketSize;
  }

  private getPvpBracketRoundTitle(playersInRound: number, roundNumber: number): string {
    if (playersInRound === 16) return 'Octavos de final';
    if (playersInRound === 8) return 'Cuartos de final';
    if (playersInRound === 4) return 'Semifinal';
    if (playersInRound === 2) return 'Final';
    return `Ronda ${roundNumber}`;
  }

  private getPvpBracketPlayerName(
    userId: string | null,
    userName?: string | null,
  ): string {
    const normalizedUserId = this.normalizeUserId(userId);
    const normalizedUserName = this.normalizeDisplayName(userName, normalizedUserId);
    if (normalizedUserName) return normalizedUserName;
    if (normalizedUserId) return normalizedUserId;
    return 'Por definir';
  }

  private buildEmptyPvpBracketView(
    torneo: TorneoRecord,
    config?: Record<string, unknown>,
  ): PvpBracketView {
    const resolvedConfig =
      config ??
      this.sanitizeTournamentConfig(torneo.configuracion, {
        tournamentType: torneo.tipo,
      });
    return {
      torneoId: String(torneo._id || '').trim(),
      tournamentType: this.getTournamentType(torneo),
      bracketMode:
        String(resolvedConfig.bracketMode || '').trim().toUpperCase() ||
        this.DEFAULT_PVP_BRACKET_MODE,
      bracketSize:
        this.resolvePvpBracketSize(resolvedConfig.bracketSize) ??
        this.DEFAULT_PVP_BRACKET_SIZE,
      generatedAt: null,
      rounds: [],
    };
  }

  private sortPvpBracketMatches(
    rows: PvpBracketMatchRecord[],
  ): PvpBracketMatchRecord[] {
    return [...rows].sort((left, right) => {
      if (left.rondaNumero !== right.rondaNumero) {
        return left.rondaNumero - right.rondaNumero;
      }
      return left.matchNumero - right.matchNumero;
    });
  }

  private async listPvpBracketMatches(
    accessToken: string,
    torneoId: string,
  ): Promise<PvpBracketMatchRecord[]> {
    try {
      const rows = await this.roble.read<PvpBracketMatchRecord>(
        accessToken,
        this.TABLE_PVP_BRACKET,
        { torneoId },
      );
      return this.sortPvpBracketMatches(rows);
    } catch (error) {
      if (this.isMissingPvpBracketTableError(error)) {
        return [];
      }
      throw error;
    }
  }

  private async attachPvpBracketNames(
    rows: PvpBracketMatchRecord[],
    options: { accessToken?: string } = {},
  ): Promise<PvpBracketMatchRecord[]> {
    if (!rows.length) return rows;

    const userIds = new Set<string>();
    rows.forEach((row) => {
      [row.jugadorAId, row.jugadorBId, row.ganadorId].forEach((userId) => {
        const normalizedUserId = this.normalizeUserId(userId);
        if (normalizedUserId) userIds.add(normalizedUserId);
      });
    });

    const userNames = await this.resolveUserNamesById(userIds, options);
    return rows.map((row) => {
      const jugadorAId = this.normalizeUserId(row.jugadorAId) || null;
      const jugadorBId = this.normalizeUserId(row.jugadorBId) || null;
      const ganadorId = this.normalizeUserId(row.ganadorId) || null;
      return {
        ...row,
        jugadorANombre:
          userNames.get(jugadorAId ?? '') ||
          this.normalizeDisplayName(row.jugadorANombre, jugadorAId),
        jugadorBNombre:
          userNames.get(jugadorBId ?? '') ||
          this.normalizeDisplayName(row.jugadorBNombre, jugadorBId),
        ganadorNombre:
          userNames.get(ganadorId ?? '') ||
          this.normalizeDisplayName(row.ganadorNombre, ganadorId),
      };
    });
  }

  private buildPvpBracketView(
    torneo: TorneoRecord,
    rows: PvpBracketMatchRecord[],
  ): PvpBracketView {
    const config = this.sanitizeTournamentConfig(torneo.configuracion, {
      tournamentType: torneo.tipo,
    });
    const orderedRows = this.sortPvpBracketMatches(rows);
    const roundsMap = new Map<number, PvpBracketRoundView>();

    orderedRows.forEach((row) => {
      if (!roundsMap.has(row.rondaNumero)) {
        roundsMap.set(row.rondaNumero, {
          roundNumber: row.rondaNumero,
          title: row.rondaTitulo,
          matches: [],
        });
      }

      roundsMap.get(row.rondaNumero)?.matches.push({
        matchId: row._id ?? null,
        roundNumber: row.rondaNumero,
        roundTitle: row.rondaTitulo,
        matchNumber: row.matchNumero,
        status: row.estado,
        playerA: {
          userId: this.normalizeUserId(row.jugadorAId) || null,
          name: this.getPvpBracketPlayerName(row.jugadorAId, row.jugadorANombre),
        },
        playerB: {
          userId: this.normalizeUserId(row.jugadorBId) || null,
          name: this.getPvpBracketPlayerName(row.jugadorBId, row.jugadorBNombre),
        },
        winner:
          this.normalizeUserId(row.ganadorId) || row.ganadorNombre
            ? {
                userId: this.normalizeUserId(row.ganadorId) || null,
                name: this.getPvpBracketPlayerName(
                  row.ganadorId,
                  row.ganadorNombre,
                ),
              }
            : null,
        nextMatch:
          row.siguienteRondaNumero && row.siguienteMatchNumero && row.siguienteSlot
            ? {
                roundNumber: row.siguienteRondaNumero,
                matchNumber: row.siguienteMatchNumero,
                slot: row.siguienteSlot,
              }
            : null,
        pvpMatchId: row.pvpMatchId ?? null,
      });
    });

    return {
      torneoId: String(torneo._id || '').trim(),
      tournamentType: this.getTournamentType(torneo),
      bracketMode:
        String(config.bracketMode || '').trim().toUpperCase() ||
        this.DEFAULT_PVP_BRACKET_MODE,
      bracketSize:
        this.resolvePvpBracketSize(config.bracketSize) ??
        this.DEFAULT_PVP_BRACKET_SIZE,
      generatedAt: orderedRows[0]?.fechaCreacion ?? null,
      rounds: Array.from(roundsMap.values()).sort(
        (left, right) => left.roundNumber - right.roundNumber,
      ),
    };
  }

  private getPvpBackendBaseUrl(): string {
    const configuredBaseUrl =
      process.env.CONTENEDOR2_BASE_URL ??
      process.env.PVP_BASE_URL ??
      this.DEFAULT_PVP_BACKEND_BASE_URL;

    return String(configuredBaseUrl).trim().replace(/\/+$/, '');
  }

  private parseJsonResponse(text: string): unknown {
    const normalized = String(text ?? '').trim();
    if (!normalized) {
      return null;
    }

    try {
      return JSON.parse(normalized);
    } catch {
      return normalized;
    }
  }

  private getExternalServiceErrorMessage(
    payload: unknown,
    fallbackMessage: string,
  ): string {
    if (!payload || typeof payload !== 'object') {
      return fallbackMessage;
    }

    const rawMessage =
      'message' in payload ? (payload as { message?: unknown }).message : null;

    if (Array.isArray(rawMessage)) {
      const normalized = rawMessage
        .map((value) => String(value ?? '').trim())
        .filter(Boolean);
      if (normalized.length) {
        return normalized.join('. ');
      }
    }

    const directMessage = String(rawMessage ?? '').trim();
    if (directMessage) {
      return directMessage;
    }

    return fallbackMessage;
  }

  private getHttpErrorStatus(error: unknown): number | null {
    if (error instanceof HttpException) {
      return error.getStatus();
    }

    return null;
  }

  private async callPvpService<T>(
    accessToken: string,
    path: string,
    options: {
      method?: 'GET' | 'POST';
      body?: unknown;
      fallbackMessage: string;
    },
  ): Promise<T> {
    const normalizedPath = String(path ?? '').replace(/^\/+/, '');
    const url = `${this.getPvpBackendBaseUrl()}/${normalizedPath}`;
    const method = options.method ?? 'GET';
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body:
          options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
    } catch {
      throw new HttpException(
        {
          statusCode: 502,
          message: options.fallbackMessage,
        },
        502,
      );
    }

    const rawText = await response.text();
    const payload = this.parseJsonResponse(rawText);

    if (!response.ok) {
      throw new HttpException(
        {
          statusCode: response.status,
          message: this.getExternalServiceErrorMessage(
            payload,
            options.fallbackMessage,
          ),
        },
        response.status,
      );
    }

    return payload as T;
  }

  private getPvpDifficultyKeyForTournament(
    torneo: Pick<TorneoRecord, 'tipo' | 'configuracion'>,
  ): string {
    const config = this.sanitizeTournamentConfig(torneo.configuracion, {
      tournamentType: torneo.tipo,
    });

    return (
      this.resolvePvpDifficultyKey(config.difficultyKey) ??
      this.DEFAULT_PVP_DIFFICULTY_KEY
    );
  }

  private getPvpMaxErroresForTournament(
    torneo: Pick<TorneoRecord, 'tipo' | 'configuracion'>,
  ): number | null {
    const config = this.sanitizeTournamentConfig(torneo.configuracion, {
      tournamentType: torneo.tipo,
    });

    return this.resolvePvpMaxErrores(config.maxErrores);
  }

  private isReadyBracketMatchForUser(
    match: PvpBracketMatchView,
    usuarioId: string,
  ): boolean {
    const normalizedUserId = this.normalizeUserId(usuarioId);
    if (!normalizedUserId) {
      return false;
    }

    if (this.toUpperSafe(match.status) !== this.PVP_BRACKET_STATUS_READY) {
      return false;
    }

    return [match.playerA.userId, match.playerB.userId]
      .map((value) => this.normalizeUserId(value))
      .includes(normalizedUserId);
  }

  private findReadyPvpBracketMatchForUser(
    bracket: PvpBracketView,
    usuarioId: string,
  ): PvpBracketMatchView | null {
    for (const round of bracket.rounds ?? []) {
      for (const match of round.matches ?? []) {
        if (this.isReadyBracketMatchForUser(match, usuarioId)) {
          return match;
        }
      }
    }

    return null;
  }

  private buildTournamentPvpMatchPath(
    tournamentId: string,
    pvpMatchId: string,
    difficultyKey: string,
    shouldAutoJoin: boolean,
  ): string {
    const params = new URLSearchParams({
      torneoId: tournamentId,
      difficultyKey,
    });

    if (shouldAutoJoin) {
      params.set('join', '1');
    }

    return `/pvp/${encodeURIComponent(pvpMatchId)}?${params.toString()}`;
  }

  private cloneBracketWithAssignedPvpMatch(
    bracket: PvpBracketView,
    targetMatch: PvpBracketMatchView,
    pvpMatchId: string,
  ): PvpBracketView {
    const normalizedPvpMatchId = String(pvpMatchId ?? '').trim();
    return {
      ...bracket,
      rounds: (bracket.rounds ?? []).map((round) => ({
        ...round,
        matches: (round.matches ?? []).map((match) => {
          const isTarget =
            match.roundNumber === targetMatch.roundNumber &&
            match.matchNumber === targetMatch.matchNumber;

          if (!isTarget) {
            return match;
          }

          return {
            ...match,
            pvpMatchId: normalizedPvpMatchId || null,
          };
        }),
      })),
    };
  }

  private findBracketMatchByRoundAndNumber(
    bracket: PvpBracketView,
    roundNumber: number,
    matchNumber: number,
  ): PvpBracketMatchView | null {
    for (const round of bracket.rounds ?? []) {
      for (const match of round.matches ?? []) {
        if (
          match.roundNumber === roundNumber &&
          match.matchNumber === matchNumber
        ) {
          return match;
        }
      }
    }

    return null;
  }

  private findBracketMatchByPvpMatchId(
    bracket: PvpBracketView,
    pvpMatchId: string,
  ): PvpBracketMatchView | null {
    const normalizedPvpMatchId = String(pvpMatchId ?? '').trim();
    if (!normalizedPvpMatchId) {
      return null;
    }

    for (const round of bracket.rounds ?? []) {
      for (const match of round.matches ?? []) {
        if (String(match.pvpMatchId ?? '').trim() === normalizedPvpMatchId) {
          return match;
        }
      }
    }

    return null;
  }

  private getBracketWinnerName(
    match: PvpBracketMatchView,
    winnerUserId: string,
  ): string {
    const normalizedWinnerId = this.normalizeUserId(winnerUserId);
    if (this.normalizeUserId(match.playerA.userId) === normalizedWinnerId) {
      return match.playerA.name;
    }
    if (this.normalizeUserId(match.playerB.userId) === normalizedWinnerId) {
      return match.playerB.name;
    }
    return 'Jugador';
  }

  private async getInternalPvpBracketView(
    accessToken: string,
    torneo: TorneoRecord,
  ): Promise<PvpBracketView> {
    const estado = this.toEstadoTorneo(torneo.estado);
    if (estado === EstadoTorneo.ACTIVO && !this.isTournamentStartPending(torneo)) {
      const generated = await this.ensurePvpBracketForTournament(
        accessToken,
        torneo,
      );
      if (generated) {
        return generated;
      }
    }

    const rows = torneo._id
      ? await this.listPvpBracketMatches(accessToken, torneo._id)
      : [];
    if (rows.length) {
      const enriched = await this.attachPvpBracketNames(rows, { accessToken });
      return this.buildPvpBracketView(torneo, enriched);
    }

    const storedSnapshot = this.readStoredPvpBracketSnapshot(torneo);
    if (storedSnapshot) {
      return storedSnapshot;
    }

    return this.buildEmptyPvpBracketView(torneo);
  }

  private async persistBracketRowChanges(
    accessToken: string,
    matchId: string | null,
    payload: Partial<PvpBracketMatchRecord>,
  ): Promise<void> {
    if (!matchId) {
      return;
    }

    try {
      await this.roble.update<PvpBracketMatchRecord>(
        accessToken,
        this.TABLE_PVP_BRACKET,
        '_id',
        matchId,
        {
          ...payload,
          fechaActualizacion: new Date().toISOString(),
        },
      );
    } catch (error) {
      if (!this.isMissingPvpBracketTableError(error)) {
        // El snapshot sigue siendo la fuente de respaldo para no romper el avance.
      }
    }
  }

  private async persistPvpMatchAssignment(
    accessToken: string,
    torneo: TorneoRecord,
    bracket: PvpBracketView,
    targetMatch: PvpBracketMatchView,
    pvpMatchId: string,
  ): Promise<PvpBracketView> {
    const nextBracket = this.cloneBracketWithAssignedPvpMatch(
      bracket,
      targetMatch,
      pvpMatchId,
    );

    if (targetMatch.matchId) {
      try {
        await this.roble.update<PvpBracketMatchRecord>(
          accessToken,
          this.TABLE_PVP_BRACKET,
          '_id',
          targetMatch.matchId,
          {
            pvpMatchId,
            fechaActualizacion: new Date().toISOString(),
          },
        );
      } catch (error) {
        if (!this.isMissingPvpBracketTableError(error)) {
          // Si el update fisico falla, mantenemos el snapshot para no bloquear el flujo.
        }
      }
    }

    await this.persistStoredPvpBracketSnapshot(accessToken, torneo, nextBracket);
    return nextBracket;
  }

  private async createTournamentPvpMatch(
    accessToken: string,
    torneoId: string,
    difficultyKey: string,
    displayName: string,
    maxErrores: number | null,
  ): Promise<PvpBackendMatchPayload> {
    return this.callPvpService<PvpBackendMatchPayload>(
      accessToken,
      'pvp/match',
      {
        method: 'POST',
        body: {
          torneoId,
          tokenC1: accessToken,
          difficultyKey,
          displayName,
          ...(maxErrores !== null ? { maxErrores } : {}),
        },
        fallbackMessage: 'No se pudo crear el match PvP del torneo.',
      },
    );
  }

  private async fetchPvpMatchForUser(
    accessToken: string,
    pvpMatchId: string,
  ): Promise<PvpBackendMatchPayload> {
    return this.callPvpService<PvpBackendMatchPayload>(
      accessToken,
      `pvp/match/${encodeURIComponent(pvpMatchId)}`,
      {
        method: 'GET',
        fallbackMessage: 'No se pudo consultar el match PvP del torneo.',
      },
    );
  }

  private async getSortedTournamentParticipants(
    accessToken: string,
    torneoId: string,
  ): Promise<ParticipanteRecord[]> {
    const participantes = await this.roble.read<ParticipanteRecord>(
      accessToken,
      this.TABLE_PARTICIPANTES,
      { torneoId },
    );
    const enriched = await this.attachUserNames(participantes, { accessToken });
    return [...enriched].sort((left, right) => {
      const leftTime = new Date(left.fechaUnion).getTime();
      const rightTime = new Date(right.fechaUnion).getTime();
      if (leftTime !== rightTime) {
        return leftTime - rightTime;
      }
      return this.normalizeUserId(left.usuarioId).localeCompare(
        this.normalizeUserId(right.usuarioId),
        'es',
      );
    });
  }

  private shufflePvpParticipants(
    participantes: ParticipanteRecord[],
  ): ParticipanteRecord[] {
    const shuffled = [...participantes];

    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      const current = shuffled[index];
      shuffled[index] = shuffled[randomIndex];
      shuffled[randomIndex] = current;
    }

    return shuffled;
  }

  private buildGeneratedPvpBracketMatches(
    torneoId: string,
    bracketSize: number,
    participantes: ParticipanteRecord[],
  ): PvpBracketMatchRecord[] {
    const totalRounds = Math.log2(bracketSize);
    const createdAt = new Date().toISOString();
    const rows: PvpBracketMatchRecord[] = [];

    for (let roundNumber = 1; roundNumber <= totalRounds; roundNumber += 1) {
      const playersInRound = bracketSize / 2 ** (roundNumber - 1);
      const matchesInRound = playersInRound / 2;
      const roundTitle = this.getPvpBracketRoundTitle(playersInRound, roundNumber);

      for (let matchNumber = 1; matchNumber <= matchesInRound; matchNumber += 1) {
        const playerA =
          roundNumber === 1 ? participantes[(matchNumber - 1) * 2] : undefined;
        const playerB =
          roundNumber === 1 ? participantes[(matchNumber - 1) * 2 + 1] : undefined;

        rows.push({
          torneoId,
          rondaNumero: roundNumber,
          rondaTitulo: roundTitle,
          matchNumero: matchNumber,
          estado:
            roundNumber === 1
              ? this.PVP_BRACKET_STATUS_READY
              : this.PVP_BRACKET_STATUS_PENDING,
          jugadorAId: playerA?.usuarioId ?? null,
          jugadorANombre: playerA?.usuarioNombre ?? null,
          jugadorBId: playerB?.usuarioId ?? null,
          jugadorBNombre: playerB?.usuarioNombre ?? null,
          ganadorId: null,
          ganadorNombre: null,
          siguienteRondaNumero:
            roundNumber < totalRounds ? roundNumber + 1 : null,
          siguienteMatchNumero:
            roundNumber < totalRounds ? Math.ceil(matchNumber / 2) : null,
          siguienteSlot:
            roundNumber < totalRounds
              ? matchNumber % 2 === 1
                ? 'A'
                : 'B'
              : null,
          pvpMatchId: null,
          fechaCreacion: createdAt,
          fechaActualizacion: createdAt,
        });
      }
    }

    return rows;
  }

  private async ensurePvpBracketForTournament(
    accessToken: string,
    torneo: TorneoRecord,
  ): Promise<PvpBracketView | null> {
    if (!this.isPvpTournament(torneo) || !torneo._id) {
      return null;
    }

    const config = this.sanitizeTournamentConfig(torneo.configuracion, {
      strict: true,
      tournamentType: torneo.tipo,
    });
    const bracketSize =
      this.resolvePvpBracketSize(config.bracketSize) ??
      this.DEFAULT_PVP_BRACKET_SIZE;
    const bracketMode =
      String(config.bracketMode || '').trim().toUpperCase() ||
      this.DEFAULT_PVP_BRACKET_MODE;

    if (bracketMode !== this.DEFAULT_PVP_BRACKET_MODE) {
      throw new BadRequestException(
        'Por ahora solo se soporta eliminacion simple en torneos PvP.',
      );
    }

    const expectedMatchCount = bracketSize - 1;
    const storedSnapshot = this.readStoredPvpBracketSnapshot(torneo);
    if (storedSnapshot) {
      return storedSnapshot;
    }

    const existing = await this.listPvpBracketMatches(accessToken, torneo._id);
    if (existing.length >= expectedMatchCount) {
      const enriched = await this.attachPvpBracketNames(existing, { accessToken });
      return this.buildPvpBracketView(torneo, enriched);
    }

    const participantes = await this.getSortedTournamentParticipants(
      accessToken,
      torneo._id,
    );

    if (participantes.length < bracketSize) {
      return this.buildEmptyPvpBracketView(torneo, config);
    }

    if (participantes.length > bracketSize) {
      throw new BadRequestException(
        `El torneo PvP necesita exactamente ${bracketSize} participantes para generar la llave.`,
      );
    }

    const randomizedParticipants = this.shufflePvpParticipants(participantes);

    const generatedRows = this.buildGeneratedPvpBracketMatches(
      torneo._id,
      bracketSize,
      randomizedParticipants,
    );

    if (existing.length > 0 && existing.length < generatedRows.length) {
      const enriched = await this.attachPvpBracketNames(generatedRows, {
        accessToken,
      });
      const bracketView = this.buildPvpBracketView(torneo, enriched);
      return this.persistStoredPvpBracketSnapshot(
        accessToken,
        torneo,
        bracketView,
      );
    }

    try {
      const insertResult = await this.roble.insert<PvpBracketMatchRecord>(
        accessToken,
        this.TABLE_PVP_BRACKET,
        generatedRows,
      );

      if (insertResult.inserted.length < generatedRows.length) {
        const enriched = await this.attachPvpBracketNames(generatedRows, {
          accessToken,
        });
        const bracketView = this.buildPvpBracketView(torneo, enriched);
        return this.persistStoredPvpBracketSnapshot(
          accessToken,
          torneo,
          bracketView,
        );
      }

      const enriched = await this.attachPvpBracketNames(insertResult.inserted, {
        accessToken,
      });
      const bracketView = this.buildPvpBracketView(torneo, enriched);
      return this.persistStoredPvpBracketSnapshot(
        accessToken,
        torneo,
        bracketView,
      );
    } catch (error) {
      if (!this.isMissingPvpBracketTableError(error)) {
        throw error;
      }

      const enriched = await this.attachPvpBracketNames(generatedRows, {
        accessToken,
      });
      const bracketView = this.buildPvpBracketView(torneo, enriched);
      return this.persistStoredPvpBracketSnapshot(
        accessToken,
        torneo,
        bracketView,
      );
    }
  }

  private getSessionElapsedSeconds(
    session: Pick<SesionTorneoRecord, 'fechaInicio'>,
    referenceDate = new Date(),
  ): number {
    const startedAt = new Date(session.fechaInicio);
    if (Number.isNaN(startedAt.getTime())) {
      return 0;
    }

    return Math.max(
      0,
      Math.floor((referenceDate.getTime() - startedAt.getTime()) / 1000),
    );
  }

  private normalizeSubmittedBoards(
    payload: { board?: unknown; boards?: unknown },
    expectedBoardCount: number,
  ): number[][][] {
    const rawBoards = Array.isArray(payload.boards)
      ? payload.boards
      : payload.board !== undefined
        ? [payload.board]
        : [];

    if (!rawBoards.length) {
      throw new BadRequestException(
        'Debes enviar los tableros resueltos de la sesion.',
      );
    }

    if (rawBoards.length !== expectedBoardCount) {
      throw new BadRequestException(
        `La sesion requiere ${expectedBoardCount} tablero(s) y se recibieron ${rawBoards.length}.`,
      );
    }

    return rawBoards.map((rawBoard, index) => {
      const board = validateSudokuBoardShape(rawBoard);
      if (!board) {
        throw new BadRequestException(
          `El tablero ${index + 1} enviado no tiene un formato Sudoku valido.`,
        );
      }

      return board;
    });
  }

  private countCompletedTournamentBoards(
    boards: number[][][],
    rules: SudokuTournamentRules,
  ): number {
    return boards.reduce((completed, board, index) => {
      const boardSeed = rules.boards[index]?.seed;
      if (!boardSeed) {
        return completed;
      }

      const solution = generateSudokuSolution(boardSeed);
      return completed + (isSolvedSudokuBoard(board, solution) ? 1 : 0);
    }, 0);
  }

  private normalizeSubmittedBoardMetricArray(
    value: unknown,
    expectedBoardCount: number,
  ): number[] | null {
    if (!Array.isArray(value) || value.length !== expectedBoardCount) {
      return null;
    }

    return value.map((entry) =>
      Math.max(0, Math.trunc(Number(entry) || 0)),
    );
  }

  private distributeMetricAcrossSolvedBoards(
    totalValue: number,
    solvedBoardIndices: number[],
    expectedBoardCount: number,
  ): number[] {
    const distribution = Array.from({ length: expectedBoardCount }, () => 0);
    if (!solvedBoardIndices.length) {
      return distribution;
    }

    const safeTotal = Math.max(0, Math.trunc(Number(totalValue) || 0));
    const baseValue = Math.floor(safeTotal / solvedBoardIndices.length);
    let remainder = safeTotal - baseValue * solvedBoardIndices.length;

    solvedBoardIndices.forEach((boardIndex) => {
      distribution[boardIndex] =
        baseValue + (remainder > 0 ? 1 : 0);
      if (remainder > 0) {
        remainder -= 1;
      }
    });

    return distribution;
  }

  private calculateLegacySudokuSeriesScore(args: {
    submittedBoards: number[][][];
    rules: SudokuTournamentRules;
    elapsedSeconds: number;
    totalErrorCount: number;
    boardElapsedSeconds?: unknown;
    boardErrorCounts?: unknown;
  }): number {
    const solvedBoardIndices: number[] = [];

    args.submittedBoards.forEach((board, index) => {
      const boardSeed = args.rules.boards[index]?.seed;
      if (!boardSeed) return;

      const solution = generateSudokuSolution(boardSeed);
      if (isSolvedSudokuBoard(board, solution)) {
        solvedBoardIndices.push(index);
      }
    });

    const normalizedElapsedByBoard =
      this.normalizeSubmittedBoardMetricArray(
        args.boardElapsedSeconds,
        args.rules.boardCount,
      ) ??
      this.distributeMetricAcrossSolvedBoards(
        args.elapsedSeconds,
        solvedBoardIndices,
        args.rules.boardCount,
      );
    const normalizedErrorsByBoard =
      this.normalizeSubmittedBoardMetricArray(
        args.boardErrorCounts,
        args.rules.boardCount,
      ) ??
      this.distributeMetricAcrossSolvedBoards(
        args.totalErrorCount,
        solvedBoardIndices,
        args.rules.boardCount,
      );

    const boardScores = args.submittedBoards.map((board, index) => {
      const boardDefinition = args.rules.boards[index];
      const boardSeed = boardDefinition?.seed;
      if (!boardDefinition || !boardSeed) {
        return 0;
      }

      const solution = generateSudokuSolution(boardSeed);
      if (!isSolvedSudokuBoard(board, solution)) {
        return 0;
      }

      const difficulty = resolveSudokuTournamentDifficulty(
        boardDefinition.difficultyLabel ||
          boardDefinition.difficultyKey ||
          args.rules.difficultyLabel,
      );
      const puzzle = createSudokuPuzzle(
        solution,
        Number(boardDefinition.holes) || difficulty.holes,
        boardSeed,
      );

      return calculateSudokuBoardScore({
        puzzle,
        board,
        solution,
        elapsedSeconds: normalizedElapsedByBoard[index] ?? 0,
        errorCount: normalizedErrorsByBoard[index] ?? 0,
        hintsUsed: 0,
        difficulty,
      });
    });

    return calculateSudokuSeriesAggregateScore(boardScores);
  }

  private getSortableRankingTime(result: ResultadoRecord): number {
    const time = Number(result.tiempo);
    return Number.isFinite(time) ? time : Number.MAX_SAFE_INTEGER;
  }

  private getSortableRankingScore(result: ResultadoRecord): number {
    const score = Number(result.puntaje);
    return Number.isFinite(score) ? score : Number.NEGATIVE_INFINITY;
  }

  private getSortableRankingDate(result: ResultadoRecord): number {
    const time = new Date(result.fechaRegistro).getTime();
    return Number.isFinite(time) ? time : Number.MAX_SAFE_INTEGER;
  }

  private compareRankingRowsByScore(
    a: ResultadoRecord,
    b: ResultadoRecord,
  ): number {
    const scoreDiff =
      this.getSortableRankingScore(b) - this.getSortableRankingScore(a);
    if (scoreDiff !== 0) {
      return scoreDiff;
    }

    const timeDiff =
      this.getSortableRankingTime(a) - this.getSortableRankingTime(b);
    if (timeDiff !== 0) {
      return timeDiff;
    }

    return this.getSortableRankingDate(a) - this.getSortableRankingDate(b);
  }

  private compareRankingRowsByTime(
    a: ResultadoRecord,
    b: ResultadoRecord,
  ): number {
    const timeDiff =
      this.getSortableRankingTime(a) - this.getSortableRankingTime(b);
    if (timeDiff !== 0) {
      return timeDiff;
    }

    return this.getSortableRankingDate(a) - this.getSortableRankingDate(b);
  }

  private sortRankingRows(
    resultados: ResultadoRecord[],
    rankingSortMode: RankingSortMode = this.RANKING_SORT_SCORE,
  ): ResultadoRecord[] {
    return [...resultados].sort((a, b) => {
      if (rankingSortMode === this.RANKING_SORT_TIME) {
        return this.compareRankingRowsByTime(a, b);
      }

      return this.compareRankingRowsByScore(a, b);
    });
  }

  private isBetterRankingResult(
    candidate: ResultadoRecord,
    current: ResultadoRecord,
    rankingSortMode: RankingSortMode = this.RANKING_SORT_SCORE,
  ): boolean {
    const comparison =
      rankingSortMode === this.RANKING_SORT_TIME
        ? this.compareRankingRowsByTime(candidate, current)
        : this.compareRankingRowsByScore(candidate, current);
    return comparison < 0;
  }

  private getPvpMatchLoser(
    match: PvpBracketMatchView,
  ): { userId: string; name: string } | null {
    const winnerUserId = this.normalizeUserId(match.winner?.userId);
    if (!winnerUserId) {
      return null;
    }

    const playerAId = this.normalizeUserId(match.playerA.userId);
    const playerBId = this.normalizeUserId(match.playerB.userId);

    if (playerAId === winnerUserId && playerBId) {
      return { userId: playerBId, name: match.playerB.name };
    }

    if (playerBId === winnerUserId && playerAId) {
      return { userId: playerAId, name: match.playerA.name };
    }

    return null;
  }

  private buildPvpPlacementLabel(
    place: number,
    eliminatedRoundTitle?: string,
  ): string {
    if (place === 1) return 'Campeon';
    if (place === 2) return 'Subcampeon';

    const roundTitle = String(eliminatedRoundTitle ?? '').trim();
    if (roundTitle) {
      return `Eliminado en ${roundTitle}`;
    }

    return 'Eliminado';
  }

  private buildPvpFinalRankingRows(
    torneo: Pick<TorneoRecord, '_id' | 'fechaFin'>,
    bracket: PvpBracketView | null,
  ): ResultadoRecord[] {
    if (!bracket || !Array.isArray(bracket.rounds) || !bracket.rounds.length) {
      return [];
    }

    const normalizedTournamentId = String(torneo._id ?? bracket.torneoId ?? '').trim();
    if (!normalizedTournamentId) {
      return [];
    }

    const sortedRounds = [...bracket.rounds]
      .map((round) => ({
        ...round,
        matches: [...(round.matches ?? [])].sort(
          (left, right) => left.matchNumber - right.matchNumber,
        ),
      }))
      .sort((left, right) => left.roundNumber - right.roundNumber);

    const finalRound = sortedRounds[sortedRounds.length - 1];
    const finalMatch = [...(finalRound?.matches ?? [])].sort(
      (left, right) => left.matchNumber - right.matchNumber,
    )[0];
    const championUserId = this.normalizeUserId(finalMatch?.winner?.userId);
    const runnerUp = finalMatch ? this.getPvpMatchLoser(finalMatch) : null;

    if (!championUserId) {
      return [];
    }

    const namesByUserId = new Map<string, string>();
    const winsByUserId = new Map<string, number>();
    const placementByUserId = new Map<string, PvpPlacementRecord>();

    for (const round of sortedRounds) {
      for (const match of round.matches ?? []) {
        const playerAUserId = this.normalizeUserId(match.playerA.userId);
        const playerBUserId = this.normalizeUserId(match.playerB.userId);

        if (playerAUserId) {
          namesByUserId.set(playerAUserId, match.playerA.name || 'Jugador');
        }

        if (playerBUserId) {
          namesByUserId.set(playerBUserId, match.playerB.name || 'Jugador');
        }

        const winnerUserId = this.normalizeUserId(match.winner?.userId);
        if (winnerUserId) {
          winsByUserId.set(winnerUserId, (winsByUserId.get(winnerUserId) ?? 0) + 1);
          namesByUserId.set(winnerUserId, match.winner?.name || 'Jugador');
        }
      }
    }

    placementByUserId.set(championUserId, {
      userId: championUserId,
      userName:
        namesByUserId.get(championUserId) ||
        finalMatch?.winner?.name ||
        'Jugador',
      wins: winsByUserId.get(championUserId) ?? 0,
      place: 1,
      resultLabel: this.buildPvpPlacementLabel(1),
    });

    const normalizedRunnerUpId = this.normalizeUserId(runnerUp?.userId);
    if (normalizedRunnerUpId) {
      placementByUserId.set(normalizedRunnerUpId, {
        userId: normalizedRunnerUpId,
        userName: runnerUp?.name || namesByUserId.get(normalizedRunnerUpId) || 'Jugador',
        wins: winsByUserId.get(normalizedRunnerUpId) ?? 0,
        place: 2,
        resultLabel: this.buildPvpPlacementLabel(2),
      });
    }

    for (const round of [...sortedRounds].reverse()) {
      if (round.roundNumber === finalRound.roundNumber) {
        continue;
      }

      const basePlace = Math.floor(bracket.bracketSize / 2 ** round.roundNumber) + 1;
      let offset = 0;

      for (const match of [...(round.matches ?? [])].sort(
        (left, right) => left.matchNumber - right.matchNumber,
      )) {
        const loser = this.getPvpMatchLoser(match);
        const loserUserId = this.normalizeUserId(loser?.userId);
        if (!loserUserId || placementByUserId.has(loserUserId)) {
          continue;
        }

        placementByUserId.set(loserUserId, {
          userId: loserUserId,
          userName: loser?.name || namesByUserId.get(loserUserId) || 'Jugador',
          wins: winsByUserId.get(loserUserId) ?? 0,
          place: basePlace + offset,
          resultLabel: this.buildPvpPlacementLabel(
            basePlace + offset,
            match.roundTitle || round.title,
          ),
        });
        offset += 1;
      }
    }

    return Array.from(placementByUserId.values())
      .sort((left, right) => left.place - right.place)
      .map((entry) => ({
        _id: `pvp-ranking-${normalizedTournamentId}-${entry.userId}`,
        torneoId: normalizedTournamentId,
        usuarioId: entry.userId,
        usuarioNombre: entry.userName,
        puntaje: entry.wins,
        tiempo: 0,
        fechaRegistro: torneo.fechaFin || bracket.generatedAt || new Date().toISOString(),
        puestoFinal: entry.place,
        victorias: entry.wins,
        resultadoPvp: entry.resultLabel,
      }));
  }

  private normalizeCreatorName(value: unknown): string | null {
    const normalized = String(value ?? '').trim();
    if (
      !normalized ||
      normalized === 'undefined' ||
      normalized === 'null'
    ) {
      return null;
    }
    return normalized;
  }

  private isLikelyOpaqueUserId(value: string): boolean {
    const normalized = String(value ?? '').trim();
    if (!normalized) {
      return false;
    }

    if (
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        normalized,
      )
    ) {
      return true;
    }

    if (/^[A-Za-z0-9_-]{20,}$/.test(normalized) && !/\s/.test(normalized)) {
      return true;
    }

    return false;
  }

  private normalizeDisplayName(
    value: unknown,
    userId?: string | null,
  ): string | null {
    const normalized = this.normalizeCreatorName(value);
    if (!normalized) {
      return null;
    }

    const normalizedUserId = this.normalizeUserId(userId);
    if (normalizedUserId && normalized === normalizedUserId) {
      return null;
    }

    if (this.isLikelyOpaqueUserId(normalized)) {
      return null;
    }

    return normalized;
  }

  private looksLikeAuthUserRow(payload: unknown): payload is Record<string, unknown> {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return false;
    }

    const row = payload as Record<string, unknown>;
    const idCandidates = [
      row.id,
      row.sub,
      row.uid,
      row.user_id,
      row.userId,
      row.usuarioId,
      row._id,
      row.authExternoId,
      row.externalId,
      row.authExternalId,
    ];
    const nameCandidates = [
      row.name,
      row.nombre,
      row.fullName,
      row.displayName,
      row.username,
      row.userName,
      row.email,
    ];

    return (
      idCandidates.some((candidate) => Boolean(this.normalizeUserId(candidate))) ||
      nameCandidates.some((candidate) =>
        Boolean(this.normalizeCreatorName(candidate)),
      )
    );
  }

  private extractAuthUsersRows(payload: unknown): Array<Record<string, unknown>> {
    if (Array.isArray(payload)) {
      return payload as Array<Record<string, unknown>>;
    }

    if (this.looksLikeAuthUserRow(payload)) {
      return [payload];
    }

    if (
      payload &&
      typeof payload === 'object' &&
      Array.isArray((payload as { data?: unknown }).data)
    ) {
      return (payload as { data: Array<Record<string, unknown>> }).data;
    }

    if (
      payload &&
      typeof payload === 'object' &&
      this.looksLikeAuthUserRow((payload as { data?: unknown }).data)
    ) {
      return [(payload as { data: Record<string, unknown> }).data];
    }

    if (
      payload &&
      typeof payload === 'object' &&
      Array.isArray((payload as { users?: unknown }).users)
    ) {
      return (payload as { users: Array<Record<string, unknown>> }).users;
    }

    if (
      payload &&
      typeof payload === 'object' &&
      this.looksLikeAuthUserRow((payload as { user?: unknown }).user)
    ) {
      return [(payload as { user: Record<string, unknown> }).user];
    }

    const nestedDataUser =
      payload &&
      typeof payload === 'object' &&
      typeof (payload as { data?: unknown }).data === 'object'
        ? ((payload as { data?: { user?: unknown } }).data ?? {}).user
        : undefined;

    if (this.looksLikeAuthUserRow(nestedDataUser)) {
      return [nestedDataUser];
    }

    return [];
  }

  private resolveAuthUserId(row: Record<string, unknown>): string {
    const candidates = [
      row.id,
      row.sub,
      row.uid,
      row.user_id,
      row.userId,
      row.usuarioId,
      row._id,
      row.authExternoId,
      row.externalId,
      row.authExternalId,
    ];

    for (const candidate of candidates) {
      const normalized = this.normalizeUserId(candidate);
      if (normalized) {
        return normalized;
      }
    }

    return '';
  }

  private resolveAuthUserName(row: Record<string, unknown>): string {
    const candidates = [
      row.name,
      row.nombre,
      row.fullName,
      row.displayName,
      row.username,
      row.userName,
    ];

    for (const candidate of candidates) {
      const normalized = this.normalizeCreatorName(candidate);
      if (normalized) {
        return normalized;
      }
    }

    if (typeof row.email === 'string') {
      const email = row.email.trim();
      if (email) {
        return email.split('@')[0] || email;
      }
    }

    return '';
  }

  private async getAuthUserNamesByIdSafe(
    accessToken: string,
    userIds: Set<string>,
  ): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (!accessToken || !userIds.size) {
      return map;
    }

    try {
      const payload = await this.roble.listAuthUsers(accessToken);
      const rows = this.extractAuthUsersRows(payload);

      for (const row of rows) {
        const userId = this.resolveAuthUserId(row);
        if (!userId || !userIds.has(userId)) {
          continue;
        }

        const userName = this.normalizeDisplayName(
          this.resolveAuthUserName(row),
          userId,
        );
        if (!userName) {
          continue;
        }

        map.set(userId, userName);
      }
    } catch {
      return map;
    }

    return map;
  }

  private async resolveUserNamesById(
    userIds: Set<string>,
    options: { accessToken?: string } = {},
  ): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    const normalizedIds = Array.from(userIds).filter(Boolean);
    if (!normalizedIds.length) {
      return map;
    }

    const canReadProfiles = Boolean(options.accessToken);

    if (canReadProfiles) {
      await Promise.all(
        normalizedIds.map(async (userId) => {
          try {
            const profiles = await this.roble.read<PerfilBasicoRecord>(
              options.accessToken ?? '',
              'Perfil',
              { usuarioId: userId },
            );

            const profileName = this.normalizeDisplayName(
              profiles[0]?.nombre,
              userId,
            );
            if (profileName) {
              map.set(userId, profileName);
            }
          } catch {
            // Si no podemos leer el perfil, mantenemos fallback a auth o id.
          }
        }),
      );
    }

    if (options.accessToken) {
      const authUserNames = await this.getAuthUserNamesByIdSafe(
        options.accessToken,
        new Set(normalizedIds),
      );

      for (const [userId, userName] of authUserNames.entries()) {
        if (!map.has(userId)) {
          map.set(userId, userName);
        }
      }
    }

    return map;
  }

  private toEstadoTorneo(value: string): EstadoTorneo | null {
    // Si el string coincide con algún valor del enum, lo devolvemos como enum
    if ((Object.values(EstadoTorneo) as string[]).includes(value)) {
      return value as EstadoTorneo;
    }
    return null;
  }

  private withComputedEstado(torneo: TorneoRecord): TorneoRecord {
    const nuevoEstado = this.calcularEstadoAutomatico(torneo);
    if (!nuevoEstado) return torneo;
    if (torneo.estado === nuevoEstado) return torneo;
    return {
      ...torneo,
      estado: nuevoEstado,
    };
  }

  private isBrowsableState(value: string): boolean {
    const estado = this.toEstadoTorneo(value);

    return estado === EstadoTorneo.PROGRAMADO || estado === EstadoTorneo.ACTIVO;
  }

  private isPrivateInviteReadableState(value: string): boolean {
    const estado = this.toEstadoTorneo(value);

    return (
      estado === EstadoTorneo.BORRADOR ||
      estado === EstadoTorneo.PROGRAMADO ||
      estado === EstadoTorneo.ACTIVO
    );
  }

  private hasValidPrivateAccessCode(
    torneo: Pick<TorneoRecord, 'esPublico' | 'codigoAcceso'>,
    codigoAcceso?: string,
  ): boolean {
    if (torneo.esPublico !== false) {
      return false;
    }

    const expectedCode = this.toUpperSafe(torneo.codigoAcceso);
    const providedCode = this.toUpperSafe(codigoAcceso);

    return Boolean(expectedCode && providedCode && expectedCode === providedCode);
  }

  private canOpenPrivateTournamentWithCode(
    torneo: Pick<TorneoRecord, 'esPublico' | 'codigoAcceso' | 'estado'>,
    codigoAcceso?: string,
  ): boolean {
    return (
      this.hasValidPrivateAccessCode(torneo, codigoAcceso) &&
      this.isPrivateInviteReadableState(torneo.estado)
    );
  }

  private isParticipantHistoricalState(value: string): boolean {
    return this.toEstadoTorneo(value) === EstadoTorneo.FINALIZADO;
  }

  private canSeeTournamentInList(
    torneo: TorneoRecord,
    usuarioId?: string,
    userRole?: string,
    joinedTournamentIds: Set<string> = new Set(),
  ): boolean {
    const normalizedUserId = String(usuarioId ?? '').trim();

    if (this.canManageTournament(torneo, normalizedUserId, userRole)) {
      return true;
    }

    if (!this.isBrowsableState(torneo.estado)) {
      return false;
    }

    if (torneo.esPublico) {
      return true;
    }

    return Boolean(torneo._id && joinedTournamentIds.has(torneo._id));
  }

  private canOpenTournamentDetail(
    torneo: TorneoRecord,
    usuarioId?: string,
    userRole?: string,
    joinedTournamentIds: Set<string> = new Set(),
  ): boolean {
    const normalizedUserId = String(usuarioId ?? '').trim();
    const isJoined = Boolean(torneo._id && joinedTournamentIds.has(torneo._id));

    if (this.canManageTournament(torneo, normalizedUserId, userRole)) {
      return true;
    }

    if (!this.isBrowsableState(torneo.estado)) {
      return this.isParticipantHistoricalState(torneo.estado) && isJoined;
    }

    if (isJoined) {
      return true;
    }

    return true;
  }

  private async canSeeTournamentInListForViewer(
    accessToken: string,
    torneo: TorneoRecord,
    usuarioId?: string,
    userRole?: string,
    joinedTournamentIds: Set<string> = new Set(),
  ): Promise<boolean> {
    if (
      !this.canSeeTournamentInList(
        torneo,
        usuarioId,
        userRole,
        joinedTournamentIds,
      )
    ) {
      return false;
    }

    const normalizedUserId = String(usuarioId ?? '').trim();
    const isJoined = Boolean(torneo._id && joinedTournamentIds.has(torneo._id));
    if (
      !this.isPvpTournament(torneo) ||
      this.canManageTournament(torneo, normalizedUserId, userRole) ||
      isJoined
    ) {
      return true;
    }

    return !(await this.isPvpTournamentFull(accessToken, torneo));
  }

  private async canOpenTournamentDetailForViewer(
    accessToken: string,
    torneo: TorneoRecord,
    usuarioId?: string,
    userRole?: string,
    joinedTournamentIds: Set<string> = new Set(),
  ): Promise<boolean> {
    if (
      !this.canOpenTournamentDetail(
        torneo,
        usuarioId,
        userRole,
        joinedTournamentIds,
      )
    ) {
      return false;
    }

    const normalizedUserId = String(usuarioId ?? '').trim();
    const isJoined = Boolean(torneo._id && joinedTournamentIds.has(torneo._id));
    if (
      !this.isPvpTournament(torneo) ||
      this.canManageTournament(torneo, normalizedUserId, userRole) ||
      isJoined
    ) {
      return true;
    }

    return !(await this.isPvpTournamentFull(accessToken, torneo));
  }

  private async getAuthenticatedReadableTournament(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
    codigoAcceso?: string,
  ): Promise<TorneoRecord> {
    const torneo = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneo) {
      throw new NotFoundException('Torneo no existe');
    }

    const sincronizado = await this.syncEstadoPorFecha(accessToken, torneo);
    const joinedTournamentIds = await this.getJoinedTournamentIds(
      accessToken,
      usuarioId,
    );
    const normalizedUserId = String(usuarioId ?? '').trim();
    const isJoined = Boolean(
      sincronizado._id && joinedTournamentIds.has(sincronizado._id),
    );
    const isManager = this.canManageTournament(
      sincronizado,
      normalizedUserId,
      userRole,
    );
    const canOpenWithPrivateCode = this.canOpenPrivateTournamentWithCode(
      sincronizado,
      codigoAcceso,
    );

    if (
      !(await this.canOpenTournamentDetailForViewer(
        accessToken,
        sincronizado,
        usuarioId,
        userRole,
        joinedTournamentIds,
      )) &&
      !canOpenWithPrivateCode
    ) {
      throw new NotFoundException('Torneo no disponible');
    }

    if (
      canOpenWithPrivateCode &&
      this.isPvpTournament(sincronizado) &&
      !isManager &&
      !isJoined &&
      (await this.isPvpTournamentFull(accessToken, sincronizado))
    ) {
      throw new NotFoundException('Torneo no disponible');
    }

    return sincronizado;
  }

  private isPublicReadableTournament(torneo: TorneoRecord): boolean {
    return torneo.esPublico !== false && this.isBrowsableState(torneo.estado);
  }

  private async canSeePublicTournament(torneo: TorneoRecord): Promise<boolean> {
    if (!this.isPublicReadableTournament(torneo)) {
      return false;
    }

    if (!this.isPvpTournament(torneo)) {
      return true;
    }

    return !(await this.isPvpTournamentFullPublic(torneo));
  }

  private async getPublicReadableTournament(
    torneoId: string,
  ): Promise<TorneoRecord> {
    const rows = await this.roble.readWithServiceAccount<TorneoRecord>(
      this.TABLE_TORNEOS,
      { _id: torneoId },
    );
    const torneo = rows[0] ? this.withComputedEstado(rows[0]) : null;

    if (!torneo || !(await this.canSeePublicTournament(torneo))) {
      throw new NotFoundException('Torneo no disponible');
    }

    return torneo;
  }

  private sanitizeTournamentForViewer(
    torneo: TorneoRecord,
    usuarioId?: string,
    userRole?: string,
  ): TorneoRecord {
    const normalizedUserId = String(usuarioId ?? '').trim();
    const sanitizedTournament: TorneoRecord = {
      ...torneo,
      configuracion: this.sanitizeTournamentConfigForViewer(torneo),
    };

    if (this.canManageTournament(torneo, normalizedUserId, userRole)) {
      return sanitizedTournament;
    }

    return {
      ...sanitizedTournament,
      codigoAcceso: null,
    };
  }

  private sanitizeTournamentForPublic(torneo: TorneoRecord): TorneoRecord {
    return this.sanitizeTournamentForViewer(torneo);
  }

  private async getServiceNameLookupOptions(): Promise<{ accessToken: string }> {
    return {
      accessToken: await this.roble.getServiceAccessToken(),
    };
  }

  private async getJoinedTournamentIds(
    accessToken: string,
    usuarioId: string,
  ): Promise<Set<string>> {
    const normalizedUserId = String(usuarioId ?? '').trim();
    if (!normalizedUserId) {
      return new Set();
    }

    const rows = await this.roble.read<ParticipanteRecord>(
      accessToken,
      this.TABLE_PARTICIPANTES,
      { usuarioId: normalizedUserId },
    );

    return new Set(
      rows
        .map((row) => String(row.torneoId ?? '').trim())
        .filter(Boolean),
    );
  }

  private async attachCreatorNames(
    torneos: TorneoRecord[],
    options: { accessToken?: string } = {},
  ): Promise<TorneoRecord[]> {
    if (!torneos.length) {
      return torneos;
    }

    const creatorIds = Array.from(
      new Set(
        torneos
          .map((torneo) => this.normalizeUserId(torneo.creadorId))
          .filter(Boolean),
      ),
    );

    if (!creatorIds.length) {
      return torneos;
    }

    const creatorNames = await this.resolveUserNamesById(
      new Set(creatorIds),
      options,
    );

    return torneos.map((torneo) => {
      const creatorId = this.normalizeUserId(torneo.creadorId);
      const creatorName =
        creatorNames.get(creatorId) ||
        this.normalizeDisplayName(torneo.creadorNombre, creatorId);
      if (!creatorName) {
        return torneo;
      }

      return {
        ...torneo,
        creadorNombre: creatorName,
      };
    });
  }

  private async attachUserNames<
    T extends { usuarioId: string; usuarioNombre?: string | null },
  >(
    rows: T[],
    options: { accessToken?: string } = {},
  ): Promise<T[]> {
    if (!rows.length) {
      return rows;
    }

    const userIds = Array.from(
      new Set(
        rows
          .map((row) => this.normalizeUserId(row.usuarioId))
          .filter(Boolean),
      ),
    );

    if (!userIds.length) {
      return rows;
    }

    const userNames = await this.resolveUserNamesById(new Set(userIds), options);

    return rows.map((row) => {
      const userId = this.normalizeUserId(row.usuarioId);
      const userName =
        userNames.get(userId) ||
        this.normalizeDisplayName(row.usuarioNombre, userId);
      if (!userName) {
        return row;
      }

      return {
        ...row,
        usuarioNombre: userName,
      };
    });
  }

  private async listarSesionesUsuario(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
  ): Promise<SesionTorneoRecord[]> {
    const rows = await this.roble.read<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      { torneoId, usuarioId },
    );

    return [...rows].sort((a, b) => {
      const diffIntento =
        (Number(a.intentoNumero) || 0) - (Number(b.intentoNumero) || 0);
      if (diffIntento !== 0) {
        return diffIntento;
      }

      return (
        new Date(a.fechaInicio).getTime() - new Date(b.fechaInicio).getTime()
      );
    });
  }

  private sortTournamentSessions(
    sessions: SesionTorneoRecord[],
  ): SesionTorneoRecord[] {
    return [...sessions].sort((a, b) => {
      const leftStart = new Date(a.fechaInicio).getTime();
      const rightStart = new Date(b.fechaInicio).getTime();
      const safeLeftStart = Number.isFinite(leftStart) ? leftStart : 0;
      const safeRightStart = Number.isFinite(rightStart) ? rightStart : 0;
      return safeLeftStart - safeRightStart;
    });
  }

  private resolveAuditDiagnosis(
    sessions: SesionTorneoRecord[],
    result: ResultadoRecord | null,
  ): { estadoDiagnostico: string; detalleDiagnostico: string } {
    if (result) {
      return {
        estadoDiagnostico: 'CON_RESULTADO',
        detalleDiagnostico: 'Tiene resultado oficial en ranking.',
      };
    }

    if (!sessions.length) {
      return {
        estadoDiagnostico: 'INSCRITO_SIN_SESION',
        detalleDiagnostico: 'Esta inscrito, pero no hay sesion de torneo creada.',
      };
    }

    const statuses = new Set(
      sessions.map((session) => String(session.estado ?? '').trim().toUpperCase()),
    );

    if (statuses.has(this.SESSION_STATUS_FINALIZADA)) {
      return {
        estadoDiagnostico: 'SESION_FINALIZADA_SIN_RESULTADO',
        detalleDiagnostico:
          'Hay una sesion finalizada, pero no existe fila en ResultadosTorneo.',
      };
    }

    if (statuses.has(this.SESSION_STATUS_INICIADA)) {
      return {
        estadoDiagnostico: 'SESION_INICIADA_SIN_RESULTADO',
        detalleDiagnostico:
          'El participante inicio el torneo, pero la sesion sigue abierta o no envio resultado.',
      };
    }

    if (statuses.has(this.SESSION_STATUS_EXPIRADA)) {
      return {
        estadoDiagnostico: 'SESION_EXPIRADA_SIN_RESULTADO',
        detalleDiagnostico:
          'La sesion expiro. El flujo actual no crea resultado oficial para sesiones expiradas.',
      };
    }

    if (statuses.has(this.SESSION_STATUS_ABANDONADA)) {
      return {
        estadoDiagnostico: 'SESION_ABANDONADA_SIN_RESULTADO',
        detalleDiagnostico: 'La sesion fue marcada como abandonada.',
      };
    }

    return {
      estadoDiagnostico: 'SESION_SIN_RESULTADO',
      detalleDiagnostico: 'Hay sesiones registradas, pero ninguna produjo resultado oficial.',
    };
  }

  private async readAuditTableSafe<T>(
    accessToken: string,
    tableName: string,
    filters: Record<string, string | number>,
  ): Promise<{ rows: T[]; error: string | null }> {
    try {
      const rows = await this.roble.read<T>(accessToken, tableName, filters);
      return { rows, error: null };
    } catch (error) {
      return { rows: [], error: this.getErrorMessage(error) };
    }
  }

  private async buscarSesionPorId(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    sessionId: string,
  ): Promise<SesionTorneoRecord | null> {
    const rows = await this.roble.read<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      {
        _id: sessionId,
        torneoId,
        usuarioId,
      },
    );

    return rows[0] ?? null;
  }

  private buildStartSessionResponse(
    torneo: TorneoRecord,
    session: SesionTorneoRecord,
    rules: SudokuTournamentRules,
    resumed: boolean,
    notice: string | null = null,
    completedOutcome: TournamentSessionCompletionSummary | null = null,
  ): StartTournamentSessionResponse {
    const responseSession =
      rules.serieVersion === this.SERIE_V2_CONFIG_VERSION
        ? this.withHydratedSerieSession(session, rules)
        : session;

    return {
      tournament: torneo,
      session: responseSession,
      game: rules,
      resumed,
      notice,
      completedOutcome,
    };
  }

  private buildAdvanceSerieResponse(args: {
    torneo: TorneoRecord;
    session: SesionTorneoRecord;
    rules: SudokuTournamentRules;
    boardOutcome: AdvanceTournamentSeriesBoardResponse['boardOutcome'];
    boardScore: number;
    totalScore: number;
    completedBoards: number;
    totalBoards: number;
    nextBoardNumber: number | null;
    nextBoardStarted: boolean;
    notice?: string | null;
    completedOutcome?: TournamentSessionCompletionSummary | null;
  }): AdvanceTournamentSeriesBoardResponse {
    const responseSession =
      args.rules.serieVersion === this.SERIE_V2_CONFIG_VERSION
        ? this.withHydratedSerieSession(args.session, args.rules)
        : args.session;

    return {
      tournament: args.torneo,
      session: responseSession,
      game: args.rules,
      boardOutcome: args.boardOutcome,
      boardScore: args.boardScore,
      totalScore: args.totalScore,
      completedBoards: args.completedBoards,
      totalBoards: args.totalBoards,
      nextBoardNumber: args.nextBoardNumber,
      nextBoardStarted: args.nextBoardStarted,
      notice: args.notice ?? null,
      completedOutcome: args.completedOutcome ?? null,
    };
  }

  private async finalizeSerieV2SessionWithProgress(
    accessToken: string,
    torneo: TorneoRecord,
    session: SesionTorneoRecord,
    rules: SudokuTournamentRules,
    progress: SudokuSeriesProgressState,
    outcome: 'FINALIZADA' | 'EXPIRADA',
  ): Promise<{
    session: SesionTorneoRecord;
    result: ResultadoRecord | null;
    summary: TournamentSessionCompletionSummary;
  }> {
    if (!session._id) {
      throw new BadRequestException(
        'La sesion de torneo no trae id y no puede cerrarse correctamente.',
      );
    }

    const summary = this.buildSerieCompletionSummary(progress, outcome);
    const result = await this.upsertResultadoTorneo(
      accessToken,
      torneo._id ?? session.torneoId,
      session.usuarioId,
      summary.score,
      summary.elapsedSeconds,
      this.getRankingSortMode(torneo),
    );

    const updatedSession = await this.roble.update<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      '_id',
      session._id,
      {
        estado:
          outcome === 'EXPIRADA'
            ? this.SESSION_STATUS_EXPIRADA
            : this.SESSION_STATUS_FINALIZADA,
        fechaFin: new Date().toISOString(),
        tiempoTranscurrido: summary.elapsedSeconds,
        puntajeFinal: summary.score,
        errores: this.getSerieAccumulatedErrors(progress),
        pistasUsadas: this.getSerieAccumulatedHints(progress),
        seed: rules.seed,
        seedId: rules.seedId,
        serieProgress: progress,
      },
    );

    return {
      session: this.withHydratedSerieSession(updatedSession, rules, progress),
      result,
      summary,
    };
  }

  private async marcarSesionExpirada(
    accessToken: string,
    session: SesionTorneoRecord,
    elapsedSeconds: number,
  ): Promise<SesionTorneoRecord> {
    if (!session._id) {
      throw new BadRequestException(
        'La sesion del torneo no trae id y no puede expirar correctamente.',
      );
    }

    return this.roble.update<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      '_id',
      session._id,
      {
        estado: this.SESSION_STATUS_EXPIRADA,
        fechaFin: new Date().toISOString(),
        tiempoTranscurrido: elapsedSeconds,
        puntajeFinal: 0,
        errores: session.errores ?? 0,
        pistasUsadas: session.pistasUsadas ?? 0,
      },
    );
  }

  private async createSerieV2Session(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    rules: SudokuTournamentRules,
    attemptsUsed: number,
  ): Promise<SesionTorneoRecord> {
    const startedAt = new Date().toISOString();
    const serieProgress = this.buildSerieV2SessionProgress(rules, startedAt);
    const session: SesionTorneoRecord = {
      torneoId,
      usuarioId,
      juegoId: rules.juegoId,
      estado: this.SESSION_STATUS_INICIADA,
      seed: rules.seed,
      seedId: rules.seedId,
      serieProgress,
      intentoNumero: attemptsUsed + 1,
      fechaInicio: startedAt,
      fechaFin: null,
      tiempoTranscurrido: null,
      puntajeFinal: null,
      errores: null,
      pistasUsadas: null,
    };

    const result = await this.roble.insert<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      [session],
    );
    const inserted = result.inserted[0];
    if (!inserted) {
      const reason =
        result.skipped?.[0]?.reason ?? 'Sin razon reportada por ROBLE';
      throw new BadRequestException(
        `No se pudo iniciar la sesion del torneo: ${reason}`,
      );
    }

    return this.withHydratedSerieSession(inserted, rules, serieProgress);
  }

  private async resumeSerieV2Session(
    accessToken: string,
    torneo: TorneoRecord,
    session: SesionTorneoRecord,
    rules: SudokuTournamentRules,
  ): Promise<StartTournamentSessionResponse> {
    if (!session._id) {
      throw new BadRequestException(
        'La sesion de torneo no trae id y no puede retomarse correctamente.',
      );
    }

    const now = new Date();
    const progress = this.getSerieProgress(session, rules);
    let currentBoardIndex = this.getSerieCurrentBoardIndex(progress);
    let currentBoard = progress.boards[currentBoardIndex] ?? null;

    if (!currentBoard) {
      const finalized = await this.finalizeSerieV2SessionWithProgress(
        accessToken,
        torneo,
        session,
        rules,
        progress,
        'FINALIZADA',
      );
      return this.buildStartSessionResponse(
        torneo,
        finalized.session,
        rules,
        true,
        'La serie ya no tiene retos pendientes.',
        finalized.summary,
      );
    }

    if (currentBoard.status === 'PENDIENTE') {
      this.startSerieBoard(progress, currentBoardIndex, now);
      const updatedSession = await this.roble.update<SesionTorneoRecord>(
        accessToken,
        this.TABLE_SESIONES,
        '_id',
        session._id,
        {
          seed: rules.seed,
          seedId: rules.seedId,
          serieProgress: progress,
        },
      );

        return this.buildStartSessionResponse(
          torneo,
          this.withHydratedSerieSession(updatedSession, rules, progress),
          rules,
          true,
          'Retomaste la serie y continuas con el siguiente reto disponible.',
        );
    }

    if (this.isSerieBoardPaused(currentBoard)) {
      return this.buildStartSessionResponse(
        torneo,
        this.withHydratedSerieSession(session, rules, progress),
        rules,
        true,
        `Tu reto ${currentBoard.index} esta pausado. Reanudalo para continuar.`,
      );
    }

    if (currentBoard.status !== 'EN_CURSO') {
      const nextPendingIndex = this.getNextPendingSerieBoardIndex(
        progress,
        currentBoardIndex - 1,
      );
      if (nextPendingIndex >= 0) {
        this.startSerieBoard(progress, nextPendingIndex, now);
        const updatedSession = await this.roble.update<SesionTorneoRecord>(
          accessToken,
          this.TABLE_SESIONES,
          '_id',
          session._id,
          {
            seed: rules.seed,
            seedId: rules.seedId,
            serieProgress: progress,
          },
        );

        return this.buildStartSessionResponse(
          torneo,
          this.withHydratedSerieSession(updatedSession, rules, progress),
          rules,
          true,
          'La serie quedo lista para el siguiente reto pendiente.',
        );
      }

      const finalized = await this.finalizeSerieV2SessionWithProgress(
        accessToken,
        torneo,
        session,
        rules,
        progress,
        'FINALIZADA',
      );
      return this.buildStartSessionResponse(
        torneo,
        finalized.session,
        rules,
        true,
        'La serie ya no tiene retos pendientes.',
        finalized.summary,
      );
    }

    const elapsedSeconds = this.getSerieBoardElapsedSeconds(currentBoard, now);
    const boardTimedOut =
      elapsedSeconds > (rules.boardTimeoutSeconds ?? this.SERIE_V2_BOARD_TIMEOUT_SECONDS);
    currentBoard.status = boardTimedOut ? 'VENCIDO' : 'OMITIDO';
    currentBoard.completedAt = now.toISOString();
    currentBoard.elapsedSeconds = elapsedSeconds;
    currentBoard.score = 0;
    currentBoard.pausedAt = null;
    currentBoard.boardState = null;
    currentBoard.notesState = null;

    const nextPendingIndex = this.getNextPendingSerieBoardIndex(
      progress,
      currentBoardIndex,
    );
    if (nextPendingIndex < 0) {
      const finalized = await this.finalizeSerieV2SessionWithProgress(
        accessToken,
        torneo,
        session,
        rules,
        progress,
        'FINALIZADA',
      );
      return this.buildStartSessionResponse(
        torneo,
        finalized.session,
        rules,
        true,
        boardTimedOut
          ? `El tablero ${currentBoard.index} vencio despues de 4 horas y quedo con 0 puntos.`
          : `El tablero ${currentBoard.index} quedo con 0 puntos porque se cerro la aplicacion antes de completarlo.`,
        finalized.summary,
      );
    }

    this.startSerieBoard(progress, nextPendingIndex, now);
    const updatedSession = await this.roble.update<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      '_id',
      session._id,
      {
        seed: rules.seed,
        seedId: rules.seedId,
        serieProgress: progress,
      },
    );

    return this.buildStartSessionResponse(
      torneo,
      this.withHydratedSerieSession(updatedSession, rules, progress),
      rules,
      true,
      boardTimedOut
        ? `El tablero ${currentBoard.index} vencio despues de 4 horas y quedo con 0 puntos. Continuas con el siguiente reto.`
        : `El tablero ${currentBoard.index} quedo con 0 puntos porque se cerro la aplicacion antes de completarlo. Continuas con el siguiente reto.`,
    );
  }

  private async upsertResultadoTorneo(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    puntaje: number,
    tiempo: number,
    rankingSortMode: RankingSortMode = this.RANKING_SORT_SCORE,
  ): Promise<ResultadoRecord> {
    const existentes = await this.roble.read<ResultadoRecord>(
      accessToken,
      this.TABLE_RESULTADOS,
      { torneoId, usuarioId },
    );

    const nuevoResultado: ResultadoRecord = {
      torneoId,
      usuarioId,
      puntaje,
      tiempo,
      fechaRegistro: new Date().toISOString(),
    };

    if (!existentes.length) {
      const result = await this.roble.insert<ResultadoRecord>(
        accessToken,
        this.TABLE_RESULTADOS,
        [nuevoResultado],
      );

      const inserted = result.inserted[0];
      if (!inserted) {
        const reason =
          result.skipped?.[0]?.reason ?? 'Sin razón reportada por ROBLE';
        throw new BadRequestException(
          `No se pudo registrar el resultado: ${reason}`,
        );
      }

      const [enrichedInserted] = await this.attachUserNames([inserted], {
        accessToken,
      });
      return enrichedInserted ?? inserted;
    }

    const actual = existentes[0];
    const esMejor = this.isBetterRankingResult(
      nuevoResultado,
      actual,
      rankingSortMode,
    );

    if (!esMejor) {
      return actual;
    }

    if (!actual._id) {
      throw new BadRequestException(
        'El resultado existente no trae id y no se puede actualizar.',
      );
    }

    const updated = await this.roble.update<ResultadoRecord>(
      accessToken,
      this.TABLE_RESULTADOS,
      '_id',
      actual._id!,
      {
        puntaje: nuevoResultado.puntaje,
        tiempo: nuevoResultado.tiempo,
        fechaRegistro: nuevoResultado.fechaRegistro,
      },
    );
    const [enrichedUpdated] = await this.attachUserNames([updated], {
      accessToken,
    });
    return enrichedUpdated ?? updated;
  }
  private calcularEstadoAutomatico(torneo: TorneoRecord): EstadoTorneo | null {
    const estado = this.toEstadoTorneo(torneo.estado);

    // Si no coincide con el enum (estado raro), no tocamos nada
    if (!estado) return null;

    // Estados que NO deben ser sobre-escritos por fechas
    if (estado === EstadoTorneo.CANCELADO) return null;
    if (estado === EstadoTorneo.PAUSADO) return null;
    if (estado === EstadoTorneo.BORRADOR) return null;

    const inicio = this.parseTournamentDate(torneo.fechaInicio);
    const fin = this.parseTournamentDate(torneo.fechaFin);
    const ahora = new Date();

    if (!inicio || !fin) {
      return null;
    }

    if (ahora > fin) return EstadoTorneo.FINALIZADO;
    if (estado === EstadoTorneo.ACTIVO) return EstadoTorneo.ACTIVO;
    if (ahora >= inicio && ahora <= fin) return EstadoTorneo.ACTIVO;

    return EstadoTorneo.PROGRAMADO;
  }

  private isTournamentStartPending(
    torneo: TorneoRecord,
    referenceDate = new Date(),
  ): boolean {
    const inicio = this.parseTournamentDate(torneo.fechaInicio);
    if (!inicio) return false;
    return referenceDate < inicio;
  }

  private assertTournamentHasStarted(torneo: TorneoRecord): void {
    if (!this.isTournamentStartPending(torneo)) return;

    throw new BadRequestException(
      'El torneo aun no ha iniciado. Podras jugar cuando llegue la fecha de inicio configurada.',
    );
  }

  private async finalizeTournamentStateChange(
    accessToken: string,
    previousTournament: TorneoRecord,
    updatedTournament: TorneoRecord,
    options: { failSilently?: boolean } = {},
  ): Promise<TorneoRecord> {
    const previousState = this.toEstadoTorneo(previousTournament.estado);
    const updatedState = this.toEstadoTorneo(updatedTournament.estado);

    if (
      previousState === updatedState ||
      updatedState !== EstadoTorneo.ACTIVO ||
      !this.isPvpTournament(updatedTournament) ||
      this.isTournamentStartPending(updatedTournament)
    ) {
      return updatedTournament;
    }

    try {
      await this.ensurePvpBracketForTournament(accessToken, updatedTournament);
      return updatedTournament;
    } catch (error) {
      if (updatedTournament._id && previousState) {
        try {
          await this.roble.update<TorneoRecord>(
            accessToken,
            this.TABLE_TORNEOS,
            '_id',
            updatedTournament._id,
            { estado: previousState },
          );
        } catch {
          // Si el rollback falla, preferimos propagar el error original.
        }
      }

      if (options.failSilently) {
        return previousTournament;
      }

      throw error;
    }
  }

  private async syncEstadoPorFecha(
    accessToken: string,
    torneo: TorneoRecord,
  ): Promise<TorneoRecord> {
    const nuevoEstado = this.calcularEstadoAutomatico(torneo);
    if (!nuevoEstado) return torneo;

    const estadoActual = this.toEstadoTorneo(torneo.estado);
    if (!estadoActual) {
      throw new BadRequestException('Estado actual invalido en torneo.');
    }
    if (estadoActual === nuevoEstado) return torneo;

    if (!torneo._id) return torneo;

    const actualizado = await this.roble.update<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
      '_id',
      torneo._id,
      {
        estado: nuevoEstado,
      },
    );

    return this.finalizeTournamentStateChange(accessToken, torneo, actualizado, {
      failSilently: true,
    });
  }

  async obtenerTorneoDetalle(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
    codigoAcceso?: string,
  ): Promise<TorneoRecord> {
    const sincronizado = await this.getAuthenticatedReadableTournament(
      accessToken,
      torneoId,
      usuarioId,
      userRole,
      codigoAcceso,
    );

    const [enriched] = await this.attachCreatorNames(
      [
        this.sanitizeTournamentForViewer(
          sincronizado,
          usuarioId,
          userRole,
        ),
      ],
      { accessToken },
    );

    return enriched;
  }

  async listarTorneosPublicos(): Promise<TorneoRecord[]> {
    const torneos = await this.roble.readWithServiceAccount<TorneoRecord>(
      this.TABLE_TORNEOS,
    );
    const sincronizados = torneos.map((torneo) => this.withComputedEstado(torneo));
    const visibles = (
      await Promise.all(
        sincronizados.map(async (torneo) =>
          (await this.canSeePublicTournament(torneo)) ? torneo : null,
        ),
      )
    )
      .filter((torneo): torneo is TorneoRecord => Boolean(torneo))
      .map((torneo) => ({
        ...this.sanitizeTournamentForPublic(torneo),
        inscrito: false,
      }));

    return this.attachCreatorNames(
      visibles,
      await this.getServiceNameLookupOptions(),
    );
  }

  async obtenerTorneoDetallePublico(torneoId: string): Promise<TorneoRecord> {
    const torneo = await this.getPublicReadableTournament(torneoId);
    const [enriched] = await this.attachCreatorNames(
      [this.sanitizeTournamentForPublic(torneo)],
      await this.getServiceNameLookupOptions(),
    );

    return enriched ?? this.sanitizeTournamentForPublic(torneo);
  }

  async resolverTorneoPrivadoPorCodigo(
    accessToken: string,
    codigoAcceso: string,
    usuarioId: string,
    userRole: string,
  ): Promise<TorneoRecord> {
    const normalizedCode = this.toUpperSafe(codigoAcceso);
    if (!normalizedCode) {
      throw new BadRequestException(
        'Debes indicar un codigo de acceso valido.',
      );
    }

    const rows = await this.roble.read<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
      { codigoAcceso: normalizedCode },
    );

    if (!rows.length) {
      throw new NotFoundException(
        'No encontramos un torneo privado disponible con ese codigo.',
      );
    }

    const normalizedUserId = String(usuarioId ?? '').trim();
    const joinedTournamentIds = await this.getJoinedTournamentIds(
      accessToken,
      usuarioId,
    );
    const sincronizados = await Promise.all(
      rows.map(async (torneo) => {
        try {
          return await this.syncEstadoPorFecha(accessToken, torneo);
        } catch {
          return torneo;
        }
      }),
    );

    const accesibles = (
      await Promise.all(
        sincronizados.map(async (torneo) => {
          if (torneo.esPublico !== false) {
            return null;
          }

          const canOpenWithPrivateCode = this.canOpenPrivateTournamentWithCode(
            torneo,
            normalizedCode,
          );
          const canOpen = await this.canOpenTournamentDetailForViewer(
            accessToken,
            torneo,
            usuarioId,
            userRole,
            joinedTournamentIds,
          );

          if (!canOpen && !canOpenWithPrivateCode) {
            return null;
          }

          if (
            !this.canManageTournament(torneo, normalizedUserId, userRole) &&
            !(torneo._id && joinedTournamentIds.has(torneo._id)) &&
            !this.isBrowsableState(torneo.estado) &&
            !canOpenWithPrivateCode
          ) {
            return null;
          }

          if (
            canOpenWithPrivateCode &&
            this.isPvpTournament(torneo) &&
            !this.canManageTournament(torneo, normalizedUserId, userRole) &&
            !(torneo._id && joinedTournamentIds.has(torneo._id)) &&
            (await this.isPvpTournamentFull(accessToken, torneo))
          ) {
            return null;
          }

          return torneo;
        }),
      )
    ).filter((torneo): torneo is TorneoRecord => Boolean(torneo));

    if (!accesibles.length) {
      throw new NotFoundException(
        'No encontramos un torneo privado disponible con ese codigo.',
      );
    }

    const manejables = accesibles.filter((torneo) =>
      this.canManageTournament(torneo, normalizedUserId, userRole),
    );
    if (manejables.length === 1) {
      const [enriched] = await this.attachCreatorNames(
        [
          this.sanitizeTournamentForViewer(
            manejables[0],
            usuarioId,
            userRole,
          ),
        ],
        { accessToken },
      );
      return enriched ?? manejables[0];
    }

    const inscritos = accesibles.filter(
      (torneo) => torneo._id && joinedTournamentIds.has(torneo._id),
    );
    if (inscritos.length === 1) {
      const [enriched] = await this.attachCreatorNames(
        [
          this.sanitizeTournamentForViewer(
            inscritos[0],
            usuarioId,
            userRole,
          ),
        ],
        { accessToken },
      );
      return enriched ?? inscritos[0];
    }

    if (accesibles.length > 1) {
      throw new BadRequestException(
        'Ese codigo coincide con varios torneos. Usa el enlace de invitacion.',
      );
    }

    const [enriched] = await this.attachCreatorNames(
      [
        this.sanitizeTournamentForViewer(
          accesibles[0],
          usuarioId,
          userRole,
        ),
      ],
      { accessToken },
    );
    return enriched ?? accesibles[0];
  }

  async actualizarEstadoTorneo(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
    nuevoEstado: EstadoTorneo,
  ): Promise<TorneoRecord> {
    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase) {
      throw new NotFoundException('Torneo no existe');
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);

    // El creador o un admin pueden cambiar el estado del torneo
    if (!this.canManageTournament(torneo, usuarioId, userRole)) {
      throw new ForbiddenException(
        'Solo el creador o un admin pueden cambiar el estado del torneo.',
      );
    }

    // No permitimos cambios de estado si el torneo ya está FINALIZADO o CANCELADO
    const estadoActual = this.toEstadoTorneo(torneo.estado);
    if (!estadoActual) {
      throw new BadRequestException('Estado actual inválido en torneo.');
    }

    if (
      estadoActual === EstadoTorneo.FINALIZADO ||
      estadoActual === EstadoTorneo.CANCELADO
    ) {
      throw new BadRequestException(
        'No se puede cambiar el estado de un torneo FINALIZADO o CANCELADO.',
      );
    }

    // Validación de transiciones permitidas
    const allowed: Record<EstadoTorneo, EstadoTorneo[]> = {
      [EstadoTorneo.BORRADOR]: [
        EstadoTorneo.ACTIVO,
        EstadoTorneo.PROGRAMADO,
        EstadoTorneo.CANCELADO,
      ],
      [EstadoTorneo.PROGRAMADO]: [
        EstadoTorneo.ACTIVO,
        EstadoTorneo.PAUSADO,
        EstadoTorneo.CANCELADO,
      ],
      [EstadoTorneo.ACTIVO]: [EstadoTorneo.PAUSADO, EstadoTorneo.CANCELADO],
      [EstadoTorneo.PAUSADO]: [
        EstadoTorneo.PROGRAMADO,
        EstadoTorneo.ACTIVO,
        EstadoTorneo.CANCELADO,
      ],
      [EstadoTorneo.FINALIZADO]: [],
      [EstadoTorneo.CANCELADO]: [],
    };

    const estadoDestino = this.toUpperSafe(nuevoEstado) as EstadoTorneo;
    if (!this.toEstadoTorneo(estadoDestino)) {
      throw new BadRequestException(`Estado destino inválido: ${estadoDestino}`);
    }
    if (estadoDestino === estadoActual) {
      return torneo;
    }

    const permitidos = allowed[estadoActual] ?? [];
    if (!permitidos.includes(estadoDestino)) {
      throw new BadRequestException(
        `Transición inválida: ${estadoActual} -> ${estadoDestino}`,
      );
    }

    // Guardamos
    if (!torneo._id)
      throw new BadRequestException('Torneo sin _id (no se puede actualizar).');

    const actualizado = await this.roble.update<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
      '_id',
      torneo._id,
      { estado: estadoDestino },
    );
    const actualizadoFinal = await this.finalizeTournamentStateChange(
      accessToken,
      torneo,
      actualizado,
    );
    const [enriched] = await this.attachCreatorNames([actualizadoFinal], {
      accessToken,
    });
    return enriched ?? actualizadoFinal;
  }

  async editarTorneo(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
    dto: UpdateTorneoDto,
  ): Promise<TorneoRecord> {
    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase) {
      throw new NotFoundException('Torneo no existe');
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);

    if (!this.canManageTournament(torneo, usuarioId, userRole)) {
      throw new ForbiddenException(
        'Solo el creador o un admin pueden editar el torneo.',
      );
    }

    const estadoActual = this.toEstadoTorneo(torneo.estado);
    if (!estadoActual) {
      throw new BadRequestException('Estado actual invalido en torneo.');
    }

    if (
      (estadoActual === EstadoTorneo.FINALIZADO ||
        estadoActual === EstadoTorneo.CANCELADO) &&
      !this.isAdminRole(userRole)
    ) {
      throw new BadRequestException(
        'No se puede editar un torneo FINALIZADO o CANCELADO.',
      );
    }

    if (estadoActual === EstadoTorneo.ACTIVO && !this.isAdminRole(userRole)) {
      const tipoActual = this.getTournamentType(torneo);
      const tipoNuevo =
        dto.tipo !== undefined
          ? this.parseTournamentType(dto.tipo, {
              fallback: tipoActual,
              strict: true,
            })
          : undefined;
      const cambioTipo = Boolean(tipoNuevo && tipoNuevo !== tipoActual);
      const cambioFechaInicio =
        dto.fechaInicio !== undefined &&
        String(dto.fechaInicio).trim() !== String(torneo.fechaInicio).trim();
      const cambioFechaFin =
        dto.fechaFin !== undefined &&
        String(dto.fechaFin).trim() !== String(torneo.fechaFin).trim();
      const cambioConfiguracion = dto.configuracion !== undefined;

      if (
        cambioTipo ||
        cambioFechaInicio ||
        cambioFechaFin ||
        cambioConfiguracion
      ) {
        throw new BadRequestException(
          'No se puede cambiar el formato, las fechas ni las reglas de un torneo ACTIVO.',
        );
      }
    }

    const updates: Record<string, unknown> = {};
    const tipoObjetivo =
      dto.tipo !== undefined
        ? this.parseTournamentType(dto.tipo, {
            fallback: this.getTournamentType(torneo),
            strict: true,
          })
        : this.getTournamentType(torneo);

    if (dto.nombre !== undefined) updates.nombre = dto.nombre;
    if (dto.descripcion !== undefined) updates.descripcion = dto.descripcion;
    if (dto.tipo !== undefined) {
      updates.tipo = tipoObjetivo;
    }

    if (dto.fechaInicio !== undefined) updates.fechaInicio = dto.fechaInicio;
    if (dto.fechaFin !== undefined) updates.fechaFin = dto.fechaFin;

    if (dto.recurrencia !== undefined) {
      const recurrencia = this.toUpperSafe(dto.recurrencia);
      if (recurrencia) updates.recurrencia = recurrencia;
    }

    if (dto.configuracion !== undefined) {
      const nextConfig = this.sanitizeTournamentConfig(dto.configuracion, {
        strict: true,
        tournamentType: tipoObjetivo,
      });
      const existingSnapshot = this.readStoredPvpBracketSnapshotFromConfig(
        this.getTournamentConfig(torneo),
      );
      if (
        tipoObjetivo === this.TOURNAMENT_TYPE_PVP &&
        existingSnapshot &&
        !this.isPlainObject(
          (nextConfig as Record<string, unknown>)[this.PVP_BRACKET_SNAPSHOT_KEY],
        )
      ) {
        nextConfig[this.PVP_BRACKET_SNAPSHOT_KEY] = existingSnapshot;
      }
      updates.configuracion = nextConfig;
    } else if (dto.tipo !== undefined) {
      updates.configuracion = this.sanitizeTournamentConfig(
        torneo.configuracion,
        {
          strict: true,
          tournamentType: tipoObjetivo,
        },
      );
    }

    if (dto.esPublico !== undefined) {
      updates.esPublico = dto.esPublico;

      if (dto.esPublico === false) {
        const codigoExistente = torneo.codigoAcceso;
        const codigo = codigoExistente ?? generarCodigoAcceso(6);
        updates.codigoAcceso = codigo;
      }
    }

    if (!torneo._id) {
      throw new BadRequestException(
        'Torneo sin _id (no se puede actualizar).',
      );
    }

    const actualizado = await this.roble.update<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
      '_id',
      torneo._id,
      updates,
    );

    const sincronizado = await this.syncEstadoPorFecha(
      accessToken,
      actualizado,
    );
    const [enriched] = await this.attachCreatorNames([sincronizado], {
      accessToken,
    });
    return enriched ?? sincronizado;
  }

  async cancelarTorneo(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
  ): Promise<TorneoRecord> {
    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase) {
      throw new NotFoundException('Torneo no existe');
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);

    // El creador o un admin pueden cancelar el torneo
    if (!this.canManageTournament(torneo, usuarioId, userRole)) {
      throw new ForbiddenException(
        'Solo el creador o un admin pueden cancelar el torneo.',
      );
    }

    const estadoActual = this.toEstadoTorneo(torneo.estado);
    if (!estadoActual) throw new Error('Estado actual inválido en torneo.');

    // Si ya está cancelado, lo devolvemos tal cual
    if (estadoActual === EstadoTorneo.CANCELADO) {
      return torneo;
    }

    // No se puede cancelar si ya finalizó
    if (estadoActual === EstadoTorneo.FINALIZADO) {
      throw new BadRequestException('No se puede cancelar un torneo FINALIZADO.');
      throw new Error('No se puede cancelar un torneo FINALIZADO.');
    }

    if (!torneo._id) {
      throw new BadRequestException('Torneo sin _id (no se puede actualizar).');
      throw new Error('Torneo sin _id (no se puede actualizar).');
    }

    const actualizado = await this.roble.update<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
      '_id',
      torneo._id,
      { estado: EstadoTorneo.CANCELADO },
    );

    const [enriched] = await this.attachCreatorNames([actualizado], {
      accessToken,
    });
    return enriched ?? actualizado;
  }

  async listarTorneos(
    accessToken: string,
    usuarioId: string,
    userRole: string,
  ): Promise<TorneoRecord[]> {
    const torneos = await this.roble.read<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
    );
    const joinedTournamentIds = await this.getJoinedTournamentIds(
      accessToken,
      usuarioId,
    );

    const sincronizados = await Promise.all(
      torneos.map(async (t) => {
        try {
          return await this.syncEstadoPorFecha(accessToken, t);
        } catch {
          return t;
        }
      }),
    );

    const visibles = (
      await Promise.all(
        sincronizados.map(async (torneo) => {
          const canSee = await this.canSeeTournamentInListForViewer(
            accessToken,
            torneo,
            usuarioId,
            userRole,
            joinedTournamentIds,
          );
          return canSee ? torneo : null;
        }),
      )
    )
      .filter((torneo): torneo is TorneoRecord => Boolean(torneo))
      .map((torneo) =>
        this.sanitizeTournamentForViewer(torneo, usuarioId, userRole),
      )
      .map((torneo) => ({
        ...torneo,
        inscrito: Boolean(torneo._id && joinedTournamentIds.has(torneo._id)),
      }));

    return this.attachCreatorNames(visibles, { accessToken });
  }

  // Aqui crearíamos un nuevo torneo, insertando un nuevo registro en la tabla "Torneos" de ROBLE
  async crearTorneo(
    accessToken: string,
    creadorId: string,
    dto: CreateTorneoDto,
  ): Promise<TorneoRecord> {
    const esPublico = dto.esPublico;
    const codigoAcceso = esPublico ? undefined : generarCodigoAcceso(6);
    const tournamentType = this.parseTournamentType(dto.tipo, { strict: true });
    const configuracion = this.sanitizeTournamentConfig(dto.configuracion, {
      strict: true,
      tournamentType,
    });
    const torneo: TorneoRecord = {
      nombre: dto.nombre,
      descripcion: dto.descripcion,
      creadorId,
      codigoAcceso: dto.codigoAcceso ?? null,
      esPublico: dto.esPublico,
      estado: EstadoTorneo.BORRADOR,
      tipo: tournamentType,
      fechaInicio: dto.fechaInicio,
      fechaFin: dto.fechaFin,
      recurrencia: this.toUpperSafe(dto.recurrencia ?? 'NINGUNA'),
      configuracion,
      fechaCreacion: new Date().toISOString(),
    };

    if (!esPublico && codigoAcceso) {
      torneo.codigoAcceso = codigoAcceso;
    }

    const result = await this.roble.insert<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
      [torneo],
    );

    const inserted = result.inserted[0];
    if (!inserted) {
      const reason =
        result.skipped?.[0]?.reason ?? 'Sin razón reportada por ROBLE';
      throw new BadRequestException(
        `No se pudo insertar el resultado por este motivo: ${reason}`,
      );
    }
    const [enriched] = await this.attachCreatorNames([inserted], { accessToken });
    return enriched ?? inserted;
  }

  // Aqui obetenemos la información de un torneo específico
  async obtenerTorneoPorId(
    accessToken: string,
    torneoId: string,
  ): Promise<TorneoRecord | null> {
    const rows = await this.roble.read<TorneoRecord>(
      accessToken,
      this.TABLE_TORNEOS,
      { _id: torneoId },
    );
    return rows[0] ?? null;
  }

  // Aqui actualizamos la información de un torneo específico
  async usuarioYaInscrito(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
  ): Promise<boolean> {
    const rows = await this.roble.read<ParticipanteRecord>(
      accessToken,
      this.TABLE_PARTICIPANTES,
      { torneoId, usuarioId },
    );
    return rows.length > 0;
  }

  // Aqui unimos a un usuario a un torneo específico
  async unirseATorneo(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    codigoAcceso?: string,
  ): Promise<ParticipanteRecord> {
    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase) {
      throw new NotFoundException('Este torneo no existe');
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);
    const estado = this.toEstadoTorneo(torneo.estado);
    if (
      estado === EstadoTorneo.FINALIZADO ||
      estado === EstadoTorneo.CANCELADO
    ) {
      throw new BadRequestException(
        'No se puede unir a un torneo FINALIZADO o CANCELADO.',
      );
    }

    // Evitamos duplicado de inscripción
    const ya = await this.usuarioYaInscrito(accessToken, torneoId, usuarioId);
    if (ya) {
      throw new BadRequestException('El usuario ya esta inscrito en este torneo');
    }
    if (ya) throw new Error('El usuario ya está inscrito en este torneo');

    // Validamos el código de acceso si el torneo es privado
    if (this.isPvpTournament(torneo)) {
      const config = this.sanitizeTournamentConfig(torneo.configuracion, {
        tournamentType: torneo.tipo,
      });
      const bracketSize = this.resolvePvpBracketSize(config.bracketSize);
      if (bracketSize !== null) {
        const currentParticipants = await this.getTournamentParticipantCount(
          accessToken,
          torneoId,
        );
        if (currentParticipants >= bracketSize) {
          throw new BadRequestException(
            `Este torneo PvP ya completo el cupo de ${bracketSize} participantes.`,
          );
        }
      }
    }

    if (torneo.esPublico === false) {
      const normalizedCode = this.toUpperSafe(codigoAcceso);
      if (!normalizedCode) {
        throw new BadRequestException(
          'Este torneo es privado y requiere un codigo de acceso valido',
        );
      }
      if (
        !torneo.codigoAcceso ||
        normalizedCode !== this.toUpperSafe(torneo.codigoAcceso)
      ) {
        throw new BadRequestException('Codigo de acceso invalido');
      }
    }

    const participante: ParticipanteRecord = {
      torneoId,
      usuarioId,
      fechaUnion: new Date().toISOString(),
    };

    const result = await this.roble.insert<ParticipanteRecord>(
      accessToken,
      this.TABLE_PARTICIPANTES,
      [participante],
    );

    const inserted = result.inserted[0];
    if (!inserted) {
      const reason =
        result.skipped?.[0]?.reason ?? 'Sin razón reportada por ROBLE';
      throw new Error(
        `No se pudo insertar el participante por este motivo: ${reason}`,
      );
    }

    const [enriched] = await this.attachUserNames([inserted], { accessToken });
    return enriched ?? inserted;
  }

  // Aqui listamos los participantes de un torneo específico
  async listarParticipantes(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
  ): Promise<ParticipanteRecord[]> {
    await this.getAuthenticatedReadableTournament(
      accessToken,
      torneoId,
      usuarioId,
      userRole,
    );

    const participantes = await this.roble.read<ParticipanteRecord>(
      accessToken,
      this.TABLE_PARTICIPANTES,
      { torneoId },
    );
    return this.attachUserNames(participantes, { accessToken });
  }

  async listarParticipantesPublicos(
    torneoId: string,
  ): Promise<ParticipanteRecord[]> {
    await this.getPublicReadableTournament(torneoId);

    const participantes = await this.roble.readWithServiceAccount<ParticipanteRecord>(
      this.TABLE_PARTICIPANTES,
      { torneoId },
    );
    return this.attachUserNames(
      participantes,
      await this.getServiceNameLookupOptions(),
    );
  }

  async diagnosticarSesionesTorneo(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
  ): Promise<TorneoSessionAuditResponse> {
    await this.getAuthenticatedReadableTournament(
      accessToken,
      torneoId,
      usuarioId,
      userRole,
    );

    const [
      participantesResult,
      sesionesResult,
      resultadosResult,
    ] = await Promise.all([
      this.readAuditTableSafe<ParticipanteRecord>(
        accessToken,
        this.TABLE_PARTICIPANTES,
        { torneoId },
      ),
      this.readAuditTableSafe<SesionTorneoRecord>(
        accessToken,
        this.TABLE_SESIONES,
        { torneoId },
      ),
      this.readAuditTableSafe<ResultadoRecord>(
        accessToken,
        this.TABLE_RESULTADOS,
        { torneoId },
      ),
    ]);

    const participantes = participantesResult.rows;
    const sesiones = sesionesResult.rows;
    const resultados = resultadosResult.rows;
    const errores = {
      ...(participantesResult.error
        ? { participantes: participantesResult.error }
        : {}),
      ...(sesionesResult.error ? { sesiones: sesionesResult.error } : {}),
      ...(resultadosResult.error ? { resultados: resultadosResult.error } : {}),
    };

    const participantesByUser = new Map<string, ParticipanteRecord>();
    for (const participante of participantes) {
      const id = this.normalizeUserId(participante.usuarioId);
      if (id && !participantesByUser.has(id)) {
        participantesByUser.set(id, participante);
      }
    }

    const sesionesByUser = new Map<string, SesionTorneoRecord[]>();
    for (const session of sesiones) {
      const id = this.normalizeUserId(session.usuarioId);
      if (!id) continue;
      const current = sesionesByUser.get(id) ?? [];
      current.push(session);
      sesionesByUser.set(id, current);
    }

    const bestResultByUser = new Map<string, ResultadoRecord>();
    for (const result of this.sortRankingRows(resultados)) {
      const id = this.normalizeUserId(result.usuarioId);
      if (id && !bestResultByUser.has(id)) {
        bestResultByUser.set(id, result);
      }
    }

    const participantesAudit = Array.from(participantesByUser.values())
      .map((participante) => {
        const id = this.normalizeUserId(participante.usuarioId);
        const userSessions = this.sortTournamentSessions(sesionesByUser.get(id) ?? []);
        const result = bestResultByUser.get(id) ?? null;
        const diagnosis = this.resolveAuditDiagnosis(userSessions, result);

        return {
          usuarioId: id,
          usuarioNombre: participante.usuarioNombre ?? result?.usuarioNombre ?? null,
          fechaUnion: participante.fechaUnion ?? null,
          sesiones: userSessions,
          resultado: result,
          ...diagnosis,
        };
      })
      .sort((left, right) => {
        if (left.estadoDiagnostico !== right.estadoDiagnostico) {
          return left.estadoDiagnostico.localeCompare(right.estadoDiagnostico);
        }
        return (left.usuarioNombre || left.usuarioId).localeCompare(
          right.usuarioNombre || right.usuarioId,
        );
      });

    const sesionesHuerfanas = this.sortTournamentSessions(
      sesiones.filter(
        (session) => !participantesByUser.has(this.normalizeUserId(session.usuarioId)),
      ),
    );
    const resultadosHuerfanos = this.sortRankingRows(
      resultados.filter(
        (result) => !participantesByUser.has(this.normalizeUserId(result.usuarioId)),
      ),
    );

    const rowsWithoutResult = participantesAudit.filter((row) => !row.resultado);

    return {
      torneoId,
      generadoEn: new Date().toISOString(),
      errores,
      resumen: {
        inscritos: participantesAudit.length,
        resultados: resultados.length,
        sesiones: sesiones.length,
        conResultado: participantesAudit.length - rowsWithoutResult.length,
        sinResultado: rowsWithoutResult.length,
        sinSesion: participantesAudit.filter((row) => !row.sesiones.length).length,
        conSesionIniciada: participantesAudit.filter((row) =>
          row.sesiones.some((session) => session.estado === this.SESSION_STATUS_INICIADA),
        ).length,
        conSesionFinalizada: participantesAudit.filter((row) =>
          row.sesiones.some(
            (session) => session.estado === this.SESSION_STATUS_FINALIZADA,
          ),
        ).length,
        conSesionExpirada: participantesAudit.filter((row) =>
          row.sesiones.some((session) => session.estado === this.SESSION_STATUS_EXPIRADA),
        ).length,
        conSesionAbandonada: participantesAudit.filter((row) =>
          row.sesiones.some(
            (session) => session.estado === this.SESSION_STATUS_ABANDONADA,
          ),
        ).length,
        sesionesHuerfanas: sesionesHuerfanas.length,
        resultadosHuerfanos: resultadosHuerfanos.length,
      },
      participantes: participantesAudit,
      sesionesHuerfanas,
      resultadosHuerfanos,
    };
  }

  async iniciarSesionTorneo(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
  ): Promise<StartTournamentSessionResponse> {
    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase) {
      throw new NotFoundException('Torneo no existe');
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);
    if (this.isPvpTournament(torneo)) {
      throw new BadRequestException(
        'Este torneo es de tipo PvP. Las partidas por bracket se habilitaran en la siguiente fase.',
      );
    }
    const tournamentConfig = this.sanitizeTournamentConfig(
      this.getTournamentConfig(torneo),
      {
        tournamentType: torneo.tipo,
      },
    );
    const estado = this.toEstadoTorneo(torneo.estado);
    if (estado !== EstadoTorneo.ACTIVO) {
      throw new BadRequestException(
        'Solo puedes jugar un torneo cuando su estado es ACTIVO.',
      );
    }
    this.assertTournamentHasStarted(torneo);

    if (!(await this.usuarioYaInscrito(accessToken, torneoId, usuarioId))) {
      throw new ForbiddenException(
        'Debes estar inscrito en el torneo antes de jugarlo.',
      );
    }

    const rules = await this.getTournamentRules(accessToken, torneo);
    const isSerieV2 = this.isSerieTournamentV2Config(tournamentConfig);

    const sessions = await this.listarSesionesUsuario(
      accessToken,
      torneoId,
      usuarioId,
    );
    const activeSession =
      [...sessions]
        .reverse()
        .find(
          (session) => session.estado === this.SESSION_STATUS_INICIADA,
        ) ?? null;

    if (activeSession) {
      if (isSerieV2) {
        return this.resumeSerieV2Session(
          accessToken,
          torneo,
          activeSession,
          rules,
        );
      }

      const elapsedSeconds = this.getSessionElapsedSeconds(activeSession);
      const shouldExpire = elapsedSeconds > rules.timeLimitSeconds;

      if (!shouldExpire) {
        return this.buildStartSessionResponse(
          torneo,
          activeSession,
          rules,
          true,
        );
      }

      await this.marcarSesionExpirada(
        accessToken,
        activeSession,
        elapsedSeconds,
      );
    }

    const attemptsUsed = sessions.length;
    if (attemptsUsed >= rules.attemptLimit) {
      throw new BadRequestException(
        `Ya agotaste el maximo de ${rules.attemptLimit} intento(s) permitido(s) para este torneo.`,
      );
    }

    if (isSerieV2) {
      const inserted = await this.createSerieV2Session(
        accessToken,
        torneoId,
        usuarioId,
        rules,
        attemptsUsed,
      );
      return this.buildStartSessionResponse(
        torneo,
        inserted,
        rules,
        false,
        'Sesion de torneo iniciada. Resuelve el reto actual para seguir avanzando en la serie.',
      );
    }

    const session: SesionTorneoRecord = {
      torneoId,
      usuarioId,
      juegoId: rules.juegoId,
      estado: this.SESSION_STATUS_INICIADA,
      seed: rules.seed,
      seedId: rules.seedId,
      intentoNumero: attemptsUsed + 1,
      fechaInicio: new Date().toISOString(),
      fechaFin: null,
      tiempoTranscurrido: null,
      puntajeFinal: null,
      errores: null,
      pistasUsadas: null,
    };

    const result = await this.roble.insert<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      [session],
    );
    const inserted = result.inserted[0];
    if (!inserted) {
      const reason =
        result.skipped?.[0]?.reason ?? 'Sin razon reportada por ROBLE';
      throw new BadRequestException(
        `No se pudo iniciar la sesion del torneo: ${reason}`,
      );
    }

    return this.buildStartSessionResponse(torneo, inserted, rules, false);
  }

  async finalizarSesionTorneo(
    accessToken: string,
    torneoId: string,
    sessionId: string,
    usuarioId: string,
    payload: {
      board?: unknown;
      boards?: unknown;
      errorCount?: number;
      hintsUsed?: number;
      boardElapsedSeconds?: unknown;
      boardErrorCounts?: unknown;
    },
  ): Promise<FinishTournamentSessionResponse> {
    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase) {
      throw new NotFoundException('Torneo no existe');
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);
    if (this.isPvpTournament(torneo)) {
      throw new BadRequestException(
        'Este torneo es de tipo PvP y no acepta cierre de sesiones Sudoku.',
      );
    }
    const tournamentConfig = this.sanitizeTournamentConfig(
      this.getTournamentConfig(torneo),
      {
        tournamentType: torneo.tipo,
      },
    );
    if (this.isSerieTournamentV2Config(tournamentConfig)) {
      throw new BadRequestException(
        'La nueva serie ascendente usa avance por tablero y no puede cerrarse con el flujo legado.',
      );
    }
    const estadoTorneo = this.toEstadoTorneo(torneo.estado);
    if (estadoTorneo === EstadoTorneo.CANCELADO) {
      throw new BadRequestException(
        'No puedes registrar partidas en un torneo cancelado.',
      );
    }
    this.assertTournamentHasStarted(torneo);

    const session = await this.buscarSesionPorId(
      accessToken,
      torneoId,
      usuarioId,
      sessionId,
    );
    if (!session) {
      throw new NotFoundException('La sesion de torneo no existe.');
    }

    if (session.estado !== this.SESSION_STATUS_INICIADA) {
      throw new BadRequestException(
        'Esta sesion ya fue cerrada y no puede finalizarse de nuevo.',
      );
    }

    const rules = await this.getTournamentRules(accessToken, torneo);
    const elapsedSeconds = this.getSessionElapsedSeconds(session);
    const safeErrorCount = Math.max(
      0,
      Math.trunc(Number(payload.errorCount) || 0),
    );
    const safeHintsUsed = Math.max(
      0,
      Math.trunc(Number(payload.hintsUsed) || 0),
    );

    if (safeHintsUsed > 0) {
      throw new BadRequestException(
        'Este torneo no permite pistas.',
      );
    }

    const limitExceeded = elapsedSeconds > rules.timeLimitSeconds;
    let completedBoards = 0;

    try {
      const submittedBoards = this.normalizeSubmittedBoards(
        payload,
        rules.boardCount,
      );
      completedBoards = this.countCompletedTournamentBoards(
        submittedBoards,
        rules,
      );
    } catch {
      completedBoards = 0;
    }

    if (limitExceeded) {
      const partialScore = this.calculateLegacySudokuSeriesScore({
        submittedBoards:
          this.normalizeSubmittedBoards(payload, rules.boardCount),
        rules,
        elapsedSeconds,
        totalErrorCount: safeErrorCount,
        boardElapsedSeconds: payload.boardElapsedSeconds,
        boardErrorCounts: payload.boardErrorCounts,
      });
      const result = await this.upsertResultadoTorneo(
        accessToken,
        torneoId,
        usuarioId,
        partialScore,
        elapsedSeconds,
        this.getRankingSortMode(torneo),
      );
      const expiredSession = await this.roble.update<SesionTorneoRecord>(
        accessToken,
        this.TABLE_SESIONES,
        '_id',
        sessionId,
        {
          estado: this.SESSION_STATUS_EXPIRADA,
          fechaFin: new Date().toISOString(),
          tiempoTranscurrido: elapsedSeconds,
          puntajeFinal: partialScore,
          errores: safeErrorCount,
          pistasUsadas: 0,
        },
      );

      return {
        tournament: torneo,
        session: expiredSession,
        result,
        outcome: 'EXPIRADA',
        elapsedSeconds,
        score: partialScore,
        timeLimitSeconds: rules.timeLimitSeconds,
        completedBoards,
        totalBoards: rules.boardCount,
      };
    }

    const submittedBoards = this.normalizeSubmittedBoards(payload, rules.boardCount);
    completedBoards = this.countCompletedTournamentBoards(submittedBoards, rules);

    if (completedBoards < rules.boardCount) {
      throw new BadRequestException(
        'La serie aun no esta resuelta. Completa todos los tableros o espera a que expire el tiempo.',
      );
    }

    const score = this.calculateLegacySudokuSeriesScore({
      submittedBoards,
      rules,
      elapsedSeconds,
      totalErrorCount: safeErrorCount,
      boardElapsedSeconds: payload.boardElapsedSeconds,
      boardErrorCounts: payload.boardErrorCounts,
    });

    const result = await this.upsertResultadoTorneo(
      accessToken,
      torneoId,
      usuarioId,
      score,
      elapsedSeconds,
      this.getRankingSortMode(torneo),
    );

    const updatedSession = await this.roble.update<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      '_id',
      sessionId,
        {
          estado: this.SESSION_STATUS_FINALIZADA,
          fechaFin: new Date().toISOString(),
          tiempoTranscurrido: elapsedSeconds,
          puntajeFinal: score,
          errores: safeErrorCount,
          pistasUsadas: 0,
        },
      );

    return {
      tournament: torneo,
      session: updatedSession,
      result,
      outcome: 'FINALIZADA',
      elapsedSeconds,
      score,
      timeLimitSeconds: rules.timeLimitSeconds,
      completedBoards,
      totalBoards: rules.boardCount,
    };
  }

  async avanzarTableroSerieTorneo(
    accessToken: string,
    torneoId: string,
    sessionId: string,
    usuarioId: string,
    payload: {
      action?: unknown;
      board?: unknown;
      notes?: unknown;
      errorCount?: number;
      hintsUsed?: number;
    },
  ): Promise<AdvanceTournamentSeriesBoardResponse> {
    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase) {
      throw new NotFoundException('Torneo no existe');
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);
    if (this.isPvpTournament(torneo)) {
      throw new BadRequestException(
        'Este torneo es de tipo PvP y no usa avance por tablero de Sudoku.',
      );
    }

    const tournamentConfig = this.sanitizeTournamentConfig(
      this.getTournamentConfig(torneo),
      {
        tournamentType: torneo.tipo,
      },
    );
    if (!this.isSerieTournamentV2Config(tournamentConfig)) {
      throw new BadRequestException(
        'Este endpoint solo aplica a la nueva serie ascendente.',
      );
    }

    const estadoTorneo = this.toEstadoTorneo(torneo.estado);
    if (estadoTorneo !== EstadoTorneo.ACTIVO) {
      throw new BadRequestException(
        'Solo puedes avanzar retos cuando el torneo esta ACTIVO.',
      );
    }
    this.assertTournamentHasStarted(torneo);

    const session = await this.buscarSesionPorId(
      accessToken,
      torneoId,
      usuarioId,
      sessionId,
    );
    if (!session) {
      throw new NotFoundException('La sesion de torneo no existe.');
    }

    if (session.estado !== this.SESSION_STATUS_INICIADA) {
      throw new BadRequestException(
        'Esta sesion ya fue cerrada y no puede avanzar mas retos.',
      );
    }

    const rules = await this.getTournamentRules(accessToken, torneo);
    if (rules.serieVersion !== this.SERIE_V2_CONFIG_VERSION) {
      throw new BadRequestException(
        'El torneo actual no usa la nueva serie ascendente.',
      );
    }

    const action = this.toUpperSafe(payload.action);
    const safeErrorCount = Math.max(
      0,
      Math.trunc(Number(payload.errorCount) || 0),
    );
    const safeHintsUsed = Math.max(
      0,
      Math.trunc(Number(payload.hintsUsed) || 0),
    );
    if (safeHintsUsed > 0) {
      throw new BadRequestException('Este torneo no permite pistas.');
    }

    const now = new Date();
    const progress = this.getSerieProgress(session, rules);
    const currentBoardIndex = this.getSerieCurrentBoardIndex(progress);
    const currentBoard = progress.boards[currentBoardIndex];
    if (!currentBoard) {
      const finalized = await this.finalizeSerieV2SessionWithProgress(
        accessToken,
        torneo,
        session,
        rules,
        progress,
        'FINALIZADA',
      );
      return this.buildAdvanceSerieResponse({
        torneo,
        session: finalized.session,
        rules,
        boardOutcome: 'COMPLETADO',
        boardScore: 0,
        totalScore: finalized.summary.score,
        completedBoards: finalized.summary.completedBoards,
        totalBoards: finalized.summary.totalBoards,
        nextBoardNumber: null,
        nextBoardStarted: false,
        notice: 'La serie ya no tiene retos pendientes.',
        completedOutcome: finalized.summary,
      });
    }

    if (action === 'START_NEXT') {
      if (currentBoard.status !== 'PENDIENTE') {
        throw new BadRequestException(
          'No hay un siguiente reto pendiente listo para iniciar.',
        );
      }

      this.startSerieBoard(progress, currentBoardIndex, now);
      const updatedSession = await this.roble.update<SesionTorneoRecord>(
        accessToken,
        this.TABLE_SESIONES,
        '_id',
        sessionId,
        {
          seed: rules.seed,
          seedId: rules.seedId,
          serieProgress: progress,
        },
      );

      return this.buildAdvanceSerieResponse({
        torneo,
        session: this.withHydratedSerieSession(updatedSession, rules, progress),
        rules,
        boardOutcome: 'SIGUIENTE_INICIADO',
        boardScore: 0,
        totalScore: progress.accumulatedScore,
        completedBoards: this.countCompletedSerieBoards(progress),
        totalBoards: progress.totalBoards,
        nextBoardNumber: currentBoard.index,
        nextBoardStarted: true,
        notice: `Comienza el reto ${currentBoard.index} de ${progress.totalBoards}.`,
      });
    }

    if (action === 'PAUSE') {
      if (currentBoard.status !== 'EN_CURSO') {
        throw new BadRequestException(
          'Solo puedes pausar un reto que esta en curso.',
        );
      }

      const pausedBoardState = validateSudokuBoardShape(payload.board);
      if (!pausedBoardState) {
        throw new BadRequestException(
          'Debes enviar el estado actual del tablero para pausar.',
        );
      }

      const pausedNotesState = validateSudokuNotesShape(payload.notes);
      if (!pausedNotesState) {
        throw new BadRequestException(
          'Debes enviar las notas actuales del tablero para pausar.',
        );
      }

      if (!this.isSerieBoardPaused(currentBoard)) {
        this.pauseSerieBoard(
          currentBoard,
          pausedBoardState,
          pausedNotesState,
          safeErrorCount,
          safeHintsUsed,
          now,
        );
      }

      const updatedSession = await this.roble.update<SesionTorneoRecord>(
        accessToken,
        this.TABLE_SESIONES,
        '_id',
        sessionId,
        {
          seed: rules.seed,
          seedId: rules.seedId,
          serieProgress: progress,
        },
      );

      return this.buildAdvanceSerieResponse({
        torneo,
        session: this.withHydratedSerieSession(updatedSession, rules, progress),
        rules,
        boardOutcome: 'PAUSADO',
        boardScore: currentBoard.score,
        totalScore: progress.accumulatedScore,
        completedBoards: this.countCompletedSerieBoards(progress),
        totalBoards: progress.totalBoards,
        nextBoardNumber: null,
        nextBoardStarted: false,
        notice: `Reto ${currentBoard.index} pausado. El tiempo oficial quedo detenido.`,
      });
    }

    if (action === 'RESUME') {
      if (currentBoard.status !== 'EN_CURSO') {
        throw new BadRequestException(
          'Solo puedes reanudar un reto que esta en curso.',
        );
      }

      if (this.isSerieBoardPaused(currentBoard)) {
        this.resumeSerieBoard(progress, currentBoardIndex, now);
      }

      const updatedSession = await this.roble.update<SesionTorneoRecord>(
        accessToken,
        this.TABLE_SESIONES,
        '_id',
        sessionId,
        {
          seed: rules.seed,
          seedId: rules.seedId,
          serieProgress: progress,
        },
      );

      return this.buildAdvanceSerieResponse({
        torneo,
        session: this.withHydratedSerieSession(updatedSession, rules, progress),
        rules,
        boardOutcome: 'REANUDADO',
        boardScore: currentBoard.score,
        totalScore: progress.accumulatedScore,
        completedBoards: this.countCompletedSerieBoards(progress),
        totalBoards: progress.totalBoards,
        nextBoardNumber: currentBoard.index,
        nextBoardStarted: false,
        notice: `Reto ${currentBoard.index} reanudado. El tiempo continua desde donde quedo.`,
      });
    }

    if (currentBoard.status !== 'EN_CURSO') {
      throw new BadRequestException(
        'El reto actual no esta en curso y no puede registrarse todavia.',
      );
    }

    if (this.isSerieBoardPaused(currentBoard)) {
      throw new BadRequestException(
        'El reto actual esta pausado. Reanudalo antes de registrar avances.',
      );
    }

    const boardElapsedSeconds = this.getSerieBoardElapsedSeconds(currentBoard, now);
    let boardOutcome: AdvanceTournamentSeriesBoardResponse['boardOutcome'];
    let boardScore = 0;

    if (action === 'COMPLETE') {
      const submittedBoard = validateSudokuBoardShape(payload.board);
      if (!submittedBoard) {
        throw new BadRequestException(
          'Debes enviar un tablero Sudoku valido para completar el reto actual.',
        );
      }

      const solution = generateSudokuSolution(currentBoard.seed);
      if (!isSolvedSudokuBoard(submittedBoard, solution)) {
        throw new BadRequestException(
          'Debes completar correctamente el tablero antes de continuar.',
        );
      }

      const difficulty = resolveSudokuTournamentDifficulty(
        currentBoard.difficultyKey || currentBoard.difficultyLabel,
      );
      const puzzle = createSudokuPuzzle(
        solution,
        Number(currentBoard.holes) || difficulty.holes,
        currentBoard.seed,
      );
      boardScore = calculateSudokuBoardScore({
        puzzle,
        board: submittedBoard,
        solution,
        elapsedSeconds: boardElapsedSeconds,
        errorCount: safeErrorCount,
        hintsUsed: 0,
        difficulty,
      });
      boardOutcome = 'COMPLETADO';
    } else if (action === 'SKIP') {
      boardOutcome = 'OMITIDO';
    } else if (action === 'TIMEOUT') {
      boardOutcome = 'VENCIDO';
    } else {
      throw new BadRequestException(
        'La accion solicitada no es valida para la serie ascendente.',
      );
    }

    currentBoard.status =
      boardOutcome === 'COMPLETADO'
        ? 'COMPLETADO'
        : boardOutcome === 'VENCIDO'
          ? 'VENCIDO'
          : 'OMITIDO';
    currentBoard.completedAt = now.toISOString();
    currentBoard.elapsedSeconds = boardElapsedSeconds;
    currentBoard.score = boardScore;
    currentBoard.errorCount = safeErrorCount;
    currentBoard.hintsUsed = 0;
    currentBoard.pausedAt = null;
    currentBoard.boardState = null;
    currentBoard.notesState = null;
    progress.accumulatedScore = Math.max(
      0,
      Math.trunc(Number(progress.accumulatedScore) || 0) + boardScore,
    );

    const nextPendingIndex = this.getNextPendingSerieBoardIndex(
      progress,
      currentBoardIndex,
    );
    if (nextPendingIndex < 0) {
      const finalized = await this.finalizeSerieV2SessionWithProgress(
        accessToken,
        torneo,
        session,
        rules,
        progress,
        'FINALIZADA',
      );
      return this.buildAdvanceSerieResponse({
        torneo,
        session: finalized.session,
        rules,
        boardOutcome,
        boardScore,
        totalScore: finalized.summary.score,
        completedBoards: finalized.summary.completedBoards,
        totalBoards: finalized.summary.totalBoards,
        nextBoardNumber: null,
        nextBoardStarted: false,
        notice:
          boardOutcome === 'COMPLETADO'
            ? 'Completaste el ultimo reto de la serie y el resultado ya fue registrado.'
            : 'La serie termino con el cierre del ultimo reto pendiente.',
        completedOutcome: finalized.summary,
      });
    }

    progress.currentBoardIndex = nextPendingIndex;

    const shouldStartNextBoard =
      boardOutcome === 'OMITIDO' || boardOutcome === 'VENCIDO';
    if (shouldStartNextBoard) {
      this.startSerieBoard(progress, nextPendingIndex, now);
    }

    const updatedSession = await this.roble.update<SesionTorneoRecord>(
      accessToken,
      this.TABLE_SESIONES,
      '_id',
      sessionId,
      {
        seed: rules.seed,
        seedId: rules.seedId,
        serieProgress: progress,
      },
    );

    return this.buildAdvanceSerieResponse({
      torneo,
      session: this.withHydratedSerieSession(updatedSession, rules, progress),
      rules,
      boardOutcome,
      boardScore,
      totalScore: progress.accumulatedScore,
      completedBoards: this.countCompletedSerieBoards(progress),
      totalBoards: progress.totalBoards,
      nextBoardNumber:
        progress.boards[nextPendingIndex]?.index ?? nextPendingIndex + 1,
      nextBoardStarted: shouldStartNextBoard,
      notice:
        boardOutcome === 'COMPLETADO'
          ? `Reto ${currentBoard.index} completado. Decide si quieres continuar con el siguiente.`
          : boardOutcome === 'VENCIDO'
            ? `El reto ${currentBoard.index} supero las 4 horas y quedo con 0 puntos. Continuas con el siguiente.`
            : `El reto ${currentBoard.index} quedo con 0 puntos. Continuas con el siguiente.`,
    });
  }

  // Aqui registramos el resultado de un participante en un torneo
  async registrarResultado(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    dto: CreateResultadoDto,
  ): Promise<ResultadoRecord> {
    // Verificamos que el usuario esté inscrito en el torneo
    const participantes = await this.roble.read<ParticipanteRecord>(
      accessToken,
      this.TABLE_PARTICIPANTES,
      {
        torneoId,
        usuarioId,
      },
    );

    if (!participantes.length) {
      throw new ForbiddenException('El usuario no esta inscrito en este torneo.');
      throw new Error('El usuario no está inscrito en este torneo.');
    }

    // Verificamos que el torneo esté ACTIVO
    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase) {
      throw new NotFoundException('Torneo no existe');
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);
    const estado = this.toEstadoTorneo(torneo.estado);
    if (estado !== EstadoTorneo.ACTIVO) {
      throw new BadRequestException(
        'Solo se pueden registrar resultados en torneos ACTIVO.',
      );
      throw new Error('Solo se pueden registrar resultados en torneos ACTIVO.');
    }
    this.assertTournamentHasStarted(torneo);

    return this.upsertResultadoTorneo(
      accessToken,
      torneoId,
      usuarioId,
      dto.puntaje,
      dto.tiempo,
      this.getRankingSortMode(torneo),
    );

    // Buscamos el resultado existente
    const existentes = await this.roble.read<ResultadoRecord>(
      accessToken,
      this.TABLE_RESULTADOS,
      { torneoId, usuarioId },
    );

    const nuevoResultado: ResultadoRecord = {
      torneoId,
      usuarioId,
      puntaje: dto.puntaje,
      tiempo: dto.tiempo,
      fechaRegistro: new Date().toISOString(),
    };

    // Si no existe lo instertamos insertar
    if (!existentes.length) {
      const result = await this.roble.insert<ResultadoRecord>(
        accessToken,
        this.TABLE_RESULTADOS,
        [nuevoResultado],
      );

      return result.inserted[0];
    }

    // Si existe verifiacamo si es mejor
    const actual = existentes[0];

    const esMejor =
      dto.puntaje > actual.puntaje ||
      (dto.puntaje === actual.puntaje && dto.tiempo < actual.tiempo);

    if (!esMejor) {
      return actual;
    }

    // Actaulizamos el resultado existente con el nuevo resultado
    if (!actual._id) {
      throw new Error(
        'El resultado existente no trae id (no se puede actualizar).',
      );
    }

    const actualizado = await this.roble.update<ResultadoRecord>(
      accessToken,
      this.TABLE_RESULTADOS,
      '_id',
      actual._id!,
      {
        puntaje: nuevoResultado.puntaje,
        tiempo: nuevoResultado.tiempo,
        fechaRegistro: nuevoResultado.fechaRegistro,
      },
    );

    return actualizado;
  }

  // Aqui obtenemos el ranking del torneo. Por defecto se ordena por
  // puntaje (desc), tiempo (asc) y fechaRegistro (asc); algunos torneos
  // historicos pueden pedir rankingOrden="TIEMPO".
  async obtenerRanking(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
  ): Promise<ResultadoRecord[]> {
    const torneo = await this.getAuthenticatedReadableTournament(
      accessToken,
      torneoId,
      usuarioId,
      userRole,
    );

    if (this.isPvpTournament(torneo)) {
      if (this.toEstadoTorneo(torneo.estado) !== EstadoTorneo.FINALIZADO) {
        return [];
      }

      const bracket = await this.getInternalPvpBracketView(accessToken, torneo);
      const rankingPvp = this.buildPvpFinalRankingRows(torneo, bracket);
      return this.attachUserNames(rankingPvp, {
        accessToken,
      });
    }

    const resultados = await this.roble.read<ResultadoRecord>(
      accessToken,
      this.TABLE_RESULTADOS,
      { torneoId },
    );

    return this.attachUserNames(
      this.sortRankingRows(resultados, this.getRankingSortMode(torneo)),
      {
        accessToken,
      },
    );
  }

  async obtenerRankingPublico(torneoId: string): Promise<ResultadoRecord[]> {
    const torneo = await this.getPublicReadableTournament(torneoId);

    if (this.isPvpTournament(torneo)) {
      if (this.toEstadoTorneo(torneo.estado) !== EstadoTorneo.FINALIZADO) {
        return [];
      }

      const bracket = await this.obtenerBracketPvpPublico(torneoId);
      const rankingPvp = this.buildPvpFinalRankingRows(torneo, bracket);
      return this.attachUserNames(
        rankingPvp,
        await this.getServiceNameLookupOptions(),
      );
    }

    const resultados = await this.roble.readWithServiceAccount<ResultadoRecord>(
      this.TABLE_RESULTADOS,
      { torneoId },
    );

    return this.attachUserNames(
      this.sortRankingRows(resultados, this.getRankingSortMode(torneo)),
      await this.getServiceNameLookupOptions(),
    );
  }

  async obtenerBracketPvp(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
  ): Promise<PvpBracketView> {
    const torneo = await this.getAuthenticatedReadableTournament(
      accessToken,
      torneoId,
      usuarioId,
      userRole,
    );

    if (!this.isPvpTournament(torneo)) {
      throw new BadRequestException(
        'Este torneo no usa bracket PvP.',
      );
    }

    const estado = this.toEstadoTorneo(torneo.estado);
    if (estado === EstadoTorneo.ACTIVO && !this.isTournamentStartPending(torneo)) {
      const generated = await this.ensurePvpBracketForTournament(
        accessToken,
        torneo,
      );
      if (generated) {
        return generated;
      }
    }

    const rows = torneo._id
      ? await this.listPvpBracketMatches(accessToken, torneo._id)
      : [];
    if (!rows.length) {
      const storedSnapshot = this.readStoredPvpBracketSnapshot(torneo);
      if (storedSnapshot) {
        return storedSnapshot;
      }
      return this.buildEmptyPvpBracketView(torneo);
    }

    const enriched = await this.attachPvpBracketNames(rows, { accessToken });
    return this.buildPvpBracketView(torneo, enriched);
  }

  async obtenerBracketPvpPublico(torneoId: string): Promise<PvpBracketView> {
    const torneo = await this.getPublicReadableTournament(torneoId);

    if (!this.isPvpTournament(torneo)) {
      throw new BadRequestException(
        'Este torneo no usa bracket PvP.',
      );
    }

    let rows: PvpBracketMatchRecord[] = [];
    if (torneo._id) {
      try {
        rows = await this.roble.readWithServiceAccount<PvpBracketMatchRecord>(
          this.TABLE_PVP_BRACKET,
          { torneoId: torneo._id },
        );
      } catch (error) {
        if (!this.isMissingPvpBracketTableError(error)) {
          throw error;
        }
      }
    }

    if (!rows.length) {
      const storedSnapshot = this.readStoredPvpBracketSnapshot(torneo);
      if (storedSnapshot) {
        return storedSnapshot;
      }
      return this.buildEmptyPvpBracketView(torneo);
    }

    const enriched = await this.attachPvpBracketNames(
      this.sortPvpBracketMatches(rows),
      await this.getServiceNameLookupOptions(),
    );
    return this.buildPvpBracketView(torneo, enriched);
  }

  async abrirCrucePvpActual(
    accessToken: string,
    torneoId: string,
    usuarioId: string,
    userRole: string,
  ): Promise<OpenTournamentPvpMatchResponse> {
    const torneo = await this.getAuthenticatedReadableTournament(
      accessToken,
      torneoId,
      usuarioId,
      userRole,
    );

    if (!this.isPvpTournament(torneo)) {
      throw new BadRequestException('Este torneo no usa cruces PvP.');
    }

    if (this.toEstadoTorneo(torneo.estado) !== EstadoTorneo.ACTIVO) {
      throw new BadRequestException(
        'El torneo PvP debe estar activo para abrir un cruce.',
      );
    }
    this.assertTournamentHasStarted(torneo);

    const bracket = await this.obtenerBracketPvp(
      accessToken,
      torneoId,
      usuarioId,
      userRole,
    );
    const currentMatch = this.findReadyPvpBracketMatchForUser(
      bracket,
      usuarioId,
    );

    if (!currentMatch) {
      throw new BadRequestException(
        'No tienes un cruce PvP listo para jugar en este momento.',
      );
    }

    const difficultyKey = this.getPvpDifficultyKeyForTournament(torneo);
    const maxErrores = this.getPvpMaxErroresForTournament(torneo);
    const currentUserName =
      this.normalizeUserId(currentMatch.playerA.userId) ===
      this.normalizeUserId(usuarioId)
        ? currentMatch.playerA.name
        : currentMatch.playerB.name;

    let resolvedBracket = bracket;
    let resolvedMatch = currentMatch;
    let resolvedPvpMatchId = String(currentMatch.pvpMatchId ?? '').trim();
    let shouldAutoJoin = false;

    const createNewMatch = async () => {
      const created = await this.createTournamentPvpMatch(
        accessToken,
        torneoId,
        difficultyKey,
        currentUserName || 'Jugador',
        maxErrores,
      );
      const createdMatchId = String(created?._id ?? '').trim();
      if (!createdMatchId) {
        throw new BadRequestException(
          'El servicio PvP no devolvio un identificador valido para el cruce.',
        );
      }

      resolvedPvpMatchId = createdMatchId;
      resolvedBracket = await this.persistPvpMatchAssignment(
        accessToken,
        torneo,
        resolvedBracket,
        resolvedMatch,
        createdMatchId,
      );
      resolvedMatch =
        this.findBracketMatchByRoundAndNumber(
          resolvedBracket,
          currentMatch.roundNumber,
          currentMatch.matchNumber,
        ) ?? resolvedMatch;
      shouldAutoJoin = false;
    };

    if (!resolvedPvpMatchId) {
      await createNewMatch();
    } else {
      try {
        await this.fetchPvpMatchForUser(accessToken, resolvedPvpMatchId);
      } catch (error) {
        const status = this.getHttpErrorStatus(error);

        if (status === 403) {
          shouldAutoJoin = true;
        } else if (status === 404) {
          await createNewMatch();
        } else {
          throw error;
        }
      }
    }

    return {
      tournamentId: torneoId,
      pvpMatchId: resolvedPvpMatchId,
      difficultyKey,
      maxErrores,
      shouldAutoJoin,
      matchPath: this.buildTournamentPvpMatchPath(
        torneoId,
        resolvedPvpMatchId,
        difficultyKey,
        shouldAutoJoin,
      ),
      bracketMatch: resolvedMatch,
    };
  }

  async sincronizarResultadoBracketPvpDesdeMatch(
    accessToken: string,
    payload: SyncTournamentPvpMatchPayload,
  ): Promise<{ updated: boolean; tournamentFinished: boolean }> {
    const torneoId = this.normalizeUserId(payload.torneoId);
    const externalMatchId = String(payload.externalMatchId ?? '').trim();
    const winnerUserId = this.normalizeUserId(payload.winnerUserId);
    const matchStatus = this.toUpperSafe(payload.status);

    if (
      !torneoId ||
      !externalMatchId ||
      !winnerUserId ||
      (matchStatus !== 'FINISHED' && matchStatus !== 'FORFEIT')
    ) {
      return { updated: false, tournamentFinished: false };
    }

    const torneoBase = await this.obtenerTorneoPorId(accessToken, torneoId);
    if (!torneoBase || !this.isPvpTournament(torneoBase)) {
      return { updated: false, tournamentFinished: false };
    }

    const torneo = await this.syncEstadoPorFecha(accessToken, torneoBase);
    const bracket = await this.getInternalPvpBracketView(accessToken, torneo);
    const currentMatch = this.findBracketMatchByPvpMatchId(
      bracket,
      externalMatchId,
    );

    if (!currentMatch) {
      return { updated: false, tournamentFinished: false };
    }

    const winnerName = this.getBracketWinnerName(currentMatch, winnerUserId);
    let updatedCurrentMatch: PvpBracketMatchView | null = null;
    let updatedNextMatch: PvpBracketMatchView | null = null;
    let tournamentFinished = false;

    const nextBracket: PvpBracketView = {
      ...bracket,
      rounds: (bracket.rounds ?? []).map((round) => ({
        ...round,
        matches: (round.matches ?? []).map((match) => {
          const isCurrentMatch =
            match.roundNumber === currentMatch.roundNumber &&
            match.matchNumber === currentMatch.matchNumber;

          if (isCurrentMatch) {
            updatedCurrentMatch = {
              ...match,
              status: this.PVP_BRACKET_STATUS_FINISHED,
              winner: {
                userId: winnerUserId,
                name: winnerName,
              },
            };
            return updatedCurrentMatch;
          }

          const isNextMatch =
            currentMatch.nextMatch &&
            match.roundNumber === currentMatch.nextMatch.roundNumber &&
            match.matchNumber === currentMatch.nextMatch.matchNumber;

          if (!isNextMatch || !currentMatch.nextMatch) {
            return match;
          }

          const shouldWritePlayerA = currentMatch.nextMatch.slot === 'A';
          const playerA = shouldWritePlayerA
            ? { userId: winnerUserId, name: winnerName }
            : match.playerA;
          const playerB = shouldWritePlayerA
            ? match.playerB
            : { userId: winnerUserId, name: winnerName };
          const nextStatus =
            this.normalizeUserId(playerA.userId) &&
            this.normalizeUserId(playerB.userId)
              ? this.PVP_BRACKET_STATUS_READY
              : this.PVP_BRACKET_STATUS_PENDING;

          updatedNextMatch = {
            ...match,
            playerA,
            playerB,
            status: nextStatus,
          };
          return updatedNextMatch;
        }),
      })),
    };

    if (!updatedCurrentMatch) {
      return { updated: false, tournamentFinished: false };
    }

    if (!currentMatch.nextMatch) {
      tournamentFinished = true;
    }

    await this.persistStoredPvpBracketSnapshot(accessToken, torneo, nextBracket);
    await this.persistBracketRowChanges(accessToken, currentMatch.matchId, {
      estado: this.PVP_BRACKET_STATUS_FINISHED,
      ganadorId: winnerUserId,
      ganadorNombre: winnerName,
    });

    const nextMatchToPersist =
      updatedNextMatch as PvpBracketMatchView | null;
    if (nextMatchToPersist) {
      await this.persistBracketRowChanges(
        accessToken,
        nextMatchToPersist.matchId,
        {
          estado: nextMatchToPersist.status,
          jugadorAId: nextMatchToPersist.playerA.userId,
          jugadorANombre: nextMatchToPersist.playerA.name,
          jugadorBId: nextMatchToPersist.playerB.userId,
          jugadorBNombre: nextMatchToPersist.playerB.name,
        },
      );
    }

    if (
      tournamentFinished &&
      torneo._id &&
      this.toEstadoTorneo(torneo.estado) !== EstadoTorneo.FINALIZADO
    ) {
      await this.roble.update<TorneoRecord>(
        accessToken,
        this.TABLE_TORNEOS,
        '_id',
        torneo._id,
        {
          estado: EstadoTorneo.FINALIZADO,
        },
      );
    }

    return {
      updated: true,
      tournamentFinished,
    };
  }

  async listarHistorialParticipacion(
    accessToken: string,
    usuarioId: string,
  ): Promise<HistorialParticipacionRecord[]> {
    const normalizedUserId = this.normalizeUserId(usuarioId);
    if (!normalizedUserId) {
      return [];
    }

    const participaciones = await this.roble.read<ParticipanteRecord>(
      accessToken,
      this.TABLE_PARTICIPANTES,
      { usuarioId: normalizedUserId },
    );

    if (!participaciones.length) {
      return [];
    }

    const fechaUnionPorTorneo = new Map<string, string>();
    for (const row of participaciones) {
      const torneoId = String(row.torneoId ?? '').trim();
      if (!torneoId || fechaUnionPorTorneo.has(torneoId)) {
        continue;
      }
      fechaUnionPorTorneo.set(torneoId, row.fechaUnion);
    }

    const torneos = (
      await Promise.all(
        Array.from(fechaUnionPorTorneo.keys()).map(async (torneoId) => {
          const torneo = await this.obtenerTorneoPorId(accessToken, torneoId);
          if (!torneo) {
            return null;
          }
          return this.syncEstadoPorFecha(accessToken, torneo);
        }),
      )
    ).filter((torneo): torneo is TorneoRecord => Boolean(torneo));

    const finalizados = torneos.filter((torneo) =>
      this.isParticipantHistoricalState(torneo.estado),
    );
    if (!finalizados.length) {
      return [];
    }

    const torneosConNombre = await this.attachCreatorNames(finalizados, {
      accessToken,
    });

    const misResultados = await this.roble.read<ResultadoRecord>(
      accessToken,
      this.TABLE_RESULTADOS,
      { usuarioId: normalizedUserId },
    );
    const misResultadosPorTorneo = new Map<string, ResultadoRecord>();
    for (const row of this.sortRankingRows(misResultados)) {
      const torneoId = String(row.torneoId ?? '').trim();
      if (!torneoId || misResultadosPorTorneo.has(torneoId)) {
        continue;
      }
      misResultadosPorTorneo.set(torneoId, row);
    }

    const rankingPorTorneo = new Map<string, ResultadoRecord[]>();
    await Promise.all(
      torneosConNombre.map(async (torneo) => {
        const torneoId = String(torneo._id ?? '').trim();
        if (!torneoId) {
          return;
        }
        if (this.isPvpTournament(torneo)) {
          const bracket = await this.getInternalPvpBracketView(accessToken, torneo);
          const rankingPvp = await this.attachUserNames(
            this.buildPvpFinalRankingRows(torneo, bracket),
            {
              accessToken,
            },
          );
          rankingPorTorneo.set(torneoId, rankingPvp);
          const miResultadoPvp = rankingPvp.find(
            (row) => this.normalizeUserId(row.usuarioId) === normalizedUserId,
          );
          if (miResultadoPvp) {
            misResultadosPorTorneo.set(torneoId, miResultadoPvp);
          }
          return;
        }
        const rows = await this.roble.read<ResultadoRecord>(
          accessToken,
          this.TABLE_RESULTADOS,
          { torneoId },
        );
        rankingPorTorneo.set(
          torneoId,
          this.sortRankingRows(rows, this.getRankingSortMode(torneo)),
        );
      }),
    );

    return torneosConNombre
      .map((torneo) => {
        const torneoId = String(torneo._id ?? '').trim();
        const miResultado = misResultadosPorTorneo.get(torneoId) ?? null;
        const ranking = rankingPorTorneo.get(torneoId) ?? [];
        const miPosicion = miResultado
          ? ranking.findIndex(
              (row) => this.normalizeUserId(row.usuarioId) === normalizedUserId,
            ) + 1
          : 0;

        return {
          ...this.sanitizeTournamentForViewer(torneo),
          fechaUnion: fechaUnionPorTorneo.get(torneoId) ?? null,
          miPosicion: miPosicion > 0 ? miPosicion : null,
          miPuntaje: miResultado?.puntaje ?? null,
          miTiempo: miResultado?.tiempo ?? null,
          miFechaRegistro: miResultado?.fechaRegistro ?? null,
          miResultadoPvp: miResultado?.resultadoPvp ?? null,
        };
      })
      .sort((left, right) => {
        const leftTime = new Date(
          left.miFechaRegistro || left.fechaFin || left.fechaUnion || 0,
        ).getTime();
        const rightTime = new Date(
          right.miFechaRegistro || right.fechaFin || right.fechaUnion || 0,
        ).getTime();
        return rightTime - leftTime;
      });
  }

  async obtenerResultadosPorUsuario(
    accessToken: string,
    usuarioId: string,
  ): Promise<ResultadoRecord[]> {
    const resultados = await this.roble.read<ResultadoRecord>(
      accessToken,
      this.TABLE_RESULTADOS,
      {
        usuarioId,
      },
    );
    return this.attachUserNames(this.sortRankingRows(resultados), {
      accessToken,
    });
  }
}


