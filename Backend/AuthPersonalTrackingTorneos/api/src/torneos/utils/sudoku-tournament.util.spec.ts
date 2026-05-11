import {
  buildSudokuSeriesPlan,
  calculateSudokuBoardScore,
  calculateSudokuBoardScoreFromProgress,
  calculateSudokuSeriesAggregateScore,
  calculateSudokuTournamentScore,
  countSolvedEditableCells,
  createSudokuSeriesProgress,
  resolveSudokuTournamentDifficulty,
} from './sudoku-tournament.util';

describe('sudoku-tournament.util', () => {
  const puzzle = [
    [0, 2, 3, 4, 5, 6, 7, 8, 9],
    [4, 5, 6, 7, 8, 9, 1, 2, 3],
    [7, 8, 9, 1, 2, 3, 4, 5, 6],
    [2, 3, 4, 5, 6, 7, 8, 9, 1],
    [5, 6, 7, 8, 9, 1, 2, 3, 4],
    [8, 9, 1, 2, 3, 4, 5, 6, 7],
    [3, 4, 5, 6, 7, 8, 9, 1, 2],
    [6, 7, 8, 9, 1, 2, 3, 4, 5],
    [9, 1, 2, 3, 4, 5, 6, 7, 8],
  ];

  const solution = [
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
    [4, 5, 6, 7, 8, 9, 1, 2, 3],
    [7, 8, 9, 1, 2, 3, 4, 5, 6],
    [2, 3, 4, 5, 6, 7, 8, 9, 1],
    [5, 6, 7, 8, 9, 1, 2, 3, 4],
    [8, 9, 1, 2, 3, 4, 5, 6, 7],
    [3, 4, 5, 6, 7, 8, 9, 1, 2],
    [6, 7, 8, 9, 1, 2, 3, 4, 5],
    [9, 1, 2, 3, 4, 5, 6, 7, 8],
  ];

  it('counts solved editable cells using the same rule as single player', () => {
    const board = solution.map((row) => [...row]);
    board[0][0] = 1;

    expect(countSolvedEditableCells(puzzle, board, solution)).toBe(1);
  });

  it('calculates a board score with the single-player formula', () => {
    const difficulty = resolveSudokuTournamentDifficulty('Intermedio');

    expect(
      calculateSudokuBoardScoreFromProgress({
        solvedEditableCells: 1,
        elapsedSeconds: 10,
        errorCount: 1,
        hintsUsed: 1,
        difficulty,
      }),
    ).toBe(230);
  });

  it('calculates the same score from puzzle, board and solution', () => {
    const difficulty = resolveSudokuTournamentDifficulty('Intermedio');
    const board = solution.map((row) => [...row]);

    expect(
      calculateSudokuBoardScore({
        puzzle,
        board,
        solution,
        elapsedSeconds: 10,
        errorCount: 1,
        hintsUsed: 1,
        difficulty,
      }),
    ).toBe(230);
  });

  it('aggregates the total series score by summing board scores', () => {
    expect(calculateSudokuSeriesAggregateScore([230, 450, 0, null, 15])).toBe(
      695,
    );
  });

  it('builds a one-board series using the selected difficulty', () => {
    const boards = buildSudokuSeriesPlan({
      boardCount: 1,
      seriesSeed: '123',
      selectedDifficulty: 'Experto',
    });

    expect(boards).toHaveLength(1);
    expect(boards[0]).toMatchObject({
      index: 1,
      difficultyKey: 'experto',
      difficultyLabel: 'Experto',
      holes: 50,
    });
  });

  it('builds a six-board ascending series with one board per difficulty', () => {
    const boards = buildSudokuSeriesPlan({
      boardCount: 6,
      seriesSeed: '456',
    });

    expect(boards.map((board) => board.difficultyKey)).toEqual([
      'muy-facil',
      'facil',
      'medio',
      'dificil',
      'experto',
      'maestro',
    ]);
  });

  it('builds a twelve-board ascending series with two full difficulty cycles', () => {
    const boards = buildSudokuSeriesPlan({
      boardCount: 12,
      seriesSeed: '789',
    });

    expect(boards).toHaveLength(12);
    expect(boards.slice(0, 6).map((board) => board.difficultyKey)).toEqual([
      'muy-facil',
      'facil',
      'medio',
      'dificil',
      'experto',
      'maestro',
    ]);
    expect(boards.slice(6).map((board) => board.difficultyKey)).toEqual([
      'muy-facil',
      'facil',
      'medio',
      'dificil',
      'experto',
      'maestro',
    ]);
  });

  it('builds an eighteen-board ascending series with three full difficulty cycles', () => {
    const boards = buildSudokuSeriesPlan({
      boardCount: 18,
      seriesSeed: '987',
    });

    expect(boards).toHaveLength(18);
    expect(boards.slice(0, 6).map((board) => board.difficultyKey)).toEqual([
      'muy-facil',
      'facil',
      'medio',
      'dificil',
      'experto',
      'maestro',
    ]);
    expect(boards.slice(6, 12).map((board) => board.difficultyKey)).toEqual([
      'muy-facil',
      'facil',
      'medio',
      'dificil',
      'experto',
      'maestro',
    ]);
    expect(boards.slice(12).map((board) => board.difficultyKey)).toEqual([
      'muy-facil',
      'facil',
      'medio',
      'dificil',
      'experto',
      'maestro',
    ]);
  });

  it('creates per-board progress with the first board in progress and the rest pending', () => {
    const boards = buildSudokuSeriesPlan({
      boardCount: 6,
      seriesSeed: '999',
    });

    const progress = createSudokuSeriesProgress({
      boards,
      startedAt: '2026-05-07T15:00:00.000Z',
      boardTimeoutSeconds: 2700,
    });

    expect(progress).toMatchObject({
      version: 2,
      currentBoardIndex: 0,
      totalBoards: 6,
      accumulatedScore: 0,
      boardTimeoutSeconds: 2700,
    });
    expect(progress.boards[0]).toMatchObject({
      index: 1,
      status: 'EN_CURSO',
      startedAt: '2026-05-07T15:00:00.000Z',
      deadlineAt: '2026-05-07T15:45:00.000Z',
      score: 0,
    });
    expect(progress.boards[1]).toMatchObject({
      index: 2,
      status: 'PENDIENTE',
      startedAt: null,
      deadlineAt: null,
      score: 0,
    });
  });

  it('keeps the legacy tournament countdown score unchanged for old series', () => {
    expect(
      calculateSudokuTournamentScore({
        elapsedSeconds: 25,
        timeLimitSeconds: 90,
      }),
    ).toBe(66);
  });
});
