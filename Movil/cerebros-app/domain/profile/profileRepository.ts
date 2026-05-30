// domain/profile/profileRepository.ts

import { type SessionUser } from '@/domain/auth/types';
import {
  buildBestSudokuTimeStats,
  buildPvpStats,
  buildTournamentStats,
  getLeagueByElo,
  getPreferredProfileDisplayName,
  getProfileFrame,
  getUnlockedKeysByRules,
  toNumber,
  xpParaSiguienteNivel,
} from '@/domain/profile/profileUtils';
import {
  type ProfileBadgesState,
  type ProfileData,
  type ProfileModeStats,
  DEFAULT_PROFILE_DATA,
  DEFAULT_PROFILE_MODE_STATS
} from '@/domain/profile/types';
import { type AchievementApi } from '@/services/api/achievementApi';
import { type ProfileApi } from '@/services/api/profileApi';
import { type PvpApi } from '@/services/api/pvpApi';
import { type SudokuApi } from '@/services/api/sudokuApi';
import { type TournamentApi } from '@/services/api/tournamentApi';
import { SudokuProgressStorage } from '@/services/storage/sudokuProgressStorage';
import { normalizeProgressSnapshot } from '../sudoku/sudokuProgress';

const GAME_ID_SUDOKU = 'uVsB-k2rjora';

export type ProfileRepository = ReturnType<typeof createProfileRepository>;

export type LoadProfileResult = {
  profile: ProfileData;
  modeStats: ProfileModeStats;
  badges: ProfileBadgesState;
};

export function createProfileRepository(
  profileApi: ProfileApi,
  sudokuApi: SudokuApi,
  achievementApi: AchievementApi,
  tournamentApi: TournamentApi,
  pvpApi: PvpApi,
   progressStorage: SudokuProgressStorage,
) {
  async function loadProfile(
    accessToken: string,
    userId: string,
    sessionUser: SessionUser | null,
  ): Promise<LoadProfileResult> {
    const [
      profileResponseRaw,
      sudokuStatsRaw,
      tournamentResultsRaw,
      pvpRankingRaw,
      bestSudokuTimesRaw,
      achievementsRaw,
    ] = await Promise.all([
      profileApi.getMyProfile(accessToken).catch(() => null),
      sudokuApi.getMyGameStats(accessToken, GAME_ID_SUDOKU).catch(() => null),
      userId
        ? tournamentApi
            .getTournamentResultsByUser(userId, accessToken)
            .catch(() => [])
        : Promise.resolve([]),
      pvpApi.getMyPvpRanking(accessToken).catch(() => null),
      sudokuApi
        .getBestSudokuTimesByDifficulty(accessToken, userId)
        .catch(() => null),
      achievementApi.getMyAchievements(accessToken).catch(() => []),
    ]);

    // ─── Perfil base ─────────────────────────────────────────────────────────

    const profileResponse = (profileResponseRaw ?? null) as Record<
      string,
      unknown
    > | null;
    const sudokuStats = (sudokuStatsRaw ?? null) as Record<
      string,
      unknown
    > | null;

    const level = Math.max(
      1,
      Math.floor(toNumber(profileResponse?.nivel, 1)),
    );
    const experience = Math.max(
      0,
      Math.floor(toNumber(profileResponse?.experiencia, 0)),
    );
    const streak = Math.max(
      0,
      Math.floor(toNumber(profileResponse?.rachaActual, 0)),
    );

    const profile: ProfileData = {
      displayName:
        getPreferredProfileDisplayName(
          profileResponse,
          sessionUser as Record<string, unknown> | null,
        ) || DEFAULT_PROFILE_DATA.displayName,
      level,
      experience,
      xpGoal: xpParaSiguienteNivel(level),
      streak,
      frame: getProfileFrame(profileResponse, sudokuStats),
    };

        // ─── Stats de Sudoku ─────────────────────────────────────────────────────

    const sudokuElo = Math.max(
      0,
      Math.floor(toNumber(sudokuStats?.elo, 0)),
    );
    const sudokuGamesPlayed = Math.max(
      0,
      Math.floor(toNumber(sudokuStats?.partidasJugadas, 0)),
    );

    const bestSudokuTimes = Array.isArray(
      (bestSudokuTimesRaw as { mejoresTiempos?: unknown })?.mejoresTiempos,
    )
      ? (bestSudokuTimesRaw as { mejoresTiempos: { dificultad?: string; tiempo?: number | null }[] }).mejoresTiempos
      : null;

    // ─── Stats de torneos ─────────────────────────────────────────────────────

    const tournamentResults = Array.isArray(tournamentResultsRaw)
      ? (tournamentResultsRaw as { torneoId?: string; puntaje?: number }[])
      : [];

    const { uniqueTournamentCount, participaciones, bestScore, averageScore } =
      buildTournamentStats(tournamentResults);

    // ─── Stats de PvP ─────────────────────────────────────────────────────────

    const pvpStats = buildPvpStats(
      (pvpRankingRaw ?? null) as {
        elo?: number;
        victorias?: number;
        derrotas?: number;
      } | null,
    );

    // ─── ModeStats ────────────────────────────────────────────────────────────

    const modeStats: ProfileModeStats = {
      sudoku: [
        `Partidas jugadas: ${sudokuGamesPlayed}`,
        `Elo: ${sudokuElo}`,
        `Liga: ${getLeagueByElo(sudokuElo)}`,
        ...buildBestSudokuTimeStats(bestSudokuTimes),
      ],
      torneos: [
        `Torneos jugados: ${uniqueTournamentCount}`,
        `Participaciones: ${participaciones}`,
        `Mejor puntaje: ${bestScore ?? '-'}`,
        `Puntaje promedio: ${averageScore ?? '-'}`,
      ],
      pvp: pvpStats
        ? [
            `Partidas PvP: ${pvpStats.total}`,
            `Victorias: ${pvpStats.victories} | Derrotas: ${pvpStats.defeats}`,
            `ELO PvP: ${pvpStats.elo}`,
            `Win rate: ${pvpStats.winRate}`,
          ]
        : DEFAULT_PROFILE_MODE_STATS.pvp,
    };

    // ─── Badges ───────────────────────────────────────────────────────────────

    const remoteUnlocked = Array.isArray(achievementsRaw)
      ? new Set(achievementApi.resolveUnlockedKeys(achievementsRaw))
      : new Set<import('@/components/profile/profileCustomization').ProfileBadgeKey>();

    const localUnlocked = new Set(
      getUnlockedKeysByRules(sudokuGamesPlayed, sudokuElo),
    );

    const allUnlocked = new Set([...remoteUnlocked, ...localUnlocked]);

    const selected = Array(6)
      .fill(null)
      .map((_: null, index: number) => Array.from(allUnlocked)[index] ?? null);

    const badges: ProfileBadgesState = {
      unlocked: allUnlocked,
      selected,
    };

    return { profile, modeStats, badges };
  }

  async function loadBadgesOnly(
    accessToken: string,
    currentBadges: ProfileBadgesState,
  ): Promise<ProfileBadgesState> {
    const achievementsRaw = await achievementApi.getMyAchievements(accessToken);
    if (!Array.isArray(achievementsRaw)) return currentBadges;

    const remoteUnlocked = new Set(
      achievementApi.resolveUnlockedKeys(achievementsRaw),
    );

    const allUnlocked = new Set([
      ...currentBadges.unlocked,
      ...remoteUnlocked,
    ]);

    const selected = [...currentBadges.selected];
    const unlockedArray = Array.from(allUnlocked);

    for (let index = 0; index < selected.length; index += 1) {
      if (!selected[index] && unlockedArray[index]) {
        selected[index] = unlockedArray[index];
      }
    }

    return { unlocked: allUnlocked, selected };
  }

async function checkSavedGame(
    accessToken: string | null,
  ): Promise<boolean> {
    if (accessToken) {
      try {
        const progressRecord = await sudokuApi.getActiveSudokuProgress(accessToken);
        const snapshot = normalizeProgressSnapshot(progressRecord);
        if (snapshot && !snapshot.completed) return true;
      } catch {
        // fallback a local
      }
    }

    try {
      const localSnapshot = await progressStorage.getActiveProgress();
      return Boolean(localSnapshot && !localSnapshot.completed);
    } catch {
            return false;
    }
  }

return {
  loadProfile,
  loadBadgesOnly,
  checkSavedGame, // ← nuevo
};


}

