// domain/sudoku/sudokuMigration.ts

import {
    buildActiveProgressPayload,
    normalizeProgressSnapshot,
} from '@/domain/sudoku/sudokuProgress';
import { type SudokuApi } from '@/services/api/sudokuApi';
import { type SudokuProgressStorage } from '@/services/storage/sudokuProgressStorage';

export type SudokuMigration = ReturnType<typeof createSudokuMigration>;

export function createSudokuMigration(
  sudokuApi: SudokuApi,
  progressStorage: SudokuProgressStorage,
) {
  async function migrateLocalProgress(accessToken: string): Promise<void> {
    const localSnapshot = await progressStorage.getActiveProgress();

    // No hay nada local que migrar
    if (!localSnapshot || localSnapshot.completed) {
      await progressStorage.clearActiveProgress();
      return;
    }

    // Verificar si ya hay una partida activa en el backend
    try {
      const remoteRecord = await sudokuApi.getActiveSudokuProgress(accessToken);
      const remoteSnapshot = normalizeProgressSnapshot(remoteRecord);

      if (remoteSnapshot && !remoteSnapshot.completed) {
        // La remota prevalece — solo limpiar local
        await progressStorage.clearActiveProgress();
        return;
      }
    } catch {
      // Si no podemos verificar el backend, no migramos
      // para evitar sobreescribir datos remotos desconocidos
      return;
    }

    // No hay partida remota → enviar la local al backend
    try {
      const payload = buildActiveProgressPayload({
        isAuthenticated: true,
        accessToken,
        difficultyKey: localSnapshot.difficultyKey,
        difficultyLabel: localSnapshot.difficultyLabel,
        board: localSnapshot.board,
        puzzle: localSnapshot.puzzle,
        solution: localSnapshot.solution,
        notes: localSnapshot.notes,
        selectedCell: localSnapshot.selectedCell,
        noteMode: localSnapshot.noteMode,
        highlightEnabled: localSnapshot.highlightEnabled,
        paused: localSnapshot.paused,
        completed: localSnapshot.completed,
        seconds: localSnapshot.seconds,
        errorCount: localSnapshot.errorCount,
        hintsUsed: localSnapshot.hintsUsed,
        seed: localSnapshot.seed,
        seedId: localSnapshot.seedId,
        status: localSnapshot.statusMessage,
      });

      await sudokuApi.upsertActiveSudokuProgress(accessToken, payload);
      await progressStorage.clearActiveProgress();
    } catch (error) {
      console.warn('No se pudo migrar la partida local al backend:', error);
      // Mantener local si falla — se puede reintentar
    }
  }

  return {
    migrateLocalProgress,
  };
}
