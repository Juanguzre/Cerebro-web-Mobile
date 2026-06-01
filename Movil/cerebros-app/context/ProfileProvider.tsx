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
import { type SavedSudokuSnapshot } from '@/domain/sudoku/sudokuProgress';
import { profileRepository } from '@/services/instances';

type ProfileContextValue = {
  profile: ProfileData;
  modeStats: ProfileModeStats;
  badges: ProfileBadgesState;
  loading: boolean;
  // ─── Session ───────────────────────────────────────────────────────────────
  // hasSavedGame is kept for backward compat (HomePage, etc.)
  hasSavedGame: boolean;
  // resolvedSnapshot is the winner after comparing local + remote.
  // useLocalSudokuGame reads this instead of fetching again on mount.
  resolvedSnapshot: SavedSudokuSnapshot | null;
  snapshotLoading: boolean;
  setResolvedSnapshot: (snapshot: SavedSudokuSnapshot | null) => void;

  // ─── Customization ─────────────────────────────────────────────────────────
  selectedFrame: ProfileFrameKey | null;
  setSelectedFrame: (frame: ProfileFrameKey | null) => void;
  setSelectedBadges: (badges: (ProfileBadgeKey | null)[]) => void;
  // ─── Actions ───────────────────────────────────────────────────────────────
  refresh: () => Promise<void>;
  recheckSavedGame: () => Promise<void>;
  refreshModeStats: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: PropsWithChildren) {
  const { accessToken, isAuthenticated, user } = useAuth();

  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE_DATA);
  const [modeStats, setModeStats] = useState<ProfileModeStats>(DEFAULT_PROFILE_MODE_STATS);
  const [badges, setBadges] = useState<ProfileBadgesState>(DEFAULT_BADGES_STATE);
  const [loading, setLoading] = useState(false);
  const [hasSavedGame, setHasSavedGame] = useState(false);
  const [resolvedSnapshot, setResolvedSnapshot] = useState<SavedSudokuSnapshot | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [selectedFrame, setSelectedFrame] = useState<ProfileFrameKey | null>(null);

  const userId = String(user?.sub || user?.id || '').trim();

  const resetState = useCallback(() => {
    setProfile(DEFAULT_PROFILE_DATA);
    setModeStats(DEFAULT_PROFILE_MODE_STATS);
    setBadges(DEFAULT_BADGES_STATE);
    setHasSavedGame(false);
    setResolvedSnapshot(null);
    setSelectedFrame(null);
  }, []);

  const loadProfileData = useCallback(async () => {
    const token = isAuthenticated && accessToken ? accessToken : null;

    // ─── Session resolution — always runs, for guests too ──────────────────
    setSnapshotLoading(true);
    try {
      const snapshot = await profileRepository.resolveSavedSession(token);
      console.log('loadProfileData resolved snapshot seconds:', snapshot?.seconds ?? null);
      setResolvedSnapshot(snapshot);
      setHasSavedGame(snapshot !== null);
    } catch {
      setResolvedSnapshot(null);
      setHasSavedGame(false);
    } finally {
      setSnapshotLoading(false);
    }

    // ─── Profile data — only for authenticated users ────────────────────────
    if (!isAuthenticated || !accessToken) {
      resetState();
      return;
    }

    try {
      setLoading(true);
      const result = await profileRepository.loadProfile(
        accessToken,
        userId,
        user ?? null,
      );

      setProfile(result.profile);
      setModeStats(result.modeStats);
      setBadges(result.badges);
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAuthenticated, userId, user, resetState]);

  /**
   * Refetches the saved session snapshot by comparing local + remote again.
   * Call this after finishing a game, discarding, or starting a new one.
   */
  const recheckSavedGame = useCallback(async () => {
    console.log('🔄 recheckSavedGame START — timestamp:', Date.now());
    const token = isAuthenticated && accessToken ? accessToken : null;
    setSnapshotLoading(true);
    try {
      const snapshot = await profileRepository.resolveSavedSession(token);
      console.log('recheckSavedGame resolved', { seconds: snapshot?.seconds ?? null });
      setResolvedSnapshot(snapshot);
      setHasSavedGame(snapshot !== null);
    } catch {
      // Keep previous state on error
    } finally {
      setSnapshotLoading(false);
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

  const refreshModeStats = useCallback(async () => {
    if (!isAuthenticated || !accessToken) return;
    try {
      const updatedSudokuStats = await profileRepository.refreshBestTimes(
        accessToken,
        userId,
      );
      if (updatedSudokuStats) {
        setModeStats((current) => ({
          ...current,
          sudoku: updatedSudokuStats,
        }));
      }
    } catch {
      // Keep previous state on error
    }
  }, [accessToken, isAuthenticated, userId]);


  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      modeStats,
      badges,
      loading,
      hasSavedGame,
      resolvedSnapshot,
      snapshotLoading,
      selectedFrame,
      setResolvedSnapshot,
      setSelectedFrame,
      setSelectedBadges,
      refresh: loadProfileData,
      recheckSavedGame,
      refreshModeStats
    }),
    [
      profile,
      modeStats,
      badges,
      loading,
      hasSavedGame,
      resolvedSnapshot,
      snapshotLoading,
      selectedFrame,
      setResolvedSnapshot,
      setSelectedBadges,
      loadProfileData,
      recheckSavedGame,
      refreshModeStats,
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
