import { beforeEach, describe, expect, it } from 'vitest'
import {
  buildGuestProgressImportPayload,
  clearGuestPersonalTracking,
  clearPendingGuestProgressImport,
  getGuestPersonalTracking,
  markGuestProgressPendingImport,
  getPendingGuestProgressImport,
  recordGuestSudokuCompletion,
} from './guestPersonalTracking.js'

describe('guestPersonalTracking', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('stores guest sudoku stats, profile progress and best times locally', () => {
    const afterFirstGame = recordGuestSudokuCompletion({
      difficultyLabel: 'Intermedio',
      score: 540,
      seconds: 180,
      resultado: 'victoria',
      eloChange: 25,
      xpGain: 54,
      playedAt: '2026-05-16T12:00:00.000Z',
      seed: 123,
      seedId: 'seed-1',
    })

    expect(afterFirstGame.sudoku.stats.partidasJugadas).toBe(1)
    expect(afterFirstGame.sudoku.stats.elo).toBe(25)
    expect(afterFirstGame.sudoku.level).toBe(1)
    expect(afterFirstGame.sudoku.experience).toBe(54)
    expect(afterFirstGame.sudoku.streakCurrent).toBe(1)
    expect(afterFirstGame.sudoku.achievements).toContain('first-game')
    expect(afterFirstGame.sudoku.achievements).toContain('score-over-500')

    const afterSecondGame = recordGuestSudokuCompletion({
      difficultyLabel: 'Intermedio',
      score: 300,
      seconds: 160,
      resultado: 'victoria',
      eloChange: 18,
      xpGain: 30,
      playedAt: '2026-05-17T10:00:00.000Z',
      seed: 456,
      seedId: 'seed-2',
    })

    expect(afterSecondGame.sudoku.stats.partidasJugadas).toBe(2)
    expect(afterSecondGame.sudoku.streakCurrent).toBe(2)
    expect(afterSecondGame.sudoku.bestTimes).toHaveLength(1)
    expect(afterSecondGame.sudoku.bestTimes[0]).toMatchObject({
      dificultad: 'Intermedio',
      tiempo: 160,
      seedId: 'seed-2',
    })

    const importPayload = buildGuestProgressImportPayload()
    expect(importPayload).toMatchObject({
      profile: {
        nivel: 1,
        experiencia: 84,
        rachaActual: 2,
        rachaMaxima: 2,
      },
      sudokuStats: {
        juegoId: 'uVsB-k2rjora',
        elo: 43,
        partidasJugadas: 2,
        victorias: 2,
      },
    })
    expect(importPayload.bestTimes).toHaveLength(1)
    expect(importPayload.achievementIds.length).toBeGreaterThan(0)
  })

  it('tracks pending import only for the signed-up email', () => {
    markGuestProgressPendingImport(' Player@Example.com ')

    expect(getPendingGuestProgressImport()).toEqual({
      email: 'player@example.com',
      createdAt: expect.any(String),
    })

    clearPendingGuestProgressImport()
    clearGuestPersonalTracking()
    expect(getGuestPersonalTracking().sudoku.stats.partidasJugadas).toBe(0)
    expect(getPendingGuestProgressImport()).toBeNull()
  })
})
