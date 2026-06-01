// domain/profile/profileRepository.ts

import { type SessionUser } from "@/domain/auth/types";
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
} from "@/domain/profile/profileUtils";
import {
  type ProfileBadgesState,
  type ProfileData,
  type ProfileModeStats,
  DEFAULT_PROFILE_DATA,
  DEFAULT_PROFILE_MODE_STATS,
} from "@/domain/profile/types";
import { type SavedSudokuSnapshot } from "@/domain/sudoku/sudokuProgress";
import { resolveSession } from "@/domain/sudoku/sudokuProgressSync";
import { type AchievementApi } from "@/services/api/achievementApi";
import { type ProfileApi } from "@/services/api/profileApi";
import { type PvpApi } from "@/services/api/pvpApi";
import { type SudokuApi } from "@/services/api/sudokuApi";
import { type TournamentApi } from "@/services/api/tournamentApi";
import { type SudokuProgressStorage } from "@/services/storage/sudokuProgressStorage";

const GAME_ID_SUDOKU = "uVsB-k2rjora";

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

    // ─── Base profile ─────────────────────────────────────────────────────────

    const profileResponse = (profileResponseRaw ?? null) as Record<
      string,
      unknown
    > | null;
    const sudokuStats = (sudokuStatsRaw ?? null) as Record<
      string,
      unknown
    > | null;

    const level = Math.max(1, Math.floor(toNumber(profileResponse?.nivel, 1)));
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

    // ─── Sudoku stats ─────────────────────────────────────────────────────────

    const sudokuElo = Math.max(0, Math.floor(toNumber(sudokuStats?.elo, 0)));
    const sudokuGamesPlayed = Math.max(
      0,
      Math.floor(toNumber(sudokuStats?.partidasJugadas, 0)),
    );

    const bestSudokuTimes = Array.isArray(
      (bestSudokuTimesRaw as { mejoresTiempos?: unknown })?.mejoresTiempos,
    )
      ? (
          bestSudokuTimesRaw as {
            mejoresTiempos: { dificultad?: string; tiempo?: number | null }[];
          }
        ).mejoresTiempos
      : null;

    await syncBestTimesToLocal(bestSudokuTimes);

    // ─── Tournament stats ─────────────────────────────────────────────────────

    const tournamentResults = Array.isArray(tournamentResultsRaw)
      ? (tournamentResultsRaw as { torneoId?: string; puntaje?: number }[])
      : [];

    const { uniqueTournamentCount, participaciones, bestScore, averageScore } =
      buildTournamentStats(tournamentResults);

    // ─── PvP stats ────────────────────────────────────────────────────────────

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
        `Mejor puntaje: ${bestScore ?? "-"}`,
        `Puntaje promedio: ${averageScore ?? "-"}`,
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
      : new Set<
          import("@/components/profile/profileCustomization").ProfileBadgeKey
        >();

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

    const allUnlocked = new Set([...currentBadges.unlocked, ...remoteUnlocked]);

    const selected = [...currentBadges.selected];
    const unlockedArray = Array.from(allUnlocked);

    for (let index = 0; index < selected.length; index += 1) {
      if (!selected[index] && unlockedArray[index]) {
        selected[index] = unlockedArray[index];
      }
    }

    return { unlocked: allUnlocked, selected };
  }

  /**
   * Resolves the best available saved game snapshot by comparing
   * local and remote sources in parallel.
   * Works for both authenticated and guest users.
   * Uses compareSnapshots() to pick the one with more progress.
   */
  async function resolveSavedSession(
    accessToken: string | null,
  ): Promise<SavedSudokuSnapshot | null> {
    return resolveSession(progressStorage, sudokuApi, accessToken);
  }

  /**
   * Returns true if there is any valid unfinished saved game,
   * either locally or remotely.
   * Derived from resolveSavedSession — no duplicate fetching.
   */
  async function checkSavedGame(accessToken: string | null): Promise<boolean> {
    const snapshot = await resolveSavedSession(accessToken);
    return snapshot !== null;
  }

  async function refreshBestTimes(
    accessToken: string,
    userId: string,
  ): Promise<ProfileModeStats["sudoku"] | null> {
    try {
      const [sudokuStatsRaw, bestSudokuTimesRaw] = await Promise.all([
        sudokuApi.getMyGameStats(accessToken, GAME_ID_SUDOKU).catch(() => null),
        sudokuApi
          .getBestSudokuTimesByDifficulty(accessToken, userId)
          .catch(() => null),
      ]);

      const sudokuStats = (sudokuStatsRaw ?? null) as Record<
        string,
        unknown
      > | null;
      const sudokuElo = Math.max(0, Math.floor(toNumber(sudokuStats?.elo, 0)));
      const sudokuGamesPlayed = Math.max(
        0,
        Math.floor(toNumber(sudokuStats?.partidasJugadas, 0)),
      );

      const bestSudokuTimes = Array.isArray(
        (bestSudokuTimesRaw as { mejoresTiempos?: unknown })?.mejoresTiempos,
      )
        ? (
            bestSudokuTimesRaw as {
              mejoresTiempos: { dificultad?: string; tiempo?: number | null }[];
            }
          ).mejoresTiempos
        : null;

      return [
        `Partidas jugadas: ${sudokuGamesPlayed}`,
        `Elo: ${sudokuElo}`,
        `Liga: ${getLeagueByElo(sudokuElo)}`,
        ...buildBestSudokuTimeStats(bestSudokuTimes),
      ];
    } catch {
      return null;
    }
  }

  async function syncBestTimesToLocal(
    bestSudokuTimes: { dificultad?: string; tiempo?: number | null }[] | null,
  ): Promise<void> {
    if (!Array.isArray(bestSudokuTimes)) return;

    for (const item of bestSudokuTimes) {
      const label = String(item?.dificultad || "").trim();
      const seconds = item?.tiempo;
      if (
        !label ||
        seconds == null ||
        !Number.isFinite(seconds) ||
        seconds <= 0
      )
        continue;

      console.log("📥 syncBestTimesToLocal:", { label, seconds });
      await progressStorage.forceUpdateBestTime(label, seconds);
    }
  }

  return {
    loadProfile,
    loadBadgesOnly,
    resolveSavedSession,
    checkSavedGame,
    refreshBestTimes,
    syncBestTimesToLocal,
  };
}
