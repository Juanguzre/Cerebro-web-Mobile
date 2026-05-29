// services/instances.ts  ← solo instancias
import { createAuthRepository } from '@/domain/auth/authRepository';
import { createSudokuRepository } from '@/domain/sudoku/sudokuRepository';
import { createAchievementApi } from '@/services/api/achievementApi';
import { createAuthApi } from '@/services/api/authApi';
import { createProfileApi } from '@/services/api/profileApi';
import { createSudokuApi } from '@/services/api/sudokuApi';
import { request } from '@/services/apiServices';
import { authStorage } from '@/services/storage/authStorage';

export const authApi = createAuthApi(request);
export const achievementApi = createAchievementApi(request);
export const profileApi = createProfileApi(request);
export const sudokuApi = createSudokuApi(request);

export const authRepository = createAuthRepository(authApi, authStorage);
export const sudokuRepository = createSudokuRepository(
  sudokuApi,
  achievementApi,
  profileApi,
);

export { authStorage, request };

