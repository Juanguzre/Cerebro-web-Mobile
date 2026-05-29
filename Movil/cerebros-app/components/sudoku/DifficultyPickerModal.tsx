// components/sudoku/DifficultyPickerModal.tsx

import { StyleSheet, View } from 'react-native';
import { Modal, Portal, Text, TouchableRipple, useTheme } from 'react-native-paper';

import { formatElapsedSeconds } from '@/domain/profile/profileUtils';
import { difficultyLevels } from '@/services';

const lightPalette = {
  surface: '#ffffff',
  border: '#d0d0d0',
  text: '#222831',
  mutedText: '#576273',
  accent: '#76abae',
  rowBg: '#f7f9fa',
};

const darkPalette = {
  surface: '#222831',
  border: '#3d4450',
  text: '#e8edf3',
  mutedText: '#b8c0cc',
  accent: '#76abae',
  rowBg: '#31363f',
};

type BestTimeMap = Record<string, number | null>;

type DifficultyPickerModalProps = {
  visible: boolean;
  bestTimes: BestTimeMap;
  onDismiss: () => void;
  onSelect: (difficultyKey: string) => void;
};

export function DifficultyPickerModal({
  visible,
  bestTimes,
  onDismiss,
  onSelect,
}: DifficultyPickerModalProps) {
  const theme = useTheme();
  const palette = theme.dark ? darkPalette : lightPalette;

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[
          styles.container,
          { backgroundColor: palette.surface },
        ]}
      >
        <View style={styles.handle} />

        <Text
          variant="headlineSmall"
          style={[styles.title, { color: palette.text }]}
        >
          Nueva partida
        </Text>

        <View style={styles.list}>
          {difficultyLevels.map((level) => {
            const bestTime = bestTimes[level.label.toLowerCase()] ?? null;

            return (
              <TouchableRipple
                key={level.key}
                onPress={() => onSelect(level.key)}
                borderless
                style={styles.ripple}
              >
                <View
                  style={[
                    styles.row,
                    {
                      backgroundColor: palette.rowBg,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text
                    variant="bodyLarge"
                    style={{ color: palette.text, fontWeight: '600' }}
                  >
                    {level.label}
                  </Text>

                  {bestTime != null ? (
                    <View style={styles.timeWrap}>
                      <Text
                        variant="bodySmall"
                        style={{ color: palette.accent, fontWeight: '600' }}
                      >
                        🏆 {formatElapsedSeconds(bestTime)}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      variant="bodySmall"
                      style={{ color: palette.mutedText }}
                    >
                      Sin registro
                    </Text>
                  )}
                </View>
              </TouchableRipple>
            );
          })}
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginBottom: 24,
    marginTop: 'auto',
    borderRadius: 20,
    paddingTop: 12,
    paddingBottom: 24,
    paddingHorizontal: 16,
    gap: 8,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#d0d0d0',
    alignSelf: 'center',
    marginBottom: 8,
  
  },
  title: {
    textAlign: 'center',
    fontWeight: '700',
    marginBottom: 8,
  },
  list: {
    gap: 8,
  },
  ripple: {
    borderRadius: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  timeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
