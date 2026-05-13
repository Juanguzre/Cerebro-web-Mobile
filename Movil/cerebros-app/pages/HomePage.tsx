import { View } from 'react-native';

import { Header } from '@/components/Header';
import { useAppTheme } from '@/constants/theme';
import { HomeSudokuSection } from '@/components/sudoku/HomeSudokuSection';
import { SudokuGameProvider } from '@/context';
import { useAppStyles } from '@/hooks/useAppStyles';

export default function HomePage() {
  const theme = useAppTheme();
  const ui = useAppStyles();

  return (
    <View style={[ui.screenStyle, { backgroundColor: theme.colors.background }]}>
      <View style={ui.containerPageStyle}>
        <Header />
        <SudokuGameProvider>
          <HomeSudokuSection />
        </SudokuGameProvider>
      </View>
    </View>
  );
}
