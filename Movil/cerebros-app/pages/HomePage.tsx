// pages/HomePage.tsx

import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';

import { Header } from '@/components/Header';
import { DifficultyPickerModal } from '@/components/sudoku/DifficultyPickerModal';
import { TwoLineButton } from '@/components/ui/TwoLineButton';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthProvider';
import { useProfile } from '@/context/ProfileProvider';
import {
  normalizeLocalBestTimes,
  parseBestTimesFromStats,
} from '@/domain/profile/profileUtils';
import { type SavedSudokuSnapshot } from '@/domain/sudoku/sudokuProgress';
import { formatSudokuTime } from '@/domain/sudoku/sudokuUtils';
import { useAppStyles } from '@/hooks/useAppStyles';
import { appRoutes, buildSudokuBoardRoute } from '@/routes';
import { sudokuRepository } from '@/services/instances';

const lightPalette = {
  surface: '#ffffff',
  border: '#d0d0d0',
  text: '#222831',
  mutedText: '#576273',
  accent: '#76abae',
};

const darkPalette = {
  surface: '#222831',
  border: '#3d4450',
  text: '#e8edf3',
  mutedText: '#b8c0cc',
  accent: '#76abae',
};

function getSnapshotProgress(snapshot: SavedSudokuSnapshot) {
  let correct = 0;
  let editable = 0;

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (snapshot.puzzle[row]?.[col] === 0) {
        editable++;
        if (snapshot.board[row]?.[col] !== 0) {
          correct++;
        }
      }
    }
  }

  const percentage = editable > 0 ? Math.round((correct / editable) * 100) : 0;
  return { correct, editable, percentage };
}

export default function HomePage() {
  const router = useRouter();
  const theme = useAppTheme();
  const paperTheme = useTheme();
  const palette = paperTheme.dark ? darkPalette : lightPalette;
  const ui = useAppStyles();
  const { isAuthenticated } = useAuth();
  const { modeStats, hasSavedGame, snapshotLoading, resolvedSnapshot } = useProfile();
  const [difficultyModalVisible, setDifficultyModalVisible] = useState(false);
  const [localBestTimes, setLocalBestTimes] = useState<
    Record<string, number | null>
  >({});

  useEffect(() => {
    if (isAuthenticated) return;
    sudokuRepository
      .getBestTimes()
      .then((raw) => setLocalBestTimes(normalizeLocalBestTimes(raw)))
      .catch(() => setLocalBestTimes({}));
  }, [isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) return;
      sudokuRepository
        .getBestTimes()
        .then((raw) => setLocalBestTimes(normalizeLocalBestTimes(raw)))
        .catch(() => setLocalBestTimes({}));
    }, [isAuthenticated]),
  );

  const bestTimes = isAuthenticated
    ? parseBestTimesFromStats(modeStats.sudoku)
    : localBestTimes;

  const savedGameInfo = !snapshotLoading && hasSavedGame && resolvedSnapshot
    ? getSnapshotProgress(resolvedSnapshot)
    : null;

  function handleSelectDifficulty(difficultyKey: string) {
    setDifficultyModalVisible(false);
    router.push(buildSudokuBoardRoute(difficultyKey));
  }

  function handleContinue() {
    router.push(appRoutes.sudokuBoard);
  }

  return (
    <View
      style={[ui.screenStyle, { backgroundColor: theme.colors.background }]}
    >
      <View style={ui.containerPageStyle}>
        <Header
          rightSlot={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Abrir ajustes"
              onPress={() => router.push(appRoutes.settings)}
            >
              <MaterialCommunityIcons
                name="cog-outline"
                size={24}
                color={theme.colors.onSurface}
              />
            </Pressable>
          }
        />

        <View style={styles.body}>
          <Text
            variant="headlineMedium"
            style={[styles.title, { color: palette.text }]}
          >
            Sudoku
          </Text>

          <View style={styles.actions}>
            {!snapshotLoading && hasSavedGame && resolvedSnapshot ? (
              <TwoLineButton
                mode="contained"
                onPress={handleContinue}
                icon="play"
                title="Continuar"
                subtitle={`${resolvedSnapshot.difficultyLabel} · ${formatSudokuTime(resolvedSnapshot.seconds)} · ${savedGameInfo?.percentage ?? 0}% completado`}
              />
            ) : null}

            <Button
              mode={!snapshotLoading && hasSavedGame ? 'outlined' : 'contained'}
              onPress={() => setDifficultyModalVisible(true)}
              style={styles.button}
              contentStyle={styles.buttonContent}
              icon="plus"
            >
              Nueva partida
            </Button>
          </View>
        </View>

        <DifficultyPickerModal
          visible={difficultyModalVisible}
          bestTimes={bestTimes}
          onDismiss={() => setDifficultyModalVisible(false)}
          onSelect={handleSelectDifficulty}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 48,
    paddingHorizontal: 24,
  },
  title: {
    fontWeight: '700',
  },
  actions: {
    width: '100%',
    gap: 12,
  },
  button: {
    width: '100%',
    borderRadius: 999,
  },
  buttonContent: {
    minHeight: 52,
    paddingHorizontal: 8,
  },
});
