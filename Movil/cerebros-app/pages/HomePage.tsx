import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Header } from '@/components/Header';
import { useAppTheme } from '@/constants/theme';
import { HomeSudokuSection } from '@/components/sudoku/HomeSudokuSection';
import { SudokuGameProvider } from '@/context';
import { useAppStyles } from '@/hooks/useAppStyles';
import { appRoutes } from '@/routes';

export default function HomePage() {
  const router = useRouter();
  const theme = useAppTheme();
  const ui = useAppStyles();

  return (
    <View style={[ui.screenStyle, { backgroundColor: theme.colors.background }]}>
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
        <SudokuGameProvider>
          <HomeSudokuSection />
        </SudokuGameProvider>
      </View>
    </View>
  );
}
