// pages/TorneosPage.tsx

import { useHeaderHeight } from '@react-navigation/elements';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  ActivityIndicator,
  Button,
  Text,
} from 'react-native-paper';

import { TournamentJoinDialog } from '@/components/tournaments/TournamentJoinDialog';
import { TournamentSection } from '@/components/tournaments/TournamentSection';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthProvider';
import { type TournamentRecord } from '@/domain/tournament/types';
import { useTournaments } from '@/hooks/useTournaments';
import AuthRequiredPage from '@/pages/AuthRequiredPage';
import { buildTournamentDetailRoute } from '@/routes';

export default function TorneosPage() {
  const theme = useAppTheme();
  const headerHeight = useHeaderHeight();
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const {
    loading,
    refreshing,
    errorMessage,
    official,
    owned,
    joined,
    explore,
    refresh,
    joinWithCode,
    joinDirect,
  } = useTournaments();

  const [joinDialogVisible, setJoinDialogVisible] = useState(false);
  const [joiningWithCode, setJoiningWithCode] = useState(false);

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para ver torneos."
        subtitle="Crea tu cuenta o inicia sesion para acceder a esta seccion."
      />
    );
  }

  function handleOpenTournament(tournament: TournamentRecord) {
    const tournamentId =
      String(tournament._id ?? '').trim() ||
      String(tournament.id ?? '').trim();

    if (!tournamentId) return;
    router.push(buildTournamentDetailRoute(tournamentId));
  }

  function handleJoinPress(tournament: TournamentRecord) {
    const isPrivate = tournament.esPublico === false;
    if (isPrivate) {
      setJoinDialogVisible(true);
    } else {
      void joinDirect(tournament);
    }
  }

  async function handleJoinWithCode(code: string): Promise<boolean> {
    setJoiningWithCode(true);
    try {
      const success = await joinWithCode(code);
      if (success) setJoinDialogVisible(false);
      return success;
    } finally {
      setJoiningWithCode(false);
    }
  }

  return (
    <View
      style={[styles.screen, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerHeight + 12 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
            progressBackgroundColor={theme.colors.surface}
          />
        }
      >
        {/* ─── Join with code button ──────────────────────────────────── */}
        <Button
          mode="outlined"
          icon="key-outline"
          onPress={() => setJoinDialogVisible(true)}
          style={styles.joinCodeButton}
          contentStyle={styles.joinCodeButtonContent}
        >
          Unirse con codigo
        </Button>

        {/* ─── Loading ────────────────────────────────────────────────── */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : errorMessage ? (
          <View style={styles.errorBox}>
            <Text style={[styles.errorTitle, { color: theme.colors.onSurface }]}>
              No pudimos cargar los torneos
            </Text>
            <Text style={[styles.errorText, { color: theme.colors.onSurfaceVariant }]}>
              {errorMessage}
            </Text>
            <Button mode="outlined" onPress={refresh} style={styles.retryButton}>
              Reintentar
            </Button>
          </View>
        ) : (
          <View style={styles.sections}>
            {/* ─── Oficiales ─────────────────────────────────────────── */}
            <TournamentSection
              title="Oficiales"
              rows={official}
              user={user}
              onPress={handleOpenTournament}
              onJoin={handleJoinPress}
            />

            {/* ─── Tus torneos ───────────────────────────────────────── */}
            <TournamentSection
              title="Tus torneos"
              rows={owned}
              user={user}
              onPress={handleOpenTournament}
              onJoin={handleJoinPress}
            />

            {/* ─── Inscritos ─────────────────────────────────────────── */}
            <TournamentSection
              title="Inscritos"
              rows={joined}
              user={user}
              onPress={handleOpenTournament}
              onJoin={handleJoinPress}
            />

            {/* ─── Explorar ──────────────────────────────────────────── */}
            <TournamentSection
              title="Explorar"
              rows={explore}
              user={user}
              emptyText="No hay torneos disponibles con tu filtro actual."
              onPress={handleOpenTournament}
              onJoin={handleJoinPress}
            />
          </View>
        )}
      </ScrollView>

      {/* ─── Join dialog ────────────────────────────────────────────── */}
      <TournamentJoinDialog
        visible={joinDialogVisible}
        loading={joiningWithCode}
        onDismiss={() => setJoinDialogVisible(false)}
        onConfirm={handleJoinWithCode}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 140,
    gap: 8,
  },
  joinCodeButton: {
    borderRadius: 999,
    marginBottom: 8,
  },
  joinCodeButtonContent: {
    minHeight: 48,
  },
  loadingBox: {
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingHorizontal: 12,
  },
  errorTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
  },
  retryButton: {
    borderRadius: 999,
    marginTop: 4,
  },
  sections: {
    gap: 24,
  },
});

