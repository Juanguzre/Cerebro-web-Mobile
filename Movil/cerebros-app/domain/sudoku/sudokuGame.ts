// domain/sudoku/sudokuGame.ts

import {
    createEmptyNotes,
    createPuzzle,
    generateSolution,
    getDifficultyByKey,
} from '@/services';

import { type SudokuBoard, type SudokuNotes } from '@/domain/sudoku/types';

type SudokuSeedConfig = {
  seed?: number | string;
  seedId?: string;
  huecos?: number | string;
};

type BuiltGame = {
  difficulty: ReturnType<typeof getDifficultyByKey>;
  seed: number;
  seedId: string;
  solution: SudokuBoard;
  puzzle: SudokuBoard;
  board: SudokuBoard;
  notes: SudokuNotes;
};

export function buildGame(difficultyKey: string): BuiltGame {
  const difficulty = getDifficultyByKey(difficultyKey);
  const seed = Math.floor(Math.random() * 1_000_000);
  const solution = generateSolution(seed);
  const puzzle = createPuzzle(solution, difficulty.holes, seed);

  return {
    difficulty,
    seed,
    seedId: '',
    solution,
    puzzle,
    board: puzzle.map((row) => [...row]),
    notes: createEmptyNotes(),
  };
}

export function buildTrackedGame(
  difficultyKey: string,
  remoteSeedConfig: SudokuSeedConfig | null = null,
): BuiltGame {
  const difficulty = getDifficultyByKey(difficultyKey);
  const parsedSeed = Number(remoteSeedConfig?.seed);
  const seed = Number.isFinite(parsedSeed)
    ? parsedSeed
    : Math.floor(Math.random() * 1_000_000);
  const parsedHoles = Number(remoteSeedConfig?.huecos);
  const holes =
    Number.isFinite(parsedHoles) && parsedHoles >= 0
      ? Math.floor(parsedHoles)
      : difficulty.holes;
  const solution = generateSolution(seed);
  const puzzle = createPuzzle(solution, holes, seed);

  return {
    difficulty,
    seed,
    seedId: String(remoteSeedConfig?.seedId || '').trim(),
    solution,
    puzzle,
    board: puzzle.map((row) => [...row]),
    notes: createEmptyNotes(),
  };
}
