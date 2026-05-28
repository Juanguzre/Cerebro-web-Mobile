// services/storage/authStorage.ts

import AsyncStorage from '@react-native-async-storage/async-storage';

import { type AuthSession } from '@/domain/auth/types';
import { resolveConfig } from '@/services/config';

export type AuthStorage = typeof authStorage;

export const authStorage = {
  async getSession(): Promise<AuthSession | null> {
    const config = resolveConfig();
    const raw = await AsyncStorage.getItem(config.AUTH_STORAGE_KEY);
    if (!raw) return null;

    try {
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  },

  async setSession(session: AuthSession): Promise<void> {
    const config = resolveConfig();
    await AsyncStorage.setItem(config.AUTH_STORAGE_KEY, JSON.stringify(session));
  },

  async clearSession(): Promise<void> {
    const config = resolveConfig();
    await AsyncStorage.removeItem(config.AUTH_STORAGE_KEY);
  },
};
