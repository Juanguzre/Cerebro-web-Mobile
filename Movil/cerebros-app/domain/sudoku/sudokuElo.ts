// domain/sudoku/sudokuElo.ts

import { type SudokuDifficultyLevel } from '@/services';

type CompletionResult = '' | 'victoria' | 'derrota' | 'empate';

type PerformanceMetrics = {
  seconds: number;
  errorCount: number;
  hintsUsed: number;
};

export function getVirtualOpponentRating(
  difficulty: SudokuDifficultyLevel,
): number {
  const map: Record<string, number> = {
    Principiante: 300,
    Iniciado: 500,
    Intermedio: 700,
    Avanzado: 900,
    Experto: 1100,
    Profesional: 1300,
  };

  return map[difficulty.label] ?? 700;
}

export function getXpByDifficulty(
  score: number,
  difficulty: SudokuDifficultyLevel,
): number {
  const baseXp = Math.max(0, Math.floor(score / 10));
  const multipliers: Record<string, number> = {
    Principiante: 1.0,
    Iniciado: 1.2,
    Intermedio: 1.5,
    Avanzado: 1.8,
    Experto: 2.1,
    Profesional: 2.5,
  };
  const multiplier = multipliers[difficulty.label] ?? 1.0;

  return Math.max(1, Math.floor(baseXp * multiplier));
}

function calculateExpectedScore(
  playerElo: number,
  opponentElo: number,
): number {
  const diff = (opponentElo - playerElo) / 400;
  return 1 / (1 + 10 ** diff);
}

export function calculateEloDelta(
  playerElo: number,
  opponentElo: number,
  result: CompletionResult,
): number {
  const k = playerElo < 1200 ? 40 : playerElo < 1800 ? 30 : 20;
  const expected = calculateExpectedScore(playerElo, opponentElo);
  const actual =
    result === 'victoria' ? 1 : result === 'derrota' ? 0 : 0.5;

  return Math.round(k * (actual - expected));
}

export function calculatePerformanceState(
  metrics: PerformanceMetrics,
  difficulty: SudokuDifficultyLevel,
): number {
  const timeFactor = Math.min(1, 1 - metrics.seconds / 900);
  const errorFactor = Math.max(0, 1 - metrics.errorCount / 30);
  const hintFactor = Math.max(0, 1 - metrics.hintsUsed / 10);
  const basePerformance = (timeFactor + errorFactor + hintFactor) / 3;

  const difficultyPenalty: Record<string, number> = {
    Principiante: 0.0,
    Iniciado: 0.04,
    Intermedio: 0.08,
    Avanzado: 0.12,
    Experto: 0.16,
    Profesional: 0.2,
  };

  return Math.max(
    0,
    basePerformance - (difficultyPenalty[difficulty.label] ?? 0.08),
  );
}

export function resolveCompletionResult(
  performance: number,
  difficulty: SudokuDifficultyLevel,
  currentElo: number,
): CompletionResult {
  const isBadInPrincipiante =
    difficulty.label === 'Principiante' &&
    currentElo >= 500 &&
    performance < 0.54;

  return performance < 0.5 || isBadInPrincipiante ? 'derrota' : 'victoria';
}

export type { CompletionResult, PerformanceMetrics };

