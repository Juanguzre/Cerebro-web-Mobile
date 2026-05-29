// app/sudoku-board.tsx

import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { HomeSudokuSection } from '@/components/sudoku/HomeSudokuSection';
import { useAppTheme } from '@/constants/theme';
import { SudokuGameProvider } from '@/context/SudokuGameProvider';

export default function SudokuBoardScreen() {
  const theme = useAppTheme();
  const { difficultyKey } = useLocalSearchParams<{ difficultyKey?: string }>();

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <SudokuGameProvider>
        <HomeSudokuSection initialDifficultyKey={difficultyKey} />
      </SudokuGameProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
