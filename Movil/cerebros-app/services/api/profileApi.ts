// services/api/profileApi.ts

import { type RequestFn } from '@/services/apiServices';

export type ProfileApi = ReturnType<typeof createProfileApi>;

export type RemoteProfile = {
  nivel?: number;
  experiencia?: number;
  rachaActual?: number;
  [key: string]: unknown;
};

export function createProfileApi(request: RequestFn) {
  return {
    getMyProfile(accessToken: string) {
      // POST sin body por restricción del backend
      return request<RemoteProfile>('profiles/me', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    addExperience(accessToken: string, experiencia: number) {
      return request('profiles/add-experience', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        body: { experiencia },
      });
    },

    updateProfileFrame(accessToken: string, marco: string) {
      return request('profiles/marco', {
        method: 'PATCH',
        baseUrl: 'auth',
        token: accessToken,
        body: { marco },
      });
    },

    deactivateProfile(accessToken: string) {
      return request('profiles/deactivate', {
        method: 'PATCH',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    increaseStreak(accessToken: string) {
      return request('streaks/increase', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    resetStreak(accessToken: string) {
      return request('streaks/reset', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
      });
    },
  };
}
