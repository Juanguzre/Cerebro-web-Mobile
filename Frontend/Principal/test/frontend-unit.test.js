import { describe, expect, it } from 'vitest'
import {
  calculateProgress,
  calculateScoreFromProgress,
  createEmptyNotes,
  generateSolution,
  getCandidates,
  getDifficultyByKey,
  getRandomHint,
  isBoardSolved,
  toggleNote,
} from '../src/lib/sudoku.js'

describe('frontend unit tests - sudoku helpers', () => {
  it('generates deterministic solved boards for the same seed', () => {
    const firstBoard = generateSolution(1234)
    const secondBoard = generateSolution(1234)

    expect(secondBoard).toEqual(firstBoard)
    expect(firstBoard).toHaveLength(9)
    firstBoard.forEach((row) => {
      expect([...row].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    })
  })

  it('calculates candidates from row, column and 3x3 block restrictions', () => {
    const board = [
      [0, 2, 0, 0, 0, 0, 0, 0, 0],
      [3, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 4, 0, 0, 0, 0, 0, 0],
      [5, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
    ]

    expect(getCandidates(board, 0, 0)).toEqual([1, 6, 7, 8, 9])
  })

  it('tracks note toggles only on editable cells', () => {
    const notes = createEmptyNotes()
    const board = Array.from({ length: 9 }, () => Array(9).fill(0))

    expect(toggleNote(notes, board, 0, 0, 7)).toEqual({ ok: true, action: 'added' })
    expect(notes[0][0].has(7)).toBe(true)

    expect(toggleNote(notes, board, 0, 0, 7)).toEqual({ ok: true, action: 'removed' })
    expect(notes[0][0].has(7)).toBe(false)

    board[0][0] = 3
    expect(toggleNote(notes, board, 0, 0, 7)).toEqual({
      ok: false,
      message: 'La celda ya tiene un valor.',
    })
  })

  it('reports progress and score from solved editable cells', () => {
    const solution = generateSolution(42)
    const puzzle = solution.map((row) => [...row])
    puzzle[0][0] = 0
    puzzle[0][1] = 0

    const board = puzzle.map((row) => [...row])
    board[0][0] = solution[0][0]

    expect(calculateProgress(puzzle, board, solution)).toEqual({
      correct: 1,
      editable: 2,
      percentage: 50,
    })

    expect(
      calculateScoreFromProgress({
        solvedEditableCells: 2,
        seconds: 10,
        errorCount: 1,
        hintsUsed: 1,
        difficulty: getDifficultyByKey('medio'),
      }),
    ).toBe(330)
  })

  it('detects solved boards and avoids giving hints for completed boards', () => {
    const solution = generateSolution(7)

    expect(isBoardSolved(solution, solution)).toBe(true)
    expect(getRandomHint(solution, solution, 10)).toEqual({
      ok: false,
      message: 'El tablero ya esta resuelto.',
    })
  })
})
