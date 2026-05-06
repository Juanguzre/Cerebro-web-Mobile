import { describe, expect, it } from 'vitest'
import { describeTournamentConfig } from '../src/lib/tournaments.js'

describe('tournament config rendering', () => {
  it('hides internal PvP bracket snapshots from the generic config summary', () => {
    const details = describeTournamentConfig(
      {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
        bracketSnapshot: {
          rounds: [{ title: 'Semifinal', matches: [] }],
        },
      },
      'PVP',
    )

    expect(details).toEqual([
      { key: 'bracketMode', label: 'Bracket', value: 'Eliminacion simple' },
      { key: 'bracketSize', label: 'Cupos', value: '4 jugadores' },
      { key: 'difficultyKey', label: 'Dificultad PvP', value: 'Intermedio' },
    ])
  })
})
