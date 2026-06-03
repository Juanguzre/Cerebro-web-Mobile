// services/api/achievementApi.ts

import {
    type RequestFn,
} from '@/services/apiServices';

import {
    achievementIdKeyMap,
    type ProfileBadgeKey,
} from '@/components/profile/profileCustomization';

export type AchievementApi = ReturnType<typeof createAchievementApi>;

export type RemoteAchievement = {
  logroId: string;
  [key: string]: unknown;
};

export function createAchievementApi(request: RequestFn) {
  return {
    getMyAchievements(accessToken: string) {
      return request<RemoteAchievement[]>('achievements/me', {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    getAchievements(accessToken: string) {
      return request<RemoteAchievement[]>('achievements', {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    unlockAchievement(accessToken: string, logroId: string) {
      return request('achievements/unlock', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        body: { logroId },
      });
    },

    resolveUnlockedKeys(achievements: RemoteAchievement[]): ProfileBadgeKey[] {
      return achievements
        .map((item) =>
          achievementIdKeyMap[String(item?.logroId || '').trim()],
        )
        .filter((value): value is ProfileBadgeKey => Boolean(value));
    },
  };
}
