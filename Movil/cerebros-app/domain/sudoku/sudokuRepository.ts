// domain/sudoku/sudokuRepository.ts

import {
  achievementIdKeyMap,
  profileBadgeOptions,
  type ProfileBadgeKey,
} from "@/components/profile/profileCustomization";
import {
  calculateEloDelta,
  calculatePerformanceState,
  getVirtualOpponentRating,
  getXpByDifficulty,
  resolveCompletionResult,
  type CompletionResult,
} from "@/domain/sudoku/sudokuElo";
import {
  buildActiveProgressPayload,
  canPersistActiveProgress,
  type ActiveProgressState,
  type SavedSudokuSnapshot,
} from "@/domain/sudoku/sudokuProgress";
import { type SudokuDifficultyLevel } from "@/services";
import { type AchievementApi } from "@/services/api/achievementApi";
import { type ProfileApi } from "@/services/api/profileApi";
import { type SudokuApi } from "@/services/api/sudokuApi";
import { type SudokuProgressStorage } from "@/services/storage/sudokuProgressStorage";

const GAME_ID_SUDOKU = "uVsB-k2rjora";

export type AchievementPopupItem = {
  key: ProfileBadgeKey;
  icon: string;
  title: string;
  description: string;
};

export type CompletionRewardsResult = {
  xpGain: number;
  eloChange: number;
  result: CompletionResult;
  gameSession: unknown;
  persistenceOk: boolean;
};

export type RegisterActivityResult = {
  recorded: boolean;
  newlyUnlockedAchievements: AchievementPopupItem[];
  streak: number | null;
};

export type SudokuRepository = ReturnType<typeof createSudokuRepository>;

const achievementKeyIdMap = Object.fromEntries(
  Object.entries(achievementIdKeyMap).map(([id, key]) => [key, id]),
) as Record<ProfileBadgeKey, string>;

function toAchievementPopupItems(
  keys: ProfileBadgeKey[],
): AchievementPopupItem[] {
  return Array.from(new Set(keys))
    .map((key) => profileBadgeOptions.find((badge) => badge.key === key))
    .filter((badge): badge is (typeof profileBadgeOptions)[number] =>
      Boolean(badge),
    )
    .map((badge) => ({
      key: badge.key,
      icon: badge.icon,
      title: badge.label,
      description: badge.description,
    }));
}

async function unlockRemoteAchievements(
  api: AchievementApi,
  accessToken: string,
  keys: ProfileBadgeKey[],
) {
  const requests = Array.from(new Set(keys))
    .map((key) => achievementKeyIdMap[key])
    .filter(Boolean)
    .map((achievementId) =>
      api.unlockAchievement(accessToken, achievementId).catch((error) => {
        console.warn(
          `No se pudo desbloquear el logro remoto ${achievementId}:`,
          error,
        );
        return null;
      }),
    );

  await Promise.all(requests);
}

export function createSudokuRepository(
  sudokuApi: SudokuApi,
  achievementApi: AchievementApi,
  profileApi: ProfileApi,
  progressStorage: SudokuProgressStorage,
) {
  /**
   * Flushes the current game state to the remote backend.
   * Local persistence is handled by useSudokuSave in the hook layer.
   * Only runs if the snapshot is eligible (authenticated, board valid, not completed).
   */
  async function flushToRemote(
    snapshot: ActiveProgressState,
    options: { silent?: boolean; skipAuthRefresh?: boolean } = {},
  ): Promise<void> {
    if (!canPersistActiveProgress(snapshot)) return;
    if (!snapshot.isAuthenticated || !snapshot.accessToken) return;

    try {
      await sudokuApi.upsertActiveSudokuProgress(
        snapshot.accessToken,
        buildActiveProgressPayload(snapshot),
        { skipAuthRefresh: Boolean(options.skipAuthRefresh) },
      );
    } catch (error) {
      if (!options.silent) {
        console.warn("No se pudo guardar la partida activa de Sudoku:", error);
      }
    }
  }

  /**
   * Closes the active game session.
   * Always clears local storage.
   * If authenticated, also closes the remote session.
   */
  async function closeActiveProgress(
    snapshot: ActiveProgressState,
    estado: "descartada" | "completada" = "descartada",
    options: { silent?: boolean; skipAuthRefresh?: boolean } = {},
  ): Promise<void> {
    // Single player: local clear only.
    // Remote close API (closeActiveSudokuProgress) reserved for PvP — not called here.
    console.log("🔒 closeActiveProgress START — estado:", estado);
    await progressStorage.clearActiveProgress();
    console.log("🔒 closeActiveProgress — local cleared");
    console.log("🔒 closeActiveProgress DONE");
  }

  async function updateBestTime(
    difficultyLabel: string,
    seconds: number,
  ): Promise<boolean> {
    console.log("🏆 updateBestTime called with:", { difficultyLabel, seconds });
    return progressStorage.updateBestTime(difficultyLabel, seconds);
  }

  async function getBestTimes(): Promise<Record<string, number>> {
    console.log("🏆 getBestTimes called");
    return progressStorage.getBestTimes();
  }

  async function prefetchOfficialSeed(
    accessToken: string,
    difficulty: SudokuDifficultyLevel,
    cache: Map<string, SavedSudokuSnapshot>,
    inFlight: Map<string, Promise<void>>,
  ): Promise<void> {
    const key = String(difficulty.key).trim();
    if (!key || !accessToken) return;
    if (cache.has(key) || inFlight.has(key)) return;

    const promise = sudokuApi
      .getSudokuSeed(accessToken, difficulty.label)
      .then((remoteSeedConfig) => {
        if (remoteSeedConfig) {
          console.log(
            "✅ Prefetched official seed for difficulty:",
            remoteSeedConfig,
          );
          cache.set(key, remoteSeedConfig as unknown as SavedSudokuSnapshot);
        }
      })
      .catch(() => {
        // Official seed is optional, must not block local gameplay
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    await promise;
  }

  async function registerSudokuActivity(
    accessToken: string,
    nextScore: number,
    currentUnlockedBadges: Set<ProfileBadgeKey>,
    gameSession: unknown,
  ): Promise<RegisterActivityResult> {
    let achievementsBefore: Awaited<
      ReturnType<AchievementApi["getMyAchievements"]>
    > = [];

    try {
      const response = await achievementApi.getMyAchievements(accessToken);
      achievementsBefore = Array.isArray(response) ? response : [];
    } catch {
      achievementsBefore = [];
    }

    const beforeKeys = new Set<ProfileBadgeKey>(
      achievementApi.resolveUnlockedKeys(achievementsBefore),
    );

    const nextUnlocked = new Set<ProfileBadgeKey>(currentUnlockedBadges);
    if (nextScore > 500) nextUnlocked.add("score-over-500");

    try {
      const stats = await sudokuApi.getMyGameStats(accessToken, GAME_ID_SUDOKU);
      const partidasJugadas = Number(stats?.partidasJugadas || 0);

      if (partidasJugadas >= 1) nextUnlocked.add("first-game");
      if (partidasJugadas >= 5) nextUnlocked.add("five-games");
      if (partidasJugadas >= 10) nextUnlocked.add("ten-games");

      await unlockRemoteAchievements(
        achievementApi,
        accessToken,
        Array.from(nextUnlocked),
      );

      const achievementsAfterResponse =
        await achievementApi.getMyAchievements(accessToken);
      const achievementsAfter = Array.isArray(achievementsAfterResponse)
        ? achievementsAfterResponse
        : [];

      const afterKeys = new Set<ProfileBadgeKey>(
        achievementApi.resolveUnlockedKeys(achievementsAfter),
      );

      const newlyUnlockedKeys = [...afterKeys].filter(
        (key) => !beforeKeys.has(key),
      );
      const newlyUnlockedAchievements =
        toAchievementPopupItems(newlyUnlockedKeys);

      let streak: number | null = null;

      if (gameSession) {
        try {
          await profileApi.increaseStreak(accessToken);
          const refreshedProfile = await profileApi.getMyProfile(accessToken);
          const rawStreak = Number(refreshedProfile?.rachaActual);
          if (!Number.isNaN(rawStreak)) {
            streak = rawStreak;
          }
        } catch (error) {
          console.warn("Error sincronizando la racha:", error);
        }
      }

      return { recorded: true, newlyUnlockedAchievements, streak };
    } catch (error) {
      console.warn("Error registrando actividad de Sudoku:", error);
      return { recorded: false, newlyUnlockedAchievements: [], streak: null };
    }
  }

  async function handleSudokuCompletion(
    accessToken: string,
    params: {
      score: number;
      seconds: number;
      errorCount: number;
      hintsUsed: number;
      difficulty: SudokuDifficultyLevel;
      seed: number;
      seedId: string;
      currentUnlockedBadges: Set<ProfileBadgeKey>;
    },
  ): Promise<CompletionRewardsResult> {
    const {
      score,
      seconds,
      errorCount,
      hintsUsed,
      difficulty,
      seed,
      seedId,
      currentUnlockedBadges,
    } = params;

    // Always update local best time
    await progressStorage.updateBestTime(difficulty.label, seconds);

    let gameSession: unknown = null;
    let eloChange = 0;
    let result: CompletionResult = "victoria";
    let xpGain = 0;
    let persistenceOk = false;

    try {
      const stats = await sudokuApi
        .getMyGameStats(accessToken, GAME_ID_SUDOKU)
        .catch(() => null);

      const currentElo = Number(stats?.elo || 0);
      const opponentElo = getVirtualOpponentRating(difficulty);
      const performance = calculatePerformanceState(
        { seconds, errorCount, hintsUsed },
        difficulty,
      );

      result = resolveCompletionResult(performance, difficulty, currentElo);
      eloChange = calculateEloDelta(currentElo, opponentElo, result);

      if (
        difficulty.label === "Principiante" &&
        performance < 0.35 &&
        currentElo > 600
      ) {
        eloChange = Math.min(-5, eloChange);
        result = "derrota";
      }

      xpGain = getXpByDifficulty(score, difficulty);

      gameSession = await sudokuApi.createGameSession(accessToken, {
        juegoId: GAME_ID_SUDOKU,
        puntaje: score,
        resultado: result,
        cambioElo: eloChange,
        tiempo: seconds,
        seedId: seedId || undefined,
        seed,
      });

      console.log("✅ gameSession created:", gameSession);

      await profileApi.addExperience(accessToken, xpGain);
      persistenceOk = true;
    } catch (error) {
      console.warn("No se pudo persistir la sesion de Sudoku:", error);
    }

    await registerSudokuActivity(
      accessToken,
      score,
      currentUnlockedBadges,
      gameSession,
    );

    return { xpGain, eloChange, result, gameSession, persistenceOk };
  }

  async function fetchOfficialSeed(
    accessToken: string,
    difficulty: SudokuDifficultyLevel,
  ): Promise<{ seed: number; seedId: string } | null> {
    try {
      const remoteSeedConfig = await sudokuApi.getSudokuSeed(
        accessToken,
        difficulty.label,
      );
      if (!remoteSeedConfig) return null;

      const seed = Number((remoteSeedConfig as Record<string, unknown>).seed);
      const seedId = String(
        (remoteSeedConfig as Record<string, unknown>).seedId || "",
      ).trim();

      if (!Number.isFinite(seed) || seed <= 0) return null;

      console.log("✅ fetchOfficialSeed:", {
        seed,
        seedId,
        difficulty: difficulty.label,
      });
      return { seed, seedId };
    } catch {
      console.log("⚠️ fetchOfficialSeed failed — falling back to local seed");
      return null;
    }
  }

  return {
    // Renamed from saveActiveProgress — remote only flush
    flushToRemote,
    closeActiveProgress,
    updateBestTime,
    getBestTimes,
    prefetchOfficialSeed,
    registerSudokuActivity,
    handleSudokuCompletion,
    fetchOfficialSeed,
  };
}
