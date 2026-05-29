// domain/sudoku/sudokuRepository.ts

import {
    achievementIdKeyMap,
    profileBadgeOptions,
    type ProfileBadgeKey,
} from '@/components/profile/profileCustomization';
import {
    calculateEloDelta,
    calculatePerformanceState,
    getVirtualOpponentRating,
    getXpByDifficulty,
    resolveCompletionResult,
    type CompletionResult,
} from '@/domain/sudoku/sudokuElo';
import {
    buildActiveProgressPayload,
    canPersistActiveProgress,
    normalizeProgressSnapshot,
    type ActiveProgressState,
    type SavedSudokuSnapshot,
} from '@/domain/sudoku/sudokuProgress';
import {
    type SudokuDifficultyLevel,
} from '@/services';
import {
    type AchievementApi,
} from '@/services/api/achievementApi';
import {
    type ProfileApi,
} from '@/services/api/profileApi';
import {
    type SudokuApi,
} from '@/services/api/sudokuApi';
import {
    type SudokuProgressStorage,
} from '@/services/storage/sudokuProgressStorage';

const GAME_ID_SUDOKU = 'uVsB-k2rjora';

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
    .filter(
      (badge): badge is (typeof profileBadgeOptions)[number] =>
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
  async function saveActiveProgress(
    snapshot: ActiveProgressState,
    options: { silent?: boolean; skipAuthRefresh?: boolean } = {},
  ) {
    if (!canPersistActiveProgress(snapshot)) return;

    // Sin sesión → guardar local
    if (!snapshot.isAuthenticated || !snapshot.accessToken) {
      await progressStorage.setActiveProgress(
        buildActiveProgressPayload(snapshot) as unknown as SavedSudokuSnapshot,
      );
      return;
    }

    // Con sesión → intentar backend, fallback a local si falla
    try {
      await sudokuApi.upsertActiveSudokuProgress(
        snapshot.accessToken,
        buildActiveProgressPayload(snapshot),
        { skipAuthRefresh: Boolean(options.skipAuthRefresh) },
      );
      // Si el backend ok, limpiar local por si había fallback previo
      await progressStorage.clearActiveProgress();
    } catch (error) {
      if (!options.silent) {
        console.warn('No se pudo guardar la partida activa de Sudoku:', error);
      }
      // Fallback → guardar local
      await progressStorage.setActiveProgress(
        buildActiveProgressPayload(snapshot) as unknown as SavedSudokuSnapshot,
      );
    }
  }

  async function closeActiveProgress(
    snapshot: ActiveProgressState,
    estado: 'descartada' | 'completada' = 'descartada',
    options: { silent?: boolean; skipAuthRefresh?: boolean } = {},
  ) {
    // Siempre limpiar local
    await progressStorage.clearActiveProgress();

    if (!snapshot.isAuthenticated || !snapshot.accessToken) return;

    try {
      await sudokuApi.closeActiveSudokuProgress(
        snapshot.accessToken,
        estado,
        { skipAuthRefresh: Boolean(options.skipAuthRefresh) },
      );
    } catch (error) {
      if (!options.silent) {
        console.warn(
          `No se pudo cerrar la partida activa (${estado}):`,
          error,
        );
      }
    }
  }

  async function getActiveProgress(
    accessToken: string | null,
  ): Promise<SavedSudokuSnapshot | null> {
    // Con sesión → intentar backend primero
    if (accessToken) {
      try {
        const progressRecord = await sudokuApi.getActiveSudokuProgress(accessToken);
        const snapshot = normalizeProgressSnapshot(progressRecord);
        if (snapshot && !snapshot.completed) return snapshot;
      } catch {
        // Si falla el backend, intentar local
      }
    }

    // Sin sesión o backend falló → leer local
    const localSnapshot = await progressStorage.getActiveProgress();
    if (localSnapshot && !localSnapshot.completed) return localSnapshot;

    return null;
  }

  async function updateBestTime(
    difficultyLabel: string,
    seconds: number,
  ): Promise<boolean> {
    return progressStorage.updateBestTime(difficultyLabel, seconds);
  }

  async function getBestTimes(): Promise<Record<string, number>> {
    return progressStorage.getBestTimes();
  }

  async function prefetchOfficialSeed(
    accessToken: string,
    difficulty: SudokuDifficultyLevel,
    cache: Map<string, SavedSudokuSnapshot>,
    inFlight: Map<string, Promise<void>>,
  ) {
    const key = String(difficulty.key).trim();
    if (!key || !accessToken) return;
    if (cache.has(key) || inFlight.has(key)) return;

    const promise = sudokuApi
      .getSudokuSeed(accessToken, difficulty.label)
      .then((remoteSeedConfig) => {
        if (remoteSeedConfig) {
          cache.set(key, remoteSeedConfig as unknown as SavedSudokuSnapshot);
        }
      })
      .catch(() => {
        // La seed oficial es opcional, no debe bloquear el juego local.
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
      ReturnType<AchievementApi['getMyAchievements']>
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
    if (nextScore > 500) nextUnlocked.add('score-over-500');

    try {
      const stats = await sudokuApi.getMyGameStats(
        accessToken,
        GAME_ID_SUDOKU,
      );
      const partidasJugadas = Number(stats?.partidasJugadas || 0);

      if (partidasJugadas >= 1) nextUnlocked.add('first-game');
      if (partidasJugadas >= 5) nextUnlocked.add('five-games');
      if (partidasJugadas >= 10) nextUnlocked.add('ten-games');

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
      const newlyUnlockedAchievements = toAchievementPopupItems(newlyUnlockedKeys);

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
          console.warn('Error sincronizando la racha:', error);
        }
      }

      return { recorded: true, newlyUnlockedAchievements, streak };
    } catch (error) {
      console.warn('Error registrando actividad de Sudoku:', error);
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

    // Siempre actualizar mejor tiempo local
    await progressStorage.updateBestTime(difficulty.label, seconds);

    let gameSession: unknown = null;
    let eloChange = 0;
    let result: CompletionResult = 'victoria';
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
        difficulty.label === 'Principiante' &&
        performance < 0.35 &&
        currentElo > 600
      ) {
        eloChange = Math.min(-5, eloChange);
        result = 'derrota';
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

      await profileApi.addExperience(accessToken, xpGain);
      persistenceOk = true;
    } catch (error) {
      console.warn('No se pudo persistir la sesion de Sudoku:', error);
    }

    await registerSudokuActivity(
      accessToken,
      score,
      currentUnlockedBadges,
      gameSession,
    );

    return { xpGain, eloChange, result, gameSession, persistenceOk };
  }

  return {
    saveActiveProgress,
    closeActiveProgress,
    getActiveProgress,
    updateBestTime,
    getBestTimes,
    prefetchOfficialSeed,
    registerSudokuActivity,
    handleSudokuCompletion,
  };
}


