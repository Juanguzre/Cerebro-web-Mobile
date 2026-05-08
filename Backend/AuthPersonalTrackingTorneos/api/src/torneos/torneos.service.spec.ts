import { NotFoundException } from '@nestjs/common';
import { RobleService } from 'src/roble/roble.service';
import { TorneosService } from './torneos.service';

describe('TorneosService', () => {
  let service: TorneosService;
  let roble: jest.Mocked<
    Pick<
      RobleService,
      'read' | 'readWithPublicToken' | 'listAuthUsers' | 'update'
    >
  >;

  const fullPvpTournament = {
    _id: 'torneo-pvp-1',
    nombre: 'PvP privado de prueba',
    descripcion: 'Bracket lleno',
    creadorId: 'creator-1',
    codigoAcceso: 'ABC123',
    esPublico: true,
    estado: 'PROGRAMADO',
    tipo: 'PVP',
    fechaInicio: '2099-05-07T15:00:00.000Z',
    fechaFin: '2099-05-07T17:00:00.000Z',
    recurrencia: 'NINGUNA',
    fechaCreacion: '2026-05-06T12:00:00.000Z',
    configuracion: {
      bracketMode: 'ELIMINACION_SIMPLE',
      bracketSize: 4,
      difficultyKey: 'medio',
      bracketSnapshot: {
        torneoId: 'torneo-pvp-1',
        rounds: [],
      },
    },
  };

  const fullParticipants = [
    { torneoId: 'torneo-pvp-1', usuarioId: 'user-1', fechaUnion: '2026-05-06T12:00:00.000Z' },
    { torneoId: 'torneo-pvp-1', usuarioId: 'user-2', fechaUnion: '2026-05-06T12:01:00.000Z' },
    { torneoId: 'torneo-pvp-1', usuarioId: 'user-3', fechaUnion: '2026-05-06T12:02:00.000Z' },
    { torneoId: 'torneo-pvp-1', usuarioId: 'user-4', fechaUnion: '2026-05-06T12:03:00.000Z' },
  ];

  const finalizedPvpTournament = {
    ...fullPvpTournament,
    estado: 'FINALIZADO',
    fechaInicio: '2026-05-06T10:00:00.000Z',
    fechaFin: '2026-05-06T18:00:00.000Z',
    configuracion: {
      ...fullPvpTournament.configuracion,
      bracketSnapshot: {
        torneoId: 'torneo-pvp-1',
        tournamentType: 'PVP',
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        generatedAt: '2026-05-06T15:10:00.000Z',
        rounds: [
          {
            roundNumber: 1,
            title: 'Semifinal',
            matches: [
              {
                matchId: null,
                roundNumber: 1,
                roundTitle: 'Semifinal',
                matchNumber: 1,
                status: 'FINALIZADO',
                playerA: { userId: 'user-1', name: 'Alice' },
                playerB: { userId: 'user-2', name: 'Bob' },
                winner: { userId: 'user-1', name: 'Alice' },
                nextMatch: { roundNumber: 2, matchNumber: 1, slot: 'A' },
                pvpMatchId: 'semi-1',
              },
              {
                matchId: null,
                roundNumber: 1,
                roundTitle: 'Semifinal',
                matchNumber: 2,
                status: 'FINALIZADO',
                playerA: { userId: 'user-3', name: 'Carla' },
                playerB: { userId: 'user-4', name: 'Diego' },
                winner: { userId: 'user-4', name: 'Diego' },
                nextMatch: { roundNumber: 2, matchNumber: 1, slot: 'B' },
                pvpMatchId: 'semi-2',
              },
            ],
          },
          {
            roundNumber: 2,
            title: 'Final',
            matches: [
              {
                matchId: null,
                roundNumber: 2,
                roundTitle: 'Final',
                matchNumber: 1,
                status: 'FINALIZADO',
                playerA: { userId: 'user-1', name: 'Alice' },
                playerB: { userId: 'user-4', name: 'Diego' },
                winner: { userId: 'user-1', name: 'Alice' },
                nextMatch: null,
                pvpMatchId: 'final-1',
              },
            ],
          },
        ],
      },
    },
  };

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      readWithPublicToken: jest.fn(),
      listAuthUsers: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
    };

    service = new TorneosService(roble as unknown as RobleService);
  });

  it('hides a full PvP tournament from outsiders in the authenticated list', async () => {
    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos') {
        return [fullPvpTournament];
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'outsider-1') {
        return [];
      }

      if (tableName === 'Participantes' && filters?.torneoId === 'torneo-pvp-1') {
        return fullParticipants;
      }

      return [];
    });

    const result = await service.listarTorneos('token-1', 'outsider-1', 'player');

    expect(result).toEqual([]);
  });

  it('allows an enrolled participant to open the full PvP tournament detail without exposing bracketSnapshot', async () => {
    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [fullPvpTournament];
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'user-1') {
        return [fullParticipants[0]];
      }

      if (tableName === 'Perfil') {
        return [];
      }

      return [];
    });

    const result = await service.obtenerTorneoDetalle(
      'token-1',
      'torneo-pvp-1',
      'user-1',
      'player',
    );

    expect(result.codigoAcceso).toBeNull();
    expect(result.configuracion).toMatchObject({
      bracketMode: 'ELIMINACION_SIMPLE',
      bracketSize: 4,
      difficultyKey: 'medio',
    });
    expect(result.configuracion).not.toHaveProperty('bracketSnapshot');
  });

  it('rejects direct detail access from an outsider when the PvP bracket is already full', async () => {
    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [fullPvpTournament];
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'outsider-2') {
        return [];
      }

      if (tableName === 'Participantes' && filters?.torneoId === 'torneo-pvp-1') {
        return fullParticipants;
      }

      return [];
    });

    await expect(
      service.obtenerTorneoDetalle('token-1', 'torneo-pvp-1', 'outsider-2', 'player'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('resolves a browsable private tournament by access code for an invited user', async () => {
    const privateTournament = {
      ...fullPvpTournament,
      estado: 'PROGRAMADO',
      esPublico: false,
      tipo: 'SERIE',
      configuracion: {
        duracionMaximaMin: 20,
        dificultad: 'Intermedio',
        numeroTableros: 3,
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?.codigoAcceso === 'ABC123') {
        return [privateTournament];
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'guest-1') {
        return [];
      }

      if (tableName === 'Perfil') {
        return [];
      }

      return [];
    });

    const result = await service.resolverTorneoPrivadoPorCodigo(
      'token-1',
      'abc123',
      'guest-1',
      'player',
    );

    expect(result._id).toBe('torneo-pvp-1');
    expect(result.codigoAcceso).toBeNull();
  });

  it('randomizes the first-round participant order before generating a PvP bracket', () => {
    const randomSpy = jest
      .spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0);

    try {
      const shuffled = (service as any).shufflePvpParticipants(fullParticipants);

      expect(shuffled.map((row) => row.usuarioId)).toEqual([
        'user-2',
        'user-3',
        'user-4',
        'user-1',
      ]);
      expect(shuffled).not.toEqual(fullParticipants);
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('creates the current PvP match for a ready bracket slot and returns the play path', async () => {
    const activeTournament = {
      ...fullPvpTournament,
      estado: 'ACTIVO',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2026-05-06T23:00:00.000Z',
      configuracion: {
        ...fullPvpTournament.configuracion,
        bracketSnapshot: {
          torneoId: 'torneo-pvp-1',
          tournamentType: 'PVP',
          bracketMode: 'ELIMINACION_SIMPLE',
          bracketSize: 4,
          generatedAt: '2026-05-06T15:10:00.000Z',
          rounds: [
            {
              roundNumber: 1,
              title: 'Semifinal',
              matches: [
                {
                  matchId: null,
                  roundNumber: 1,
                  roundTitle: 'Semifinal',
                  matchNumber: 1,
                  status: 'LISTO',
                  playerA: { userId: 'user-1', name: 'Alice' },
                  playerB: { userId: 'user-2', name: 'Bob' },
                  winner: null,
                  nextMatch: null,
                  pvpMatchId: null,
                },
              ],
            },
          ],
        },
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [activeTournament];
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'user-1') {
        return [fullParticipants[0]];
      }

      return [];
    });
    roble.update.mockResolvedValue(activeTournament as never);

    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            _id: 'pvp-match-1',
            torneoId: 'torneo-pvp-1',
            jugador1Id: 'user-1',
            jugador2Id: null,
            estado: 'WAITING',
            difficultyKey: 'medio',
          }),
      } as Response);

    try {
      const result = await service.abrirCrucePvpActual(
        'token-1',
        'torneo-pvp-1',
        'user-1',
        'player',
      );

      expect(result).toMatchObject({
        tournamentId: 'torneo-pvp-1',
        pvpMatchId: 'pvp-match-1',
        difficultyKey: 'medio',
        shouldAutoJoin: false,
      });
      expect(result.matchPath).toContain('/pvp/pvp-match-1?');
      expect(roble.update).toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('marks auto-join when the bracket already has a PvP match and the requester is not yet inside it', async () => {
    const activeTournament = {
      ...fullPvpTournament,
      estado: 'ACTIVO',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2026-05-06T23:00:00.000Z',
      configuracion: {
        ...fullPvpTournament.configuracion,
        bracketSnapshot: {
          torneoId: 'torneo-pvp-1',
          tournamentType: 'PVP',
          bracketMode: 'ELIMINACION_SIMPLE',
          bracketSize: 4,
          generatedAt: '2026-05-06T15:10:00.000Z',
          rounds: [
            {
              roundNumber: 1,
              title: 'Semifinal',
              matches: [
                {
                  matchId: null,
                  roundNumber: 1,
                  roundTitle: 'Semifinal',
                  matchNumber: 1,
                  status: 'LISTO',
                  playerA: { userId: 'user-1', name: 'Alice' },
                  playerB: { userId: 'user-2', name: 'Bob' },
                  winner: null,
                  nextMatch: null,
                  pvpMatchId: 'pvp-match-2',
                },
              ],
            },
          ],
        },
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [activeTournament];
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'user-2') {
        return [fullParticipants[1]];
      }

      return [];
    });
    roble.update.mockResolvedValue(activeTournament as never);

    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        text: async () => JSON.stringify({ message: 'No eres jugador de este match' }),
      } as Response);

    try {
      const result = await service.abrirCrucePvpActual(
        'token-1',
        'torneo-pvp-1',
        'user-2',
        'player',
      );

      expect(result.pvpMatchId).toBe('pvp-match-2');
      expect(result.shouldAutoJoin).toBe(true);
      expect(result.matchPath).toContain('join=1');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('advances the winner to the next bracket match and marks it as ready when both slots are defined', async () => {
    const activeTournament = {
      ...fullPvpTournament,
      estado: 'ACTIVO',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2026-05-06T23:00:00.000Z',
      configuracion: {
        ...fullPvpTournament.configuracion,
        bracketSnapshot: {
          torneoId: 'torneo-pvp-1',
          tournamentType: 'PVP',
          bracketMode: 'ELIMINACION_SIMPLE',
          bracketSize: 4,
          generatedAt: '2026-05-06T15:10:00.000Z',
          rounds: [
            {
              roundNumber: 1,
              title: 'Semifinal',
              matches: [
                {
                  matchId: null,
                  roundNumber: 1,
                  roundTitle: 'Semifinal',
                  matchNumber: 1,
                  status: 'FINALIZADO',
                  playerA: { userId: 'user-1', name: 'Alice' },
                  playerB: { userId: 'user-2', name: 'Bob' },
                  winner: { userId: 'user-1', name: 'Alice' },
                  nextMatch: { roundNumber: 2, matchNumber: 1, slot: 'A' },
                  pvpMatchId: 'semi-1',
                },
                {
                  matchId: null,
                  roundNumber: 1,
                  roundTitle: 'Semifinal',
                  matchNumber: 2,
                  status: 'LISTO',
                  playerA: { userId: 'user-3', name: 'Carla' },
                  playerB: { userId: 'user-4', name: 'Diego' },
                  winner: null,
                  nextMatch: { roundNumber: 2, matchNumber: 1, slot: 'B' },
                  pvpMatchId: 'semi-2',
                },
              ],
            },
            {
              roundNumber: 2,
              title: 'Final',
              matches: [
                {
                  matchId: null,
                  roundNumber: 2,
                  roundTitle: 'Final',
                  matchNumber: 1,
                  status: 'PENDIENTE',
                  playerA: { userId: 'user-1', name: 'Alice' },
                  playerB: { userId: null, name: 'Por definir' },
                  winner: null,
                  nextMatch: null,
                  pvpMatchId: null,
                },
              ],
            },
          ],
        },
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [activeTournament];
      }

      return [];
    });
    roble.update.mockResolvedValue(activeTournament as never);

    const result = await service.sincronizarResultadoBracketPvpDesdeMatch(
      'token-1',
      {
        externalMatchId: 'semi-2',
        torneoId: 'torneo-pvp-1',
        status: 'FINISHED',
        winnerUserId: 'user-4',
      },
    );

    expect(result).toEqual({ updated: true, tournamentFinished: false });
    const snapshotCall = roble.update.mock.calls.find(
      (call) => call[1] === 'Torneos' && 'configuracion' in (call[4] as Record<string, unknown>),
    );
    const snapshot = (snapshotCall?.[4] as any)?.configuracion?.bracketSnapshot;
    expect(snapshot.rounds[0].matches[1].winner).toEqual({
      userId: 'user-4',
      name: 'Diego',
    });
    expect(snapshot.rounds[1].matches[0].playerB).toEqual({
      userId: 'user-4',
      name: 'Diego',
    });
    expect(snapshot.rounds[1].matches[0].status).toBe('LISTO');
  });

  it('marks the tournament as finalized when the PvP final already has a winner', async () => {
    const activeTournament = {
      ...fullPvpTournament,
      estado: 'ACTIVO',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2026-05-06T23:00:00.000Z',
      configuracion: {
        ...fullPvpTournament.configuracion,
        bracketSnapshot: {
          torneoId: 'torneo-pvp-1',
          tournamentType: 'PVP',
          bracketMode: 'ELIMINACION_SIMPLE',
          bracketSize: 4,
          generatedAt: '2026-05-06T15:10:00.000Z',
          rounds: [
            {
              roundNumber: 2,
              title: 'Final',
              matches: [
                {
                  matchId: null,
                  roundNumber: 2,
                  roundTitle: 'Final',
                  matchNumber: 1,
                  status: 'LISTO',
                  playerA: { userId: 'user-1', name: 'Alice' },
                  playerB: { userId: 'user-4', name: 'Diego' },
                  winner: null,
                  nextMatch: null,
                  pvpMatchId: 'final-1',
                },
              ],
            },
          ],
        },
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [activeTournament];
      }

      return [];
    });
    roble.update.mockResolvedValue(activeTournament as never);

    const result = await service.sincronizarResultadoBracketPvpDesdeMatch(
      'token-1',
      {
        externalMatchId: 'final-1',
        torneoId: 'torneo-pvp-1',
        status: 'FINISHED',
        winnerUserId: 'user-1',
      },
    );

    expect(result).toEqual({ updated: true, tournamentFinished: true });
    expect(
      roble.update.mock.calls.some(
        (call) => call[1] === 'Torneos' && (call[4] as Record<string, unknown>)?.estado === 'FINALIZADO',
      ),
    ).toBe(true);
  });

  it('builds a final PvP classification from the bracket when the tournament is finished', async () => {
    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [finalizedPvpTournament];
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'user-1') {
        return [fullParticipants[0]];
      }

      if (tableName === 'Perfil') {
        return [];
      }

      return [];
    });

    const ranking = await service.obtenerRanking(
      'token-1',
      'torneo-pvp-1',
      'user-1',
      'player',
    );

    expect(
      ranking.map((row) => ({
        usuarioId: row.usuarioId,
        puestoFinal: row.puestoFinal,
        victorias: row.victorias,
        resultadoPvp: row.resultadoPvp,
      })),
    ).toEqual([
      {
        usuarioId: 'user-1',
        puestoFinal: 1,
        victorias: 2,
        resultadoPvp: 'Campeon',
      },
      {
        usuarioId: 'user-4',
        puestoFinal: 2,
        victorias: 1,
        resultadoPvp: 'Subcampeon',
      },
      {
        usuarioId: 'user-2',
        puestoFinal: 3,
        victorias: 0,
        resultadoPvp: 'Eliminado en Semifinal',
      },
      {
        usuarioId: 'user-3',
        puestoFinal: 4,
        victorias: 0,
        resultadoPvp: 'Eliminado en Semifinal',
      },
    ]);
  });

  it('includes the final PvP place and result in participant history cards', async () => {
    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Participantes' && filters?.usuarioId === 'user-4') {
        return [fullParticipants[3]];
      }

      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [finalizedPvpTournament];
      }

      if (tableName === 'ResultadosTorneo') {
        return [];
      }

      if (tableName === 'Perfil') {
        return [];
      }

      return [];
    });

    const history = await service.listarHistorialParticipacion('token-1', 'user-4');

    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      _id: 'torneo-pvp-1',
      miPosicion: 2,
      miPuntaje: 1,
      miResultadoPvp: 'Subcampeon',
    });
  });
});
