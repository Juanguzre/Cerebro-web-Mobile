import { describe, expect, it } from 'vitest'
import { buildTournamentConfig, describeTournamentConfig } from '../src/lib/tournaments.js'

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

  it('describes the new serie config using ascending board groups', () => {
    const details = describeTournamentConfig(
      {
        serieVersion: 2,
        numeroTableros: 12,
      },
      'SERIE',
    )

    expect(details).toEqual([
      {
        key: 'numeroTableros',
        label: 'Serie',
        value: '12 tableros (dos por dificultad)',
      },
    ])
  })

  it('builds the new serie config without max duration', () => {
    const config = buildTournamentConfig('SERIE', {
      numeroTableros: '6',
      dificultad: 'Intermedio',
    })

    expect(config).toEqual({
      serieVersion: 2,
      numeroTableros: 6,
    })
  })
})
