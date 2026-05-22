import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import type { GameStat } from './interfaces/game-stat.interface';
import { UpdateGameStatsDto } from './dto/update-game-stats.dto';

type JuegoLookup = {
  _id: string;
  nombre?: string;
};

type GameSessionLookup = {
  _id?: string;
  usuarioID?: string;
  usuarioId?: string;
  juegoId?: string;
  tiempo?: number | string | null;
  dificultad?: string | null;
  idseed?: string | number | null;
  seed?: string | number | null;
  jugadoEn?: string;
};

type SudokuSeedLookup = {
  _id?: string;
  id?: string;
  seed?: string | number;
  dificultad?: string | null;
};

type SeedDifficultySource = {
  dificultad?: string | null;
  idseed?: string | number | null;
  seedId?: string | number | null;
  seed?: string | number | null;
};

export type BestTimeByDifficulty = {
  dificultad: string;
  tiempo: number;
  sesionId?: string;
  juegoId?: string;
  jugadoEn?: string;
  fuente?: 'sudoku' | 'torneo' | 'pvp';
};

type SesionTorneoLookup = {
  _id?: string;
  torneoId?: string;
  usuarioId?: string;
  juegoId?: string;
  estado?: string;
  seed?: string | number | null;
  seedId?: string | number | null;
  intentoNumero?: number | string | null;
  fechaInicio?: string;
  fechaFin?: string | null;
  tiempoTranscurrido?: number | string | null;
  puntajeFinal?: number | string | null;
};

type PvpPlayerLookup = {
  _id?: string;
  id?: string | number;
  match_id?: string | number;
  user_id?: string;
  finished?: boolean;
  duration_ms?: number | string | null;
  finished_at?: string | null;
};

type PvpMatchLookup = {
  _id?: string;
  id?: string | number;
  seed?: string | number | null;
  difficulty_key?: string | null;
  winner_user_id?: string | null;
  status?: string | null;
  finished_at?: string | number | null;
};

const SUDOKU_DIFFICULTIES = [
  { key: 'muy-facil', label: 'Principiante' },
  { key: 'facil', label: 'Iniciado' },
  { key: 'medio', label: 'Intermedio' },
  { key: 'dificil', label: 'Avanzado' },
  { key: 'experto', label: 'Experto' },
  { key: 'maestro', label: 'Profesional' },
];

@Injectable()
export class GameStatsService {
  constructor(private readonly robleService: RobleService) {}

  private normalizeText(value: unknown): string {
    return String(value ?? '').trim();
  }

  private normalizeTime(value: unknown): number | null {
    if (value === undefined || value === null) return null;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.floor(parsed);
  }

  private normalizeSeedRef(value: unknown): string {
    return this.normalizeText(value);
  }

  private normalizeDifficulty(value: unknown): string {
    const normalized = this.normalizeText(value);
    if (!normalized) return '';

    const lower = normalized.toLowerCase();
    return (
      SUDOKU_DIFFICULTIES.find(
        (difficulty) =>
          difficulty.key === lower || difficulty.label.toLowerCase() === lower,
      )?.label ?? normalized
    );
  }

  private normalizeDurationMsToSeconds(value: unknown): number | null {
    if (value === undefined || value === null) return null;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.floor(parsed / 1000);
  }

  private registerBestTime(
    bestByDifficulty: Map<string, BestTimeByDifficulty>,
    candidate: BestTimeByDifficulty,
  ): void {
    const difficulty = this.normalizeDifficulty(candidate.dificultad);
    const time = this.normalizeTime(candidate.tiempo);
    if (!difficulty || time === null) return;

    const current = bestByDifficulty.get(difficulty);
    if (!current || time < current.tiempo) {
      bestByDifficulty.set(difficulty, {
        ...candidate,
        dificultad: difficulty,
        tiempo: time,
      });
    }
  }

  private async resolveSeedDifficulties(
    sessions: SeedDifficultySource[],
    accessToken: string,
  ): Promise<Map<string, string>> {
    const seedRefs = new Set<string>();
    for (const session of sessions) {
      const explicitDifficulty = this.normalizeText(session.dificultad);
      if (explicitDifficulty) continue;

      const idseed = this.normalizeSeedRef(session.idseed);
      const seedId = this.normalizeSeedRef(session.seedId);
      const seed = this.normalizeSeedRef(session.seed);
      if (idseed) seedRefs.add(idseed);
      if (seedId) seedRefs.add(seedId);
      if (seed) seedRefs.add(seed);
    }

    if (!seedRefs.size) {
      return new Map<string, string>();
    }

    const seeds = await this.robleService.read<SudokuSeedLookup>(
      accessToken,
      'seedsSudoku',
    );

    const byRef = new Map<string, string>();
    for (const seedRow of seeds || []) {
      const dificultad = this.normalizeText(seedRow.dificultad);
      if (!dificultad) continue;

      for (const ref of [seedRow._id, seedRow.id, seedRow.seed]) {
        const normalizedRef = this.normalizeSeedRef(ref);
        if (normalizedRef && seedRefs.has(normalizedRef)) {
          byRef.set(normalizedRef, dificultad);
        }
      }
    }

    return byRef;
  }

  private async resolvePvpMatchDifficulties(
    matchIds: string[],
    accessToken: string,
  ): Promise<Map<string, { dificultad: string; jugadoEn?: string }>> {
    const uniqueIds = [
      ...new Set(matchIds.map((id) => id.trim()).filter(Boolean)),
    ];
    if (!uniqueIds.length) {
      return new Map<string, { dificultad: string; jugadoEn?: string }>();
    }

    const rows = await Promise.all(
      uniqueIds.map(async (matchId) => {
        const idFilter = /^\d+$/.test(matchId) ? Number(matchId) : matchId;
        let matches = await this.robleService
          .read<PvpMatchLookup>(accessToken, 'pvp_matches', { id: idFilter })
          .catch(() => []);

        if (!matches?.length) {
          matches = await this.robleService
            .read<PvpMatchLookup>(accessToken, 'pvp_matches', { _id: matchId })
            .catch(() => []);
        }

        return [matchId, matches?.[0] ?? null] as const;
      }),
    );

    const byMatchId = new Map<string, { dificultad: string; jugadoEn?: string }>();
    for (const [matchId, match] of rows) {
      const difficulty = this.normalizeDifficulty(match?.difficulty_key);
      if (difficulty) {
        byMatchId.set(matchId, {
          dificultad: difficulty,
          jugadoEn:
            match?.finished_at === undefined || match?.finished_at === null
              ? undefined
              : String(match.finished_at),
        });
      }
    }

    return byMatchId;
  }

  private async resolvePvpSessionDifficulties(
    sessions: GameSessionLookup[],
    usuarioId: string,
    accessToken: string,
  ): Promise<Map<string, string>> {
    const seedRefs = new Set<string>();
    for (const session of sessions) {
      if (this.normalizeText(session.juegoId) !== 'pvp-sudoku') continue;
      if (this.normalizeText(session.dificultad)) continue;

      const idseed = this.normalizeSeedRef(session.idseed);
      const seed = this.normalizeSeedRef(session.seed);
      if (idseed) seedRefs.add(idseed);
      if (seed) seedRefs.add(seed);
    }

    if (!seedRefs.size) {
      return new Map<string, string>();
    }

    const matches = await this.robleService
      .read<PvpMatchLookup>(accessToken, 'pvp_matches')
      .catch(() => []);

    const bySeed = new Map<string, string>();
    for (const match of matches || []) {
      const seed = this.normalizeSeedRef(match.seed);
      if (!seed || !seedRefs.has(seed)) continue;

      const winnerUserId = this.normalizeText(match.winner_user_id);
      const status = this.normalizeText(match.status).toUpperCase();
      if (winnerUserId && winnerUserId !== usuarioId) continue;
      if (status && status !== 'FINISHED') continue;

      const difficulty = this.normalizeDifficulty(match.difficulty_key);
      if (difficulty) {
        bySeed.set(seed, difficulty);
      }
    }

    return bySeed;
  }

  async getBestTimesByDifficulty(
    usuarioId: string,
    accessToken: string,
  ): Promise<{
    usuarioId: string;
    mejoresTiempos: BestTimeByDifficulty[];
  }> {
    const normalizedUserId = this.normalizeText(usuarioId);
    if (!normalizedUserId) {
      throw new HttpException(
        'El parametro usuarioId es obligatorio',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      const [sessions, tournamentSessions, pvpPlayers] = await Promise.all([
        this.robleService
          .read<GameSessionLookup>(accessToken, 'SesionJuego', {
            usuarioID: normalizedUserId,
          })
          .catch(() => []),
        this.robleService
          .read<SesionTorneoLookup>(accessToken, 'SesionesTorneo', {
            usuarioId: normalizedUserId,
          })
          .catch(() => []),
        this.robleService
          .read<PvpPlayerLookup>(accessToken, 'pvp_match_players', {
            user_id: normalizedUserId,
          })
          .catch(() => []),
      ]);

      const rows = Array.isArray(sessions) ? sessions : [];
      const tournamentRows = Array.isArray(tournamentSessions)
        ? tournamentSessions
        : [];
      const pvpRows = Array.isArray(pvpPlayers) ? pvpPlayers : [];

      const [
        seedDifficulties,
        pvpDifficulties,
        pvpSessionDifficulties,
      ] =
        await Promise.all([
          this.resolveSeedDifficulties([...rows, ...tournamentRows], accessToken),
          this.resolvePvpMatchDifficulties(
            pvpRows
              .map((player) => this.normalizeText(player.match_id))
              .filter(Boolean),
            accessToken,
          ),
          this.resolvePvpSessionDifficulties(
            rows,
            normalizedUserId,
            accessToken,
          ),
        ]);

      const bestByDifficulty = new Map<string, BestTimeByDifficulty>();

      for (const session of rows) {
        const time = this.normalizeTime(session.tiempo);
        if (time === null) continue;

        const explicitDifficulty = this.normalizeText(session.dificultad);
        const idseed = this.normalizeSeedRef(session.idseed);
        const seed = this.normalizeSeedRef(session.seed);
        const isPvpSession = this.normalizeText(session.juegoId) === 'pvp-sudoku';
        const difficulty =
          explicitDifficulty ||
          (isPvpSession
            ? pvpSessionDifficulties.get(idseed) ||
              pvpSessionDifficulties.get(seed)
            : '') ||
          seedDifficulties.get(idseed) ||
          seedDifficulties.get(seed) ||
          '';

        this.registerBestTime(bestByDifficulty, {
          dificultad: difficulty,
          tiempo: time,
          sesionId: session._id,
          juegoId: session.juegoId,
          jugadoEn: session.jugadoEn,
          fuente: isPvpSession ? 'pvp' : 'sudoku',
        });
      }

      for (const tournamentSession of tournamentRows) {
        const estado = this.normalizeText(tournamentSession.estado).toUpperCase();
        if (estado !== 'FINALIZADA') continue;

        const seedId = this.normalizeSeedRef(tournamentSession.seedId);
        const seed = this.normalizeSeedRef(tournamentSession.seed);
        const difficulty =
          seedDifficulties.get(seedId) ||
          seedDifficulties.get(seed) ||
          '';

        this.registerBestTime(bestByDifficulty, {
          dificultad: difficulty,
          tiempo: this.normalizeTime(tournamentSession.tiempoTranscurrido) ?? -1,
          sesionId: tournamentSession._id,
          juegoId: tournamentSession.juegoId || 'torneo-sudoku',
          jugadoEn: tournamentSession.fechaFin || tournamentSession.fechaInicio,
          fuente: 'torneo',
        });
      }

      for (const player of pvpRows) {
        if (player.finished === false) continue;

        const matchId = this.normalizeText(player.match_id);
        const match = pvpDifficulties.get(matchId);

        this.registerBestTime(bestByDifficulty, {
          dificultad: match?.dificultad || '',
          tiempo: this.normalizeDurationMsToSeconds(player.duration_ms) ?? -1,
          sesionId: this.normalizeText(player._id || player.id) || undefined,
          juegoId: 'pvp-sudoku',
          jugadoEn: player.finished_at || match?.jugadoEn,
          fuente: 'pvp',
        });
      }

      return {
        usuarioId: normalizedUserId,
        mejoresTiempos: [...bestByDifficulty.values()].sort((a, b) =>
          a.dificultad.localeCompare(b.dificultad),
        ),
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        'Error al consultar mejores tiempos por dificultad',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getStats(
    usuarioId: string,
    juegoId: string,
    accessToken: string,
  ): Promise<GameStat | null> {
    try {
      const stats: GameStat[] = await this.robleService.read<GameStat>(
        accessToken,
        'EstadisticasJuegoUsuario',
        { usuarioId, juegoId },
      );

      if (!stats || stats.length === 0) {
        return null;
      }

      return {
        ...stats[0],
        elo: Number(stats[0].elo),
        partidasJugadas: Number(stats[0].partidasJugadas),
        victorias: Number(stats[0].victorias),
        derrotas: Number(stats[0].derrotas),
        empates: Number(stats[0].empates),
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        'Error al consultar estadisticas',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getTotalPlayedByGame(
    juegoRef: string,
    accessToken: string,
  ): Promise<number> {
    try {
      const normalizedRef = String(juegoRef || '').trim().toLowerCase();
      const juegos = await this.robleService.read<JuegoLookup>(
        accessToken,
        'Juego',
      );

      const matchingIds = new Set<string>();
      for (const juego of juegos || []) {
        const nombre = String(juego?.nombre || '').trim().toLowerCase();
        const id = String(juego?._id || '').trim();
        if (!id) continue;
        if (
          id === juegoRef ||
          nombre === normalizedRef ||
          nombre.includes(normalizedRef)
        ) {
          matchingIds.add(id);
        }
      }

      if (!matchingIds.size && juegoRef) {
        matchingIds.add(String(juegoRef).trim());
      }

      const stats = await this.robleService.read<
        Pick<GameStat, 'juegoId' | 'partidasJugadas'>
      >(accessToken, 'EstadisticasJuegoUsuario');

      return (stats || [])
        .filter((row) => matchingIds.has(String(row.juegoId || '').trim()))
        .reduce(
        (acc, row) => acc + Number(row.partidasJugadas || 0),
        0,
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        'Error al calcular total de partidas jugadas',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async createIfNotExists(
    usuarioId: string,
    juegoId: string,
    accessToken: string,
  ): Promise<GameStat> {
    const existing = await this.getStats(usuarioId, juegoId, accessToken);

    if (existing) {
      return existing;
    }

    const newRecord: GameStat = {
      usuarioId,
      juegoId,
      elo: 1000,
      partidasJugadas: 0,
      victorias: 0,
      derrotas: 0,
      empates: 0,
      ligaId: null,
    };

    const resp = await this.robleService.insert<GameStat>(
      accessToken,
      'EstadisticasJuegoUsuario',
      [newRecord],
    );

    if (resp.inserted && resp.inserted.length > 0) {
      return resp.inserted[0];
    }

    throw new HttpException(
      'No se pudo crear estadisticas',
      HttpStatus.BAD_REQUEST,
    );
  }

  async updateStats(
    usuarioId: string,
    juegoId: string,
    updates: Partial<GameStat>,
    accessToken: string,
  ): Promise<GameStat> {
    try {
      const stats = await this.createIfNotExists(
        usuarioId,
        juegoId,
        accessToken,
      );

      if (!stats._id) {
        throw new HttpException(
          'No se encontro el identificador de estadisticas',
          HttpStatus.BAD_REQUEST,
        );
      }

      return await this.robleService.update<GameStat>(
        accessToken,
        'EstadisticasJuegoUsuario',
        '_id',
        stats._id,
        updates,
      );
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        'Error al actualizar estadisticas',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async recordCompletedMatch(
    usuarioId: string,
    body: UpdateGameStatsDto,
    accessToken: string,
  ): Promise<GameStat> {
    const currentStats = await this.createIfNotExists(
      usuarioId,
      body.juegoId,
      accessToken,
    );

    const cambioElo = Number(body.cambioElo ?? 0);
    const resultado = body.resultado;

    const updates: Partial<GameStat> = {
      partidasJugadas: Number(currentStats.partidasJugadas || 0) + 1,
      elo: Number(currentStats.elo || 0) + cambioElo,
    };

    if (resultado === 'victoria') {
      updates.victorias = Number(currentStats.victorias || 0) + 1;
    } else if (resultado === 'derrota') {
      updates.derrotas = Number(currentStats.derrotas || 0) + 1;
    } else if (resultado === 'empate') {
      updates.empates = Number(currentStats.empates || 0) + 1;
    }

    return this.updateStats(usuarioId, body.juegoId, updates, accessToken);
  }
}
