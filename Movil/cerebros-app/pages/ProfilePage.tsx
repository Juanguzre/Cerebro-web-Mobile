import { useHeaderHeight } from '@react-navigation/elements';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProfileBadgeModal } from '@/components/profile/ProfileBadgeModal';
import { ProfileBadges } from '@/components/profile/ProfileBadges';
import { ProfileCustomizationModal } from '@/components/profile/ProfileCustomizationModal';
import { ProfileModeStats } from '@/components/profile/ProfileModeStats';
import { ProfileStats } from '@/components/profile/ProfileStats';
import { ProfileStreakModal } from '@/components/profile/ProfileStreakModal';
import {
  type ProfileAvatar,
  type ProfileBadgeKey,
} from '@/components/profile/profileCustomization';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthProvider';
import { useProfile } from '@/context/ProfileProvider';
import { appRoutes } from '@/routes';
import AuthRequiredPage from './AuthRequiredPage';

// ─── Entry point ─────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { isAuthenticated, isLoading } = useAuth();
  const theme = useAppTheme();

  if (isLoading) {
    return (
      <View
        style={[
          styles.loadingScreen,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <AuthRequiredPage />;
  }

  return <ProfilePageContent />;
}

// ─── Contenido autenticado ────────────────────────────────────────────────────

function ProfilePageContent() {
  const router = useRouter();
  const theme = useAppTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 390;

  const {
    profile,
    modeStats,
    badges,
    loading,
    selectedFrame,
    setSelectedFrame,
    setSelectedBadges,
    refresh,
  } = useProfile();

  const [refreshing, setRefreshing] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<ProfileAvatar>('♔');
  const [badgeModalVisible, setBadgeModalVisible] = useState(false);
  const [activeBadgeSlot, setActiveBadgeSlot] = useState<number | null>(null);
  const [customizationVisible, setCustomizationVisible] = useState(false);
  const [streakModalVisible, setStreakModalVisible] = useState(false);
  const [customizationTab, setCustomizationTab] = useState<'avatar' | 'frame'>('avatar');

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            gap: compact ? 14 : 16,
            paddingHorizontal: compact ? 12 : 16,
            paddingTop: headerHeight + Math.max(8, insets.top * 0.15),
            paddingBottom: compact ? 16 : 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
      >
        {loading && !refreshing ? (
          <View style={styles.inlineLoading}>
            <ActivityIndicator size="small" color={theme.colors.primary} />
          </View>
        ) : (
          <ProfileStats
            avatar={selectedAvatar}
            displayName={profile.displayName}
            level={profile.level}
            experience={profile.experience}
            xpGoal={profile.xpGoal}
            streak={profile.streak}
            frame={selectedFrame ?? profile.frame}
            onAvatarPress={() => setCustomizationVisible(true)}
            onStreakPress={() => setStreakModalVisible(true)}
          />
        )}

        <ProfileBadges
          selectedBadges={badges.selected}
          unlockedBadges={badges.unlocked}
          isAuthenticated={true}
          onBadgeSlotPress={(slot) => {
            setActiveBadgeSlot(slot);
            setBadgeModalVisible(true);
          }}
        />

        <ProfileModeStats
          loading={loading && !refreshing}
          stats={modeStats}
          onPressTournamentStats={() => router.push(appRoutes.tournamentStats)}
        />
      </ScrollView>

      <ProfileCustomizationModal
        visible={customizationVisible}
        activeTab={customizationTab}
        avatar={selectedAvatar}
        frame={selectedFrame ?? profile.frame}
        streak={profile.streak}
        onClose={() => setCustomizationVisible(false)}
        onTabChange={setCustomizationTab}
        onAvatarChange={setSelectedAvatar}
        onFrameChange={setSelectedFrame}
      />

      <ProfileBadgeModal
        visible={badgeModalVisible}
        activeBadgeSlot={activeBadgeSlot}
        selectedBadges={badges.selected}
        unlockedBadges={badges.unlocked}
        onClose={() => setBadgeModalVisible(false)}
        onBadgeSelect={(badgeKey: ProfileBadgeKey) => {
          if (activeBadgeSlot === null) return;

          setSelectedBadges(
            badges.selected.map((current, index) =>
              index === activeBadgeSlot ? badgeKey : current,
            ),
          );
          setBadgeModalVisible(false);
        }}
      />

      <ProfileStreakModal
        visible={streakModalVisible}
        streak={profile.streak}
        onClose={() => setStreakModalVisible(false)}
      />
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  content: {
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
  },
  inlineLoading: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
  },
});
