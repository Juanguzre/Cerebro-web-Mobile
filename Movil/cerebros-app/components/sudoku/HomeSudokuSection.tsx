import { BlurView } from 'expo-blur';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Dialog, IconButton, Menu, Portal, ProgressBar, Text, useTheme } from 'react-native-paper';

import { formatSudokuTime } from '@/domain/sudoku/sudokuUtils';
import { useLocalSudokuGame } from '@/hooks/useLocalSudokuGame';
import { difficultyLevels } from '@/services';

import { SudokuBoard } from './SudokuBoard';
import { SudokuControlsPanel } from './SudokuControlsPanel';

const lightPalette = {
  surface: '#ffffff',
  border: '#d0d0d0',
  text: '#222831',
  mutedText: '#576273',
  accent: '#76abae',
  chipBg: '#eef3f4',
};

const darkPalette = {
  surface: '#222831',
  border: '#3d4450',
  text: '#e8edf3',
  mutedText: '#b8c0cc',
  accent: '#76abae',
  chipBg: '#31363f',
};

export function HomeSudokuSection() {
  const theme = useTheme();
  const palette = theme.dark ? darkPalette : lightPalette;
  const [menuVisible, setMenuVisible] = useState(false);
  const {
    difficulty,
    difficultyKey,
    paused,
    completed,
    seconds,
    errorCount,
    hintsUsed,
    score,
    noteMode,
    highlightEnabled,
    progress,
    correctCounts,
    canUndo,
    completionRewards,
    showResumePrompt,
    showAchievementPopup,
    achievementPopupItems,
    streakMessage,
    setPaused,
    setNoteMode,
    setHighlightEnabled,
    setShowAchievementPopup,
    startNewGame,
    resumeSavedGame,
    discardSavedGame,
    applyValue,
    applyHint,
    undoLastMove,
    clearSelectedCell,
  } = useLocalSudokuGame();

  const locked = paused || completed || showResumePrompt;
  const pauseOverlayVisible = paused && !completed;
  const topControlsLocked = pauseOverlayVisible || showResumePrompt;

  return (
    <View style={styles.content}>
      <View style={styles.topRow}>
        <Menu
          visible={menuVisible}
          onDismiss={() => setMenuVisible(false)}
          anchor={
            <Button
              mode="outlined"
              disabled={topControlsLocked}
              onPress={() => setMenuVisible(true)}
              textColor={palette.text}
              style={{ borderColor: palette.border, backgroundColor: palette.surface }}
            >
              {difficulty.label}
            </Button>
          }
        >
          {difficultyLevels.map((level) => (
            <Menu.Item
              key={level.key}
              title={level.label}
              onPress={() => {
                setMenuVisible(false);
                void startNewGame(level.key);
              }}
            />
          ))}
        </Menu>
        <View style={styles.playerActionsRow}>
          <IconButton
            icon="pause"
            mode="contained"
            disabled={topControlsLocked || completed}
            onPress={() => setPaused(true)}
            containerColor={palette.chipBg}
            iconColor={palette.text}
            accessibilityLabel="Pausar"
          />
          <IconButton
            icon="plus"
            mode="contained"
            disabled={topControlsLocked}
            onPress={() => void startNewGame(difficultyKey)}
            containerColor={palette.accent}
            iconColor="#ffffff"
            accessibilityLabel="Nuevo juego"
          />
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Chip
          icon="timer-outline"
          style={{ backgroundColor: palette.chipBg, borderColor: palette.border, borderWidth: 1 }}
          textStyle={{ color: palette.text }}
        >
          {formatSudokuTime(seconds)}
        </Chip>
        <Chip
          icon="alert-circle-outline"
          style={{ backgroundColor: palette.chipBg, borderColor: palette.border, borderWidth: 1 }}
          textStyle={{ color: palette.text }}
        >
          {errorCount}
        </Chip>
        <Chip
          icon="lightbulb-on-outline"
          style={{ backgroundColor: palette.chipBg, borderColor: palette.border, borderWidth: 1 }}
          textStyle={{ color: palette.text }}
        >
          {hintsUsed}
        </Chip>
      </View>

      <View style={styles.boardShell}>
        <SudokuBoard disabled={locked} />

        {pauseOverlayVisible ? (
          <View style={styles.pauseOverlay}>
            <BlurView
              intensity={36}
              tint={theme.dark ? 'dark' : 'light'}
              experimentalBlurMethod="dimezisBlurView"
              style={StyleSheet.absoluteFillObject}
              pointerEvents="none"
            />
            <View
              pointerEvents="none"
              style={[
                styles.pauseTint,
                { backgroundColor: theme.dark ? 'rgba(12, 16, 24, 0.34)' : 'rgba(255, 255, 255, 0.26)' },
              ]}
            />
            <View
              style={[
                styles.pauseCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  shadowColor: '#000000',
                },
              ]}
            >
              <Text variant="titleMedium" style={{ color: palette.text }}>
                Juego en pausa
              </Text>
              <Text variant="bodyMedium" style={{ color: palette.mutedText, textAlign: 'center' }}>
                El tiempo esta detenido. Pulsa reanudar para continuar.
              </Text>
              <Button mode="contained" onPress={() => setPaused(false)}>
                Reanudar
              </Button>
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.progressWrap}>
        <ProgressBar
          progress={progress.percentage / 100}
          color={palette.accent}
          style={{ backgroundColor: palette.chipBg, borderWidth: 1, borderColor: palette.border }}
        />
        <Text variant="bodySmall" style={{ color: palette.mutedText }}>
          {progress.correct}/{progress.editable} celdas correctas ({progress.percentage}%)
        </Text>
      </View>

      <SudokuControlsPanel
        noteMode={noteMode}
        highlightEnabled={highlightEnabled}
        hintCount={hintsUsed}
        onUndo={undoLastMove}
        keypadDisabled={locked}
        undoDisabled={locked || !canUndo}
        clearDisabled={locked}
        noteDisabled={locked}
        highlightDisabled={locked}
        hintDisabled={locked}
        onApplyValue={(num) => applyValue(num, noteMode)}
        onClearCell={clearSelectedCell}
        onHint={applyHint}
        onToggleNoteMode={() => setNoteMode((current) => !current)}
        onToggleHighlight={() => setHighlightEnabled((current) => !current)}
        getNumberHidden={(num) => correctCounts[num] >= 9}
        getNumberDisabled={(num) => correctCounts[num] >= 9}
        getNumberCount={(num) => correctCounts[num] ?? 0}
      />



      <Portal>
        <Dialog visible={showResumePrompt} onDismiss={() => undefined} style={styles.dialogNoRadius}>
          <Dialog.Title>Partida pendiente</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Encontramos una partida anterior de Sudoku. Puedes continuarla o empezar una nueva.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => void discardSavedGame()}>Nueva partida</Button>
            <Button onPress={resumeSavedGame}>Continuar</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={completed}
          onDismiss={() => void startNewGame(difficultyKey)}
          style={styles.dialogNoRadius}
        >
          <Dialog.Title>Sudoku completado</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">Puntaje: {score}</Text>
            <Text variant="bodyMedium">
              Tiempo: {formatSudokuTime(seconds)} | Errores: {errorCount} | Pistas: {hintsUsed}
            </Text>
            {completionRewards.state === 'pending' ? (
              <Text variant="bodyMedium" style={styles.dialogMetaText}>
                Sincronizando resultados...
              </Text>
            ) : null}
            {completionRewards.state === 'ready' ? (
              <Text variant="bodyMedium" style={styles.dialogMetaText}>
                XP: {completionRewards.xpGain} | ELO:{' '}
                {completionRewards.eloChange > 0
                  ? `+${completionRewards.eloChange}`
                  : completionRewards.eloChange}{' '}
                ({completionRewards.result})
              </Text>
            ) : null}
            {completionRewards.state === 'unavailable' ? (
              <Text variant="bodyMedium" style={styles.dialogMetaText}>
                Inicia sesion para sincronizar puntaje, XP y ELO.
              </Text>
            ) : null}
            {completionRewards.state === 'failed' ? (
              <Text variant="bodyMedium" style={styles.dialogMetaText}>
                La partida se completo, pero no pudimos sincronizar las recompensas.
              </Text>
            ) : null}
            {streakMessage ? (
              <Text variant="bodyMedium" style={styles.dialogMetaText}>
                {streakMessage}
              </Text>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => void startNewGame(difficultyKey)}>Jugar otra vez</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog
          visible={showAchievementPopup}
          onDismiss={() => setShowAchievementPopup(false)}
          style={styles.dialogNoRadius}
        >
          <Dialog.Title>Logros desbloqueados</Dialog.Title>
          <Dialog.Content>
            {achievementPopupItems.map((achievement) => (
              <View key={achievement.key} style={styles.achievementRow}>
                <Text variant="titleMedium">{achievement.icon}</Text>
                <View style={styles.achievementTextWrap}>
                  <Text variant="bodyMedium" style={{ color: palette.text }}>
                    {achievement.title}
                  </Text>
                  <Text variant="bodySmall" style={{ color: palette.mutedText }}>
                    {achievement.description}
                  </Text>
                </View>
              </View>
            ))}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowAchievementPopup(false)}>Cerrar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  playerActionsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  boardShell: {
    position: 'relative',
  },
  pauseOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    overflow: 'hidden',
    paddingHorizontal: 24,
  },
  pauseTint: {
    ...StyleSheet.absoluteFillObject,
  },
  pauseCard: {
    width: '100%',
    maxWidth: 280,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 20,
    gap: 12,
    alignItems: 'center',
    elevation: 6,
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  progressWrap: {
    gap: 4,
    paddingBottom: 2,
  },
  dialogNoRadius: {
    borderRadius: 8,
  },
  dialogMetaText: {
    marginTop: 8,
  },
  achievementRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 10,
  },
  achievementTextWrap: {
    flex: 1,
    gap: 2,
  },
});
