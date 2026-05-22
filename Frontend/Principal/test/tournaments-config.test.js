import { describe, expect, it } from 'vitest'
import {
  buildTournamentConfig,
  describeTournamentConfig,
  formatTournamentModeLabel,
  getTournamentRankingOrder,
  shouldUseCompactTimeRanking,
} from '../src/lib/tournaments.js'

describe('tournament config rendering', () => {
  it('hides internal PvP bracket snapshots from the generic config summary', () => {
    const details = describeTournamentConfig(
      {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
        maxErrores: 4,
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
      { key: 'maxErrores', label: 'Errores maximos', value: '4 error(es)' },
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
        key: 'serieVersion',
        label: 'Modo',
        value: 'Serie de retos con dificultad ascendente',
      },
      {
        key: 'numeroTableros',
        label: 'Serie',
        value: '12 tableros (dos por dificultad)',
      },
    ])
  })

  it('describes the extended ascending serie config with three boards per difficulty', () => {
    const details = describeTournamentConfig(
      {
        serieVersion: 2,
        numeroTableros: 18,
      },
      'SERIE',
    )

    expect(details).toEqual([
      {
        key: 'serieVersion',
        label: 'Modo',
        value: 'Serie de retos con dificultad ascendente',
      },
      {
        key: 'numeroTableros',
        label: 'Serie',
        value: '18 tableros (tres por dificultad)',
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

  it('builds the serie por tiempo config with duration', () => {
    const config = buildTournamentConfig('SERIE', {
      serieVersion: '1',
      numeroTableros: '3',
      dificultad: 'Avanzado',
      duracionMaximaMin: '20',
    })

    expect(config).toEqual({
      serieVersion: 1,
      numeroTableros: 3,
      dificultad: 'Avanzado',
      duracionMaximaMin: 20,
    })
  })

  it('describes the serie por tiempo with its duration', () => {
    const details = describeTournamentConfig(
      {
        serieVersion: 1,
        numeroTableros: 3,
        dificultad: 'Intermedio',
        duracionMaximaMin: 20,
      },
      'SERIE',
    )

    expect(details).toEqual([
      {
        key: 'serieVersion',
        label: 'Modo',
        value: 'Serie por tiempo',
      },
      {
        key: 'numeroTableros',
        label: 'Serie',
        value: '3 tableros',
      },
      {
        key: 'dificultad',
        label: 'Dificultad',
        value: 'Intermedio',
      },
      {
        key: 'duracionMaximaMin',
        label: 'Tiempo maximo',
        value: '20 min',
      },
    ])
  })

  it('detects historical time-only ranking config', () => {
    const config = {
      serieVersion: 1,
      duracionMaximaMin: 60,
      rankingOrden: 'TIEMPO',
      rankingVista: 'SOLO_NOMBRE_TIEMPO',
    }

    expect(getTournamentRankingOrder(config)).toBe('TIEMPO')
    expect(shouldUseCompactTimeRanking(config)).toBe(true)
  })

  it('formats the visible mode label for both serie variants', () => {
    expect(
      formatTournamentModeLabel({
        tipo: 'SERIE',
        configuracion: { serieVersion: 2, numeroTableros: 6 },
      }),
    ).toBe('Serie de retos con dificultad ascendente')

    expect(
      formatTournamentModeLabel({
        tipo: 'SERIE',
        configuracion: { duracionMaximaMin: 15, numeroTableros: 3 },
      }),
    ).toBe('Serie por tiempo')
  })
})
