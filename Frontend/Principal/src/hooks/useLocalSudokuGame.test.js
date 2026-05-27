import { describe, expect, it } from 'vitest'
import { hasResumeWorthySudokuProgress } from './useLocalSudokuGame.js'

function makeMatrix(value) {
  return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => value))
}

function makeNotes(factory) {
  return Array.from({ length: 9 }, () => Array.from({ length: 9 }, factory))
}

function makeSnapshot() {
  const solution = makeMatrix(1)
  const puzzle = makeMatrix(1)
  puzzle[0][0] = 0

  return {
    board: puzzle.map((row) => [...row]),
    puzzle,
    solution,
    notes: makeNotes(() => []),
  }
}

describe('hasResumeWorthySudokuProgress', () => {
  it('ignores an untouched board without notes', () => {
    expect(hasResumeWorthySudokuProgress(makeSnapshot())).toBe(false)
  })

  it('detects serialized notes as real progress', () => {
    const snapshot = makeSnapshot()
    snapshot.notes[0][0] = [3]

    expect(hasResumeWorthySudokuProgress(snapshot)).toBe(true)
  })

  it('detects in-memory Set notes as real progress', () => {
    const snapshot = makeSnapshot()
    snapshot.notes = makeNotes(() => new Set())
    snapshot.notes[0][0].add(3)

    expect(hasResumeWorthySudokuProgress(snapshot)).toBe(true)
  })

  it('detects a correct editable cell as real progress', () => {
    const snapshot = makeSnapshot()
    snapshot.board[0][0] = snapshot.solution[0][0]

    expect(hasResumeWorthySudokuProgress(snapshot)).toBe(true)
  })

  it('does not count an incorrect editable cell as resumable progress', () => {
    const snapshot = makeSnapshot()
    snapshot.board[0][0] = 2

    expect(hasResumeWorthySudokuProgress(snapshot)).toBe(false)
  })
})
