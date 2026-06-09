// services/instances.ts  ← solo instancias
import { createAuthRepository } from "@/domain/auth/authRepository";
import { createProfileRepository } from "@/domain/profile/profileRepository";
import { createSudokuMigration } from "@/domain/sudoku/sudokuMigration";
import { createSudokuRepository } from "@/domain/sudoku/sudokuRepository";
import { createTournamentRepository } from "@/domain/tournament/tournamentRepository";
import { createAchievementApi } from "@/services/api/achievementApi";
import { createAuthApi } from "@/services/api/authApi";
import { createProfileApi } from "@/services/api/profileApi";
import { createPvpApi } from "@/services/api/pvpApi";
import { createSudokuApi } from "@/services/api/sudokuApi";
import { createTournamentApi } from "@/services/api/tournamentApi";
import { request } from "@/services/apiServices";
import { authStorage } from "@/services/storage/authStorage";
import { sudokuProgressStorage } from "@/services/storage/sudokuProgressStorage";

export const authApi = createAuthApi(request);
export const achievementApi = createAchievementApi(request);
export const profileApi = createProfileApi(request);
export const sudokuApi = createSudokuApi(request);
export const pvpApi = createPvpApi(request);
export const tournamentApi = createTournamentApi(request);
export const tournamentRepository = createTournamentRepository(tournamentApi);

export const authRepository = createAuthRepository(authApi, authStorage);
export const sudokuRepository = createSudokuRepository(
  sudokuApi,
  achievementApi,
  profileApi,
  sudokuProgressStorage,
);
export const profileRepository = createProfileRepository(
  profileApi,
  sudokuApi,
  achievementApi,
  tournamentApi,
  pvpApi,
  sudokuProgressStorage,
);

export const sudokuMigration = createSudokuMigration(
  sudokuApi,
  sudokuProgressStorage,
);

export { rememberMeStorage } from "@/services/storage/rememberMeStorage";

export { authStorage, request };
