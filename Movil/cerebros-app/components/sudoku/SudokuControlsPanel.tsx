import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { EraseIcon, HintIcon, NotesIcon } from './SudokuControlIcons';

type SudokuControlsPanelProps = {
  noteMode: boolean;
  highlightEnabled: boolean;
  onApplyValue: (value: number) => void;
  onUndo?: () => void;
  onClearCell: () => void;
  onToggleNoteMode: () => void;
  onToggleHighlight: () => void;
  onHint: () => void;
  keypadDisabled?: boolean;
  undoDisabled?: boolean;
  clearDisabled?: boolean;
  noteDisabled?: boolean;
  highlightDisabled?: boolean;
  hintDisabled?: boolean;
  hintCount?: number;
  keypadLabel?: string;
  getNumberHidden?: (num: number) => boolean;
  getNumberDisabled?: (num: number) => boolean;
  children?: ReactNode;
  getNumberCount?: (num: number) => number;
};

function defaultNumberCount() {
  return 0;
}

function defaultNumberVisibility() {
  return false;
}

function defaultNumberDisabled() {
  return false;
}

const lightPalette = {
  surface: '#ffffff',
  border: '#d0d0d0',
  text: '#222831',
  accent: '#76abae',
  accentDark: '#5f9497',
  mutedSurface: '#ffffff',
  controlIcon: '#5a8a8d',
  controlIconActive: '#76abae',
  mutedText: '#576273',
  chipBg: '#eef3f4',
};

const darkPalette = {
  surface: '#2a313d',
  border: '#3d4450',
  text: '#e8edf3',
  accent: '#76abae',
  accentDark: '#5f9497',
  mutedSurface: '#31363f',
  controlIcon: '#5a8a8d',
  controlIconActive: '#76abae',
  mutedText: '#b8c0cc',
  chipBg: '#31363f',
};

export function SudokuControlsPanel({
  noteMode,
  highlightEnabled,
  onApplyValue,
  onUndo,
  onClearCell,
  onToggleNoteMode,
  onToggleHighlight,
  onHint,
  keypadDisabled = false,
  undoDisabled = false,
  clearDisabled = false,
  noteDisabled = false,
  highlightDisabled = false,
  hintDisabled = false,
  hintCount = 0,
  keypadLabel = 'Teclado numerico',
  getNumberHidden = defaultNumberVisibility,
  getNumberDisabled = defaultNumberDisabled,
  getNumberCount = defaultNumberCount,
  children,
}: SudokuControlsPanelProps) {
  const theme = useTheme();
  const palette = theme.dark ? darkPalette : lightPalette;

  return (
    <View style={styles.container}>
      <View style={styles.actionsRow}>
        {onUndo ? (
          <Pressable
            disabled={undoDisabled}
            onPress={onUndo}
            style={[
              styles.actionButton,
              { backgroundColor: palette.mutedSurface, borderColor: palette.border },
              undoDisabled && styles.actionButtonDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Deshacer movimiento"
          >
            <MaterialCommunityIcons
              name="undo-variant"
              size={22}
              color={palette.controlIcon}
            />
            <Text variant="labelMedium" style={{ color: palette.controlIcon }}>
              Deshacer
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          disabled={clearDisabled}
          onPress={onClearCell}
          style={[
            styles.actionButton,
            { backgroundColor: palette.mutedSurface, borderColor: palette.border },
            clearDisabled && styles.actionButtonDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Borrar celda"
        >
          <EraseIcon size={22} color={palette.controlIcon} />
          <Text variant="labelMedium" style={{ color: palette.controlIcon }}>
            Borrar
          </Text>
        </Pressable>

        <Pressable
          disabled={noteDisabled}
          onPress={onToggleNoteMode}
          style={[
            styles.actionButton,
            {
              backgroundColor: noteMode ? palette.controlIconActive : palette.mutedSurface,
              borderColor: noteMode ? palette.controlIconActive : palette.border,
            },
            noteDisabled && styles.actionButtonDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Modo notas"
        >
          <NotesIcon size={22} color={noteMode ? '#ffffff' : palette.controlIcon} />
          <Text
            variant="labelMedium"
            style={{ color: noteMode ? '#ffffff' : palette.controlIcon }}
          >
            Notas
          </Text>
        </Pressable>

        <Pressable
          disabled={hintDisabled}
          onPress={onHint}
          style={[
            styles.actionButton,
            { backgroundColor: palette.mutedSurface, borderColor: palette.border },
            hintDisabled && styles.actionButtonDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Pista"
        >
          <HintIcon size={22} color={palette.controlIcon} />
          <Text variant="labelMedium" style={{ color: palette.controlIcon }}>
            Pista
          </Text>
          <View style={[styles.hintBadge, { backgroundColor: palette.accentDark }]}>
            <Text variant="labelSmall" style={{ color: '#ffffff' }}>
              {hintCount}
            </Text>
          </View>
        </Pressable>
      </View>
      <View style={styles.keypadRow}>
        {Array.from({ length: 9 }, (_, index) => index + 1).map((num) => {
          const hidden = getNumberHidden(num);
          const disabled = keypadDisabled || getNumberDisabled(num);
          const count = getNumberCount(num);

          return (
            <Pressable
              key={num}
              disabled={disabled}
              onPress={() => onApplyValue(num)}
              style={({ pressed }) => [
                styles.numberButton,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  opacity: pressed ? 0.7 : 1,
                  borderWidth: hidden ? 0 : 1,
                  elevation: hidden ? 0 : 1,
                },
                disabled && styles.actionButtonDisabled,
              ]}
            >
              <Text
                style={[
                  styles.numberButtonLabel,
                  { color: palette.accent },
                  hidden && styles.numberButtonLabelHidden,
                ]}
              >
                {num}
              </Text>
              {!hidden && (
                <Text style={[styles.numberButtonCount, { color: palette.mutedText }]}>
                  {count}
                </Text>
              )}
            </Pressable>
          );
        })}

      </View>

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    width: '100%',
  },
  keypadRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 5,
  },
  numberButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  numberButtonLabel: {
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 30,
  },
  numberButtonCount: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 13,
  },
  numberButtonLabelHidden: {
    opacity: 0,
  },

  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 4,
  },
  actionButton: {
    position: 'relative',
    flex: 1,
    minHeight: 66,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  actionButtonDisabled: {
    opacity: 1,
  },
  hintBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 26,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
