// context/ProfileProvider.tsx

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import {
  type ProfileBadgeKey,
  type ProfileFrameKey,
} from '@/components/profile/profileCustomization';
import { useAuth } from '@/context/AuthProvider';
import {
  DEFAULT_BADGES_STATE,
  DEFAULT_PROFILE_DATA,
  DEFAULT_PROFILE_MODE_STATS,
  type ProfileBadgesState,
  type ProfileData,
  type ProfileModeStats,
} from '@/domain/profile/types';
import { profileRepository } from '@/services/instances';

type ProfileContextValue = {
  profile: ProfileData;
  modeStats: ProfileModeStats;
  badges: ProfileBadgesState;
  loading: boolean;
  hasSavedGame: boolean;
  selectedFrame: ProfileFrameKey | null;
  setSelectedFrame: (frame: ProfileFrameKey | null) => void;
  setSelectedBadges: (badges: (ProfileBadgeKey | null)[]) => void;
  refresh: () => Promise<void>;
  recheckSavedGame: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: PropsWithChildren) {
  const { accessToken, isAuthenticated, user } = useAuth();

  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE_DATA);
  const [modeStats, setModeStats] = useState<ProfileModeStats>(DEFAULT_PROFILE_MODE_STATS);
  const [badges, setBadges] = useState<ProfileBadgesState>(DEFAULT_BADGES_STATE);
  const [loading, setLoading] = useState(false);
  const [hasSavedGame, setHasSavedGame] = useState(false);
  const [selectedFrame, setSelectedFrame] = useState<ProfileFrameKey | null>(null);

  const userId = String(user?.sub || user?.id || '').trim();

  const resetState = useCallback(() => {
    setProfile(DEFAULT_PROFILE_DATA);
    setModeStats(DEFAULT_PROFILE_MODE_STATS);
    setBadges(DEFAULT_BADGES_STATE);
    setHasSavedGame(false);
    setSelectedFrame(null);
  }, []);

  const loadProfileData = useCallback(async () => {
  if (!isAuthenticated || !accessToken) {
    resetState();
    // Sin sesión igual verificar local
    const savedGame = await profileRepository.checkSavedGame(null);
    setHasSavedGame(savedGame);
    return;
  }

  try {
    setLoading(true);
    const [result, savedGame] = await Promise.all([
      profileRepository.loadProfile(accessToken, userId, user ?? null),
      profileRepository.checkSavedGame(accessToken),
    ]);

    setProfile(result.profile);
    setModeStats(result.modeStats);
    setBadges(result.badges);
    setHasSavedGame(savedGame);
  } finally {
    setLoading(false);
  }
}, [accessToken, isAuthenticated, userId, user, resetState]);

const recheckSavedGame = useCallback(async () => {
  const token = isAuthenticated && accessToken ? accessToken : null;
  try {
    const savedGame = await profileRepository.checkSavedGame(token);
    setHasSavedGame(savedGame);
  } catch {
    // mantener estado anterior
  }
}, [accessToken, isAuthenticated]);

  useEffect(() => {
    void loadProfileData();
  }, [loadProfileData]);

  const setSelectedBadges = useCallback(
    (selected: (ProfileBadgeKey | null)[]) => {
      setBadges((current) => ({ ...current, selected }));
    },
    [],
  );

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      modeStats,
      badges,
      loading,
      hasSavedGame,
      selectedFrame,
      setSelectedFrame,
      setSelectedBadges,
      refresh: loadProfileData,
      recheckSavedGame,
    }),
    [
      profile,
      modeStats,
      badges,
      loading,
      hasSavedGame,
      selectedFrame,
      setSelectedBadges,
      loadProfileData,
      recheckSavedGame,
    ],
  );

  return (
    <ProfileContext.Provider value={value}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const context = useContext(ProfileContext);

  if (!context) {
    throw new Error('useProfile must be used within ProfileProvider');
  }

  return context;
}

export function useProfileIfAuthenticated() {
  const context = useContext(ProfileContext);
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) return null;

  if (!context) {
    throw new Error('useProfile must be used within ProfileProvider');
  }

  return context;
}

