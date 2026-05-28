// services/index.ts
import { createAuthRepository } from '@/domain/auth/authRepository';
import { createAuthApi } from '@/services/api/authApi';
import { request } from '@/services/apiServices'; // tu request actual
import { authStorage } from '@/services/storage/authStorage';

export const authApi = createAuthApi(request);
export const authRepository = createAuthRepository(authApi, authStorage);

// Re-exportas lo que el resto de la app sigue necesitando
export { authStorage, request };



    export * from './apiServices';
    export * from './config';
    export * from './sudoku';
    export * from './tournaments';

