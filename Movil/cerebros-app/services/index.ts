// services/index.ts
/* import { createAuthRepository } from '@/domain/auth/authRepository';
import { createSudokuRepository } from '@/domain/sudoku/sudokuRepository';
import { createAuthApi } from '@/services/api/authApi';
import { createProfileApi } from '@/services/api/profileApi';
import { request } from '@/services/apiServices'; // tu request actual
import { authStorage } from '@/services/storage/authStorage';
import { createAchievementApi } from './api/achievementApi';
import { createSudokuApi } from './api/sudokuApi';

export const authApi = createAuthApi(request);
export const authRepository = createAuthRepository(authApi, authStorage);
export const achievementApi = createAchievementApi(request);
export const profileApi = createProfileApi(request);
export const sudokuApi = createSudokuApi(request);

export const sudokuRepository = createSudokuRepository(
  sudokuApi,
  achievementApi,
  profileApi,
);


// Re-exportas lo que el resto de la app sigue necesitando
export { authStorage, request };

 */

export * from './apiServices';
export * from './config';
export * from './sudoku';
export * from './tournaments';

