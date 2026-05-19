import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { RobleService } from 'src/roble/roble.service';
import { AchievementsService } from '../achievements/achievements.service';
import { GameStatsService } from '../game-stats/game-stats.service';
import type { GameStat } from '../game-stats/interfaces/game-stat.interface';
import type { GameSession } from '../game-sessions/interfaces/game-session.interface';
import type { Perfil } from './interfaces/perfil.interface';
import { ProfilesService } from './profiles.service';
import { ImportGuestProgressDto } from './dto/import-guest-progress.dto';

const SUDOKU_GAME_ID = 'uVsB-k2rjora';

type ImportableBestTime = {
  dificultad: string;
  tiempo: number;
  jugadoEn: string;
  puntaje: number;
  resultado: string;
  cambioElo: number;
  seedId?: string;
  seed?: string | number | null;
};

@Injectable()
export class GuestProgressImportService {
  private readonly logger = new Logger(GuestProgressImportService.name);

  constructor(
    private readonly robleService: RobleService,
    private readonly profilesService: ProfilesService,
    private readonly gameStatsService: GameStatsService,
    private readonly achievementsService: AchievementsService,
  ) {}

  private normalizeText(value: unknown): string {
    return String(value ?? '').trim();
  }

  private normalizeInteger(value: unknown, fallback = 0): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.floor(parsed);
  }

  private normalizeNonNegativeInteger(value: unknown, fallback = 0): number {
    return Math.max(0, this.normalizeInteger(value, fallback));
  }

  private normalizeIsoDate(value: unknown): string {
    const raw = this.normalizeText(value);
    if (!raw) return new Date().toISOString();

    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      return new Date().toISOString();
    }

    return parsed.toISOString();
  }

  private normalizeAchievementIds(value: unknown): string[] {
    return [
      ...new Set(
        (Array.isArray(value) ? value : [])
          .map((item) => this.normalizeText(item))
          .filter(Boolean),
      ),
    ];
  }

  private normalizeBestTimes(value: unknown): ImportableBestTime[] {
    const byDifficulty = new Map<string, ImportableBestTime>();

    for (const item of Array.isArray(value) ? value : []) {
      const dificultad = this.normalizeText(item?.dificultad);
      const rawTiempo = Number(item?.tiempo);
      if (!dificultad || !Number.isFinite(rawTiempo) || rawTiempo < 0) {
        continue;
      }
      const tiempo = Math.floor(rawTiempo);

      const normalized: ImportableBestTime = {
        dificultad,
        tiempo,
        jugadoEn: this.normalizeIsoDate(item?.jugadoEn),
        puntaje: this.normalizeNonNegativeInteger(item?.puntaje),
        resultado: this.normalizeText(item?.resultado) || 'victoria',
        cambioElo: this.normalizeInteger(item?.cambioElo, 0),
        seedId: this.normalizeText(item?.seedId) || undefined,
        seed:
          item?.seed === undefined || item?.seed === null
            ? null
            : typeof item.seed === 'number'
              ? item.seed
              : this.normalizeText(item.seed),
      };

      const current = byDifficulty.get(dificultad);
      if (!current || normalized.tiempo < current.tiempo) {
        byDifficulty.set(dificultad, normalized);
      }
    }

    return [...byDifficulty.values()].sort((left, right) =>
      left.dificultad.localeCompare(right.dificultad),
    );
  }

  private async assertAccountIsEligibleForImport(
    usuarioId: string,
    accessToken: string,
  ): Promise<{ profile: Perfil; stats: GameStat | null }> {
    const [profile, stats, sessions, achievements] = await Promise.all([
      this.profilesService.getProfile(usuarioId, accessToken),
      this.gameStatsService.getStats(usuarioId, SUDOKU_GAME_ID, accessToken),
      this.robleService.read<GameSession>(accessToken, 'SesionJuego', {
        usuarioID: usuarioId,
        juegoId: SUDOKU_GAME_ID,
      }),
      this.achievementsService.getUserAchievements(usuarioId, accessToken),
    ]);

    if (!profile) {
      throw new InternalServerErrorException(
        'No se encontró el perfil base para importar progreso de invitado',
      );
    }

    const hasProfileProgress =
      this.normalizeInteger(profile.nivel, 1) > 1 ||
      this.normalizeNonNegativeInteger(profile.experiencia) > 0 ||
      this.normalizeNonNegativeInteger(profile.rachaActual) > 0 ||
      this.normalizeNonNegativeInteger(profile.rachaMaxima) > 0;

    const hasStatsProgress =
      this.normalizeNonNegativeInteger(stats?.partidasJugadas) > 0 ||
      this.normalizeNonNegativeInteger(stats?.victorias) > 0 ||
      this.normalizeNonNegativeInteger(stats?.derrotas) > 0 ||
      this.normalizeNonNegativeInteger(stats?.empates) > 0;

    const hasImportedHistory =
      (Array.isArray(sessions) ? sessions.length : 0) > 0 ||
      (Array.isArray(achievements) ? achievements.length : 0) > 0;

    if (hasProfileProgress || hasStatsProgress || hasImportedHistory) {
      throw new ConflictException(
        'La importación de progreso de invitado solo está disponible para cuentas nuevas sin actividad previa.',
      );
    }

    return { profile, stats };
  }

  async importGuestSudokuProgress(
    usuarioId: string,
    accessToken: string,
    dto: ImportGuestProgressDto,
  ): Promise<{
    imported: boolean;
    statsUpdated: boolean;
    sessionsImported: number;
    achievementsImported: number;
  }> {
    const { stats: existingStats } = await this.assertAccountIsEligibleForImport(
      usuarioId,
      accessToken,
    );

    const normalizedProfile = {
      nivel: Math.max(1, this.normalizeNonNegativeInteger(dto?.profile?.nivel, 1)),
      experiencia: this.normalizeNonNegativeInteger(dto?.profile?.experiencia),
      rachaActual: this.normalizeNonNegativeInteger(dto?.profile?.rachaActual),
      rachaMaxima: Math.max(
        this.normalizeNonNegativeInteger(dto?.profile?.rachaActual),
        this.normalizeNonNegativeInteger(dto?.profile?.rachaMaxima),
      ),
    };
    const normalizedStats = {
      juegoId: this.normalizeText(dto?.sudokuStats?.juegoId) || SUDOKU_GAME_ID,
      elo: this.normalizeInteger(dto?.sudokuStats?.elo, 0),
      partidasJugadas: this.normalizeNonNegativeInteger(
        dto?.sudokuStats?.partidasJugadas,
      ),
      victorias: this.normalizeNonNegativeInteger(dto?.sudokuStats?.victorias),
      derrotas: this.normalizeNonNegativeInteger(dto?.sudokuStats?.derrotas),
      empates: this.normalizeNonNegativeInteger(dto?.sudokuStats?.empates),
    };
    const normalizedBestTimes = this.normalizeBestTimes(dto?.bestTimes);
    const achievementIds = this.normalizeAchievementIds(dto?.achievementIds);

    this.logger.log(
      `Importando progreso de invitado. usuarioId=${usuarioId} partidas=${normalizedStats.partidasJugadas} bestTimes=${normalizedBestTimes.length} achievements=${achievementIds.length}`,
    );

    await this.robleService.update<Perfil>(
      accessToken,
      'Perfil',
      'usuarioId',
      usuarioId,
      normalizedProfile,
    );

    const statsRecord =
      existingStats ||
      (await this.gameStatsService.createIfNotExists(
        usuarioId,
        normalizedStats.juegoId,
        accessToken,
      ));

    if (statsRecord?._id) {
      await this.robleService.update<GameStat>(
        accessToken,
        'EstadisticasJuegoUsuario',
        '_id',
        statsRecord._id,
        {
          elo: normalizedStats.elo,
          partidasJugadas: normalizedStats.partidasJugadas,
          victorias: normalizedStats.victorias,
          derrotas: normalizedStats.derrotas,
          empates: normalizedStats.empates,
        },
      );
    }

    if (normalizedBestTimes.length > 0) {
      const sessionsToInsert = normalizedBestTimes.map((item) => ({
        usuarioID: usuarioId,
        juegoId: normalizedStats.juegoId,
        puntaje: item.puntaje,
        resultado: item.resultado,
        cambioElo: item.cambioElo,
        tiempo: item.tiempo,
        idseed: item.seedId || item.seed || undefined,
        seed: item.seed ?? undefined,
        jugadoEn: item.jugadoEn,
        dificultad: item.dificultad,
      }));

      await this.robleService.insert(accessToken, 'SesionJuego', sessionsToInsert);
    }

    for (const logroId of achievementIds) {
      await this.achievementsService.unlockAchievement(
        usuarioId,
        logroId,
        accessToken,
      );
    }

    return {
      imported: true,
      statsUpdated: true,
      sessionsImported: normalizedBestTimes.length,
      achievementsImported: achievementIds.length,
    };
  }
}
