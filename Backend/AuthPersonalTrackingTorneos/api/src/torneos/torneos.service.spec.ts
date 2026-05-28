import { BadRequestException, NotFoundException } from '@nestjs/common';
import { RobleService } from 'src/roble/roble.service';
import { EstadoTorneo } from './enums/estado-torneo.enum';
import { TorneosService } from './torneos.service';
import {
  calculateSudokuBoardScore,
  createSudokuPuzzle,
  generateSudokuSolution,
  resolveSudokuTournamentDifficulty,
} from './utils/sudoku-tournament.util';

describe('TorneosService', () => {
  let service: TorneosService;
  let roble: jest.Mocked<
    Pick<
      RobleService,
      | 'read'
      | 'readWithServiceAccount'
      | 'getServiceAccessToken'
      | 'listAuthUsers'
      | 'update'
      | 'insert'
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

  const sudokuSeedRows = [
    { id: 'seed-principiante-1', seed: 101, dificultad: 'Principiante', huecos: 20 },
    { id: 'seed-principiante-2', seed: 102, dificultad: 'Principiante', huecos: 20 },
    { id: 'seed-iniciado-1', seed: 201, dificultad: 'Iniciado', huecos: 40 },
    { id: 'seed-iniciado-2', seed: 202, dificultad: 'Iniciado', huecos: 40 },
    { id: 'seed-intermedio-1', seed: 301, dificultad: 'Intermedio', huecos: 40 },
    { id: 'seed-intermedio-2', seed: 302, dificultad: 'Intermedio', huecos: 40 },
    { id: 'seed-avanzado-1', seed: 401, dificultad: 'Avanzado', huecos: 45 },
    { id: 'seed-avanzado-2', seed: 402, dificultad: 'Avanzado', huecos: 45 },
    { id: 'seed-experto-1', seed: 501, dificultad: 'Experto', huecos: 50 },
    { id: 'seed-experto-2', seed: 502, dificultad: 'Experto', huecos: 50 },
    { id: 'seed-profesional-1', seed: 601, dificultad: 'Profesional', huecos: 60 },
    { id: 'seed-profesional-2', seed: 602, dificultad: 'Profesional', huecos: 60 },
  ];

  const sudokuDifficultyLabelByKey: Record<string, string> = {
    'muy-facil': 'Principiante',
    facil: 'Iniciado',
    medio: 'Intermedio',
    dificil: 'Avanzado',
    experto: 'Experto',
    maestro: 'Profesional',
  };

  function readMockSudokuSeedRows(
    tableName: string,
    filters?: Record<string, unknown>,
  ) {
    if (tableName !== 'seedsSudoku') return null;
    const rawDifficulty = String(filters?.dificultad ?? '').trim();
    const requestedDifficulty =
      sudokuDifficultyLabelByKey[rawDifficulty.toLowerCase()] ?? rawDifficulty;
    return sudokuSeedRows.filter(
      (row) =>
        row.dificultad.toLowerCase() === requestedDifficulty.toLowerCase(),
    );
  }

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
      readWithServiceAccount: jest.fn(),
      getServiceAccessToken: jest.fn().mockResolvedValue('service-token'),
      listAuthUsers: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
      insert: jest.fn(),
    };
    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      const seedRows = readMockSudokuSeedRows(tableName, filters);
      return (seedRows ?? []) as never;
    });

    service = new TorneosService(roble as unknown as RobleService);
  });

  it('lists only public browsable tournaments for guests', async () => {
    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Perfil' && filters?.usuarioId === 'creator-1') {
        return [{ usuarioId: 'creator-1', nombre: 'Creador Publico' }] as never;
      }
      return [] as never;
    });
    roble.readWithServiceAccount.mockImplementation(async (tableName) => {
      if (tableName === 'Torneos') {
        return [
          {
            _id: 'public-1',
            nombre: 'Serie publica',
            descripcion: 'Visible',
            creadorId: 'creator-1',
            codigoAcceso: 'NOPE',
            esPublico: true,
            estado: 'PROGRAMADO',
            tipo: 'SERIE',
            fechaInicio: '2099-05-07T15:00:00.000Z',
            fechaFin: '2099-05-07T17:00:00.000Z',
            recurrencia: 'NINGUNA',
            fechaCreacion: '2026-05-06T12:00:00.000Z',
            configuracion: { serieVersion: 2, numeroTableros: 3 },
          },
          {
            _id: 'private-1',
            nombre: 'Serie privada',
            creadorId: 'creator-1',
            esPublico: false,
            estado: 'PROGRAMADO',
            tipo: 'SERIE',
            fechaInicio: '2099-05-07T15:00:00.000Z',
            fechaFin: '2099-05-07T17:00:00.000Z',
            configuracion: { serieVersion: 2, numeroTableros: 3 },
          },
          {
            _id: 'finished-1',
            nombre: 'Serie cerrada',
            creadorId: 'creator-1',
            esPublico: true,
            estado: 'FINALIZADO',
            tipo: 'SERIE',
            fechaInicio: '2026-05-07T15:00:00.000Z',
            fechaFin: '2026-05-07T17:00:00.000Z',
            configuracion: { serieVersion: 2, numeroTableros: 3 },
          },
        ];
      }
      return [];
    });

    const result = await service.listarTorneosPublicos();

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      _id: 'public-1',
      codigoAcceso: null,
      creadorNombre: 'Creador Publico',
      inscrito: false,
    });
  });

  it('resolves public participant names with the service account profile permission', async () => {
    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Perfil' && filters?.usuarioId === 'user-1') {
        return [{ usuarioId: 'user-1', nombre: 'Jugador Publico' }] as never;
      }
      return [] as never;
    });
    roble.readWithServiceAccount.mockImplementation(async (tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'public-1') {
        return [
          {
            _id: 'public-1',
            nombre: 'Serie publica',
            creadorId: 'creator-1',
            esPublico: true,
            estado: 'PROGRAMADO',
            tipo: 'SERIE',
            fechaInicio: '2099-05-07T15:00:00.000Z',
            fechaFin: '2099-05-07T17:00:00.000Z',
            configuracion: { serieVersion: 2, numeroTableros: 3 },
          },
        ] as never;
      }
      if (tableName === 'Participantes' && filters?.torneoId === 'public-1') {
        return [
          {
            _id: 'participant-1',
            torneoId: 'public-1',
            usuarioId: 'user-1',
            fechaUnion: '2026-05-06T12:00:00.000Z',
          },
        ] as never;
      }
      return [] as never;
    });

    const result = await service.listarParticipantesPublicos('public-1');

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      usuarioId: 'user-1',
      usuarioNombre: 'Jugador Publico',
    });
  });

  it('does not expose private tournament detail through public reads', async () => {
    roble.readWithServiceAccount.mockResolvedValue([
      {
        _id: 'private-1',
        nombre: 'Serie privada',
        creadorId: 'creator-1',
        esPublico: false,
        estado: 'PROGRAMADO',
        tipo: 'SERIE',
        fechaInicio: '2099-05-07T15:00:00.000Z',
        fechaFin: '2099-05-07T17:00:00.000Z',
        configuracion: { serieVersion: 2, numeroTableros: 3 },
      },
    ] as never);

    await expect(service.obtenerTorneoDetallePublico('private-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('allows the creator to activate a draft tournament before its start date', async () => {
    const draftTournament = {
      _id: 'draft-future',
      nombre: 'Serie futura',
      descripcion: 'Activacion anticipada',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'BORRADOR',
      tipo: 'SERIE',
      fechaInicio: '2099-05-07T15:00:00.000Z',
      fechaFin: '2099-05-07T17:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T12:00:00.000Z',
      configuracion: { serieVersion: 2, numeroTableros: 6 },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'draft-future') {
        return [draftTournament] as never;
      }
      return [] as never;
    });
    roble.update.mockImplementation(async (_accessToken, _tableName, _key, id, payload) => ({
      ...draftTournament,
      _id: id,
      ...payload,
    }) as never);

    const result = await service.actualizarEstadoTorneo(
      'token-1',
      'draft-future',
      'creator-1',
      'player',
      EstadoTorneo.ACTIVO,
    );

    expect(result.estado).toBe('ACTIVO');
    expect(roble.update).toHaveBeenCalledWith(
      'token-1',
      'Torneos',
      '_id',
      'draft-future',
      { estado: 'ACTIVO' },
    );
  });

  it('keeps an active future tournament active but blocks play until the start date', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-07T15:00:00.000Z'));

    try {
      const futureTournament = {
        _id: 'active-future',
        nombre: 'Serie futura',
        descripcion: 'Ya activada',
        creadorId: 'creator-1',
        codigoAcceso: null,
        esPublico: true,
        estado: 'ACTIVO',
        tipo: 'SERIE',
        fechaInicio: '2026-05-08T15:00:00.000Z',
        fechaFin: '2026-05-09T15:00:00.000Z',
        recurrencia: 'NINGUNA',
        fechaCreacion: '2026-05-06T12:00:00.000Z',
        configuracion: { serieVersion: 2, numeroTableros: 6 },
      };

      roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
        if (tableName === 'Torneos' && filters?._id === 'active-future') {
          return [futureTournament] as never;
        }
        return [] as never;
      });

      await expect(
        service.iniciarSesionTorneo('token-1', 'active-future', 'user-1'),
      ).rejects.toMatchObject({
        message: expect.stringContaining('aun no ha iniciado'),
      });
      expect(roble.update).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('does not generate a PvP bracket when activating before the start date', async () => {
    const draftPvpTournament = {
      ...fullPvpTournament,
      estado: 'BORRADOR',
      fechaInicio: '2099-05-07T15:00:00.000Z',
      fechaFin: '2099-05-07T17:00:00.000Z',
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [draftPvpTournament] as never;
      }
      return [] as never;
    });
    roble.update.mockImplementation(async (_accessToken, _tableName, _key, id, payload) => ({
      ...draftPvpTournament,
      _id: id,
      ...payload,
    }) as never);

    const result = await service.actualizarEstadoTorneo(
      'token-1',
      'torneo-pvp-1',
      'creator-1',
      'player',
      EstadoTorneo.ACTIVO,
    );

    expect(result.estado).toBe('ACTIVO');
    expect(roble.read).not.toHaveBeenCalledWith(
      'token-1',
      'Participantes',
      expect.anything(),
    );
  });

  it('allows activating a started PvP tournament while it is still waiting for players', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-08T15:01:00.000Z'));

    try {
      const draftPvpTournament = {
        ...fullPvpTournament,
        estado: 'BORRADOR',
        fechaInicio: '2026-05-08T15:00:00.000Z',
        fechaFin: '2026-05-08T17:00:00.000Z',
        configuracion: {
          bracketMode: 'ELIMINACION_SIMPLE',
          bracketSize: 4,
          difficultyKey: 'medio',
        },
      };

      roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
        if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
          return [draftPvpTournament] as never;
        }
        if (tableName === 'Participantes' && filters?.torneoId === 'torneo-pvp-1') {
          return fullParticipants.slice(0, 2) as never;
        }
        return [] as never;
      });
      roble.update.mockImplementation(async (_accessToken, _tableName, _key, id, payload) => ({
        ...draftPvpTournament,
        _id: id,
        ...payload,
      }) as never);

      const result = await service.actualizarEstadoTorneo(
        'token-1',
        'torneo-pvp-1',
        'creator-1',
        'player',
        EstadoTorneo.ACTIVO,
      );

      expect(result.estado).toBe('ACTIVO');
      expect(roble.insert).not.toHaveBeenCalled();
      expect(roble.update).not.toHaveBeenCalledWith(
        'token-1',
        'Torneos',
        '_id',
        'torneo-pvp-1',
        { estado: 'BORRADOR' },
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it('allows joining an active PvP tournament before the start date', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-07T15:00:00.000Z'));

    try {
      const futurePvpTournament = {
        ...fullPvpTournament,
        estado: 'ACTIVO',
        fechaInicio: '2026-05-08T15:00:00.000Z',
        fechaFin: '2026-05-08T17:00:00.000Z',
        configuracion: {
          bracketMode: 'ELIMINACION_SIMPLE',
          bracketSize: 4,
          difficultyKey: 'medio',
        },
      };

      roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
        if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
          return [futurePvpTournament] as never;
        }
        if (tableName === 'Participantes' && filters?.usuarioId === 'user-5') {
          return [] as never;
        }
        if (tableName === 'Participantes' && filters?.torneoId === 'torneo-pvp-1') {
          return fullParticipants.slice(0, 2) as never;
        }
        return [] as never;
      });
      roble.insert.mockResolvedValue({
        data: null,
        inserted: [
          {
            _id: 'participant-5',
            torneoId: 'torneo-pvp-1',
            usuarioId: 'user-5',
            fechaUnion: '2026-05-07T15:00:00.000Z',
          },
        ],
        skipped: [],
      } as never);

      const result = await service.unirseATorneo(
        'token-1',
        'torneo-pvp-1',
        'user-5',
      );

      expect(result).toMatchObject({
        torneoId: 'torneo-pvp-1',
        usuarioId: 'user-5',
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('allows joining a started PvP tournament while bracket slots are still available', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-08T15:01:00.000Z'));

    try {
      const startedPvpTournament = {
        ...fullPvpTournament,
        estado: 'ACTIVO',
        fechaInicio: '2026-05-08T15:00:00.000Z',
        fechaFin: '2026-05-08T17:00:00.000Z',
        configuracion: {
          bracketMode: 'ELIMINACION_SIMPLE',
          bracketSize: 4,
          difficultyKey: 'medio',
        },
      };

      roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
        if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
          return [startedPvpTournament] as never;
        }
        if (tableName === 'Participantes' && filters?.usuarioId === 'user-5') {
          return [] as never;
        }
        if (tableName === 'Participantes' && filters?.torneoId === 'torneo-pvp-1') {
          return fullParticipants.slice(0, 2) as never;
        }
        return [] as never;
      });
      roble.insert.mockResolvedValue({
        data: null,
        inserted: [
          {
            _id: 'participant-5',
            torneoId: 'torneo-pvp-1',
            usuarioId: 'user-5',
            fechaUnion: '2026-05-08T15:01:00.000Z',
          },
        ],
        skipped: [],
      } as never);

      const result = await service.unirseATorneo(
        'token-1',
        'torneo-pvp-1',
        'user-5',
      );

      expect(result).toMatchObject({
        torneoId: 'torneo-pvp-1',
        usuarioId: 'user-5',
      });
    } finally {
      jest.useRealTimers();
    }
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

  it('resolves a draft private PvP tournament by access code for an invited user', async () => {
    const privateDraftPvpTournament = {
      ...fullPvpTournament,
      estado: 'BORRADOR',
      esPublico: false,
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?.codigoAcceso === 'ABC123') {
        return [privateDraftPvpTournament] as never;
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'guest-1') {
        return [] as never;
      }

      if (tableName === 'Participantes' && filters?.torneoId === 'torneo-pvp-1') {
        return [] as never;
      }

      if (tableName === 'Perfil') {
        return [] as never;
      }

      return [] as never;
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

  it('opens a draft private PvP tournament detail when the invite code is present', async () => {
    const privateDraftPvpTournament = {
      ...fullPvpTournament,
      estado: 'BORRADOR',
      esPublico: false,
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [privateDraftPvpTournament] as never;
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'guest-1') {
        return [] as never;
      }

      if (tableName === 'Participantes' && filters?.torneoId === 'torneo-pvp-1') {
        return [] as never;
      }

      if (tableName === 'Perfil') {
        return [] as never;
      }

      return [] as never;
    });

    const result = await service.obtenerTorneoDetalle(
      'token-1',
      'torneo-pvp-1',
      'guest-1',
      'player',
      'abc123',
    );

    expect(result._id).toBe('torneo-pvp-1');
    expect(result.codigoAcceso).toBeNull();
  });

  it('returns an empty PvP bracket while a started tournament is waiting for players', async () => {
    const activeTournament = {
      ...fullPvpTournament,
      estado: 'ACTIVO',
      fechaInicio: '2026-05-08T15:00:00.000Z',
      fechaFin: '2099-05-08T17:00:00.000Z',
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
      },
    };

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'torneo-pvp-1') {
        return [activeTournament] as never;
      }

      if (tableName === 'Participantes' && filters?.usuarioId === 'user-1') {
        return [fullParticipants[0]] as never;
      }

      if (tableName === 'Participantes' && filters?.torneoId === 'torneo-pvp-1') {
        return fullParticipants.slice(0, 2) as never;
      }

      return [] as never;
    });

    const result = await service.obtenerBracketPvp(
      'token-1',
      'torneo-pvp-1',
      'user-1',
      'player',
    );

    expect(result.bracketSize).toBe(4);
    expect(result.rounds).toEqual([]);
    expect(roble.insert).not.toHaveBeenCalled();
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

  it('orders serie ranking by score before elapsed time', async () => {
    const torneo = {
      _id: 'serie-ranking',
      nombre: 'Serie ranking',
      descripcion: 'Ranking por puntaje',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'ACTIVO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2099-05-06T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 2,
        numeroTableros: 6,
      },
    };
    const results = [
      {
        _id: 'result-fast-zero',
        torneoId: 'serie-ranking',
        usuarioId: 'fast-zero',
        puntaje: 0,
        tiempo: 30,
        fechaRegistro: '2026-05-07T15:00:00.000Z',
      },
      {
        _id: 'result-slow-high',
        torneoId: 'serie-ranking',
        usuarioId: 'slow-high',
        puntaje: 1200,
        tiempo: 3600,
        fechaRegistro: '2026-05-07T15:05:00.000Z',
      },
      {
        _id: 'result-fast-high',
        torneoId: 'serie-ranking',
        usuarioId: 'fast-high',
        puntaje: 1200,
        tiempo: 3000,
        fechaRegistro: '2026-05-07T15:10:00.000Z',
      },
      {
        _id: 'result-fast-lower',
        torneoId: 'serie-ranking',
        usuarioId: 'fast-lower',
        puntaje: 700,
        tiempo: 20,
        fechaRegistro: '2026-05-07T15:15:00.000Z',
      },
    ];

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'serie-ranking') {
        return [torneo];
      }
      if (tableName === 'Participantes' && filters?.usuarioId === 'viewer-1') {
        return [{ torneoId: 'serie-ranking', usuarioId: 'viewer-1' }];
      }
      if (tableName === 'ResultadosTorneo' && filters?.torneoId === 'serie-ranking') {
        return results;
      }
      if (tableName === 'Perfil') {
        return [];
      }
      return [];
    });

    const ranking = await service.obtenerRanking(
      'token-1',
      'serie-ranking',
      'viewer-1',
      'player',
    );

    expect(ranking.map((row) => row.usuarioId)).toEqual([
      'fast-high',
      'slow-high',
      'fast-lower',
      'fast-zero',
    ]);
  });

  it('orders configured legacy serie ranking by elapsed time before score', async () => {
    const torneo = {
      _id: 'serie-tiempo-historica',
      nombre: 'Serie historica',
      descripcion: 'Ranking corregido por tiempo',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'ACTIVO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2099-05-06T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 1,
        duracionMaximaMin: 60,
        dificultad: 'Intermedio',
        numeroTableros: 3,
        rankingOrden: 'TIEMPO',
        rankingVista: 'SOLO_NOMBRE_TIEMPO',
      },
    };
    const results = [
      {
        _id: 'result-slow-high',
        torneoId: 'serie-tiempo-historica',
        usuarioId: 'slow-high',
        puntaje: 1500,
        tiempo: 3600,
        fechaRegistro: '2026-05-07T15:05:00.000Z',
      },
      {
        _id: 'result-fast-low',
        torneoId: 'serie-tiempo-historica',
        usuarioId: 'fast-low',
        puntaje: 500,
        tiempo: 1500,
        fechaRegistro: '2026-05-07T15:10:00.000Z',
      },
      {
        _id: 'result-mid',
        torneoId: 'serie-tiempo-historica',
        usuarioId: 'mid',
        puntaje: 900,
        tiempo: 2400,
        fechaRegistro: '2026-05-07T15:15:00.000Z',
      },
    ];

    roble.read.mockImplementation(async (_accessToken, tableName, filters) => {
      if (tableName === 'Torneos' && filters?._id === 'serie-tiempo-historica') {
        return [torneo];
      }
      if (tableName === 'Participantes' && filters?.usuarioId === 'viewer-1') {
        return [{ torneoId: 'serie-tiempo-historica', usuarioId: 'viewer-1' }];
      }
      if (
        tableName === 'ResultadosTorneo' &&
        filters?.torneoId === 'serie-tiempo-historica'
      ) {
        return results;
      }
      if (tableName === 'Perfil') {
        return [];
      }
      return [];
    });

    const ranking = await service.obtenerRanking(
      'token-1',
      'serie-tiempo-historica',
      'viewer-1',
      'player',
    );

    expect(ranking.map((row) => row.usuarioId)).toEqual([
      'fast-low',
      'mid',
      'slow-high',
    ]);
  });

  it('keeps an existing higher score even when a new serie result is faster', async () => {
    const existing = {
      _id: 'result-existing',
      torneoId: 'serie-ranking',
      usuarioId: 'user-1',
      puntaje: 1200,
      tiempo: 3600,
      fechaRegistro: '2026-05-07T15:00:00.000Z',
    };
    roble.read.mockResolvedValue([existing] as never);

    const result = await (service as any).upsertResultadoTorneo(
      'token-1',
      'serie-ranking',
      'user-1',
      0,
      30,
    );

    expect(result).toBe(existing);
    expect(roble.update).not.toHaveBeenCalled();
  });

  it('keeps the fastest result when the ranking mode is elapsed time', async () => {
    const existing = {
      _id: 'result-existing',
      torneoId: 'serie-tiempo-historica',
      usuarioId: 'user-1',
      puntaje: 1200,
      tiempo: 3600,
      fechaRegistro: '2026-05-07T15:00:00.000Z',
    };
    const updated = {
      ...existing,
      puntaje: 0,
      tiempo: 30,
      fechaRegistro: '2026-05-07T15:10:00.000Z',
    };

    roble.read.mockImplementation(async (_accessToken, tableName) => {
      if (tableName === 'ResultadosTorneo') {
        return [existing];
      }
      if (tableName === 'Perfil') {
        return [];
      }
      return [];
    });
    roble.update.mockResolvedValue(updated as never);

    const result = await (service as any).upsertResultadoTorneo(
      'token-1',
      'serie-tiempo-historica',
      'user-1',
      0,
      30,
      'TIEMPO',
    );

    expect(result).toMatchObject({ puntaje: 0, tiempo: 30 });
    expect(roble.update).toHaveBeenCalledWith(
      'token-1',
      'ResultadosTorneo',
      '_id',
      'result-existing',
      expect.objectContaining({ puntaje: 0, tiempo: 30 }),
    );
  });

  it('keeps legacy serie configs readable without forcing the new format', () => {
    const config = (service as any).sanitizeTournamentConfig(
      {
        duracionMaximaMin: 20,
        dificultad: 'Intermedio',
        numeroTableros: 3,
        rankingOrden: 'TIEMPO',
        rankingVista: 'SOLO_NOMBRE_TIEMPO',
      },
      { tournamentType: 'SERIE' },
    );

    expect(config).toMatchObject({
      serieVersion: 1,
      duracionMaximaMin: 20,
      dificultad: 'Intermedio',
      numeroTableros: 3,
      rankingOrden: 'TIEMPO',
      rankingVista: 'SOLO_NOMBRE_TIEMPO',
    });
  });

  it('keeps the legacy all-or-nothing serie explicit in strict mode', () => {
    const config = (service as any).sanitizeTournamentConfig(
      {
        serieVersion: 1,
        duracionMaximaMin: 20,
        dificultad: 'Avanzado',
        numeroTableros: 3,
      },
      { tournamentType: 'SERIE', strict: true },
    );

    expect(config).toEqual({
      serieVersion: 1,
      duracionMaximaMin: 20,
      dificultad: 'Avanzado',
      numeroTableros: 3,
      esOficial: false,
    });
  });

  it('stores the new serie config with only board count and optional difficulty', () => {
    const config = (service as any).sanitizeTournamentConfig(
      {
        numeroTableros: 6,
      },
      { tournamentType: 'SERIE', strict: true },
    );

    expect(config).toEqual({
      serieVersion: 2,
      numeroTableros: 6,
      esOficial: false,
    });
  });

  it('builds internal rules for the new serie v2 with ascending boards', async () => {
    const rules = await (service as any).getTournamentRules('token', {
      _id: 'serie-v2',
      nombre: 'Serie ascendente',
      descripcion: 'Nueva configuracion',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'PROGRAMADO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2026-05-06T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 2,
        numeroTableros: 12,
      },
    });

    expect(rules).toMatchObject({
      serieVersion: 2,
      progressionMode: 'ASCENDENTE',
      boardCount: 12,
      boardTimeoutSeconds: 14400,
      timeLimitSeconds: 14400,
      difficultyKey: 'muy-facil',
      difficultyLabel: 'Principiante',
      holes: 20,
    });
    expect(rules.boards).toHaveLength(12);
    expect(rules.boards.map((board: any) => board.difficultyKey)).toEqual([
      'muy-facil',
      'muy-facil',
      'facil',
      'facil',
      'medio',
      'medio',
      'dificil',
      'dificil',
      'experto',
      'experto',
      'maestro',
      'maestro',
    ]);
    expect(rules.boards.every((board: any) => board.seedId)).toBe(true);
    expect(rules.boards.every((board: any) =>
      sudokuSeedRows.some((row) => String(row.seed) === String(board.seed)),
    )).toBe(true);
  });

  it('builds internal rules for the new serie v2 with 18 ascending boards', async () => {
    const rules = await (service as any).getTournamentRules('token', {
      _id: 'serie-v2-18',
      nombre: 'Serie ascendente extendida',
      descripcion: 'Nueva configuracion',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'PROGRAMADO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2026-05-06T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 2,
        numeroTableros: 18,
      },
    });

    expect(rules).toMatchObject({
      serieVersion: 2,
      progressionMode: 'ASCENDENTE',
      boardCount: 18,
      boardTimeoutSeconds: 14400,
      timeLimitSeconds: 14400,
    });
    expect(rules.boards).toHaveLength(18);
    expect(rules.boards.map((board: any) => board.difficultyKey)).toEqual([
      'muy-facil',
      'muy-facil',
      'muy-facil',
      'facil',
      'facil',
      'facil',
      'medio',
      'medio',
      'medio',
      'dificil',
      'dificil',
      'dificil',
      'experto',
      'experto',
      'experto',
      'maestro',
      'maestro',
      'maestro',
    ]);
  });

  it('prepares the per-board session progress model for serie v2', async () => {
    const rules = await (service as any).getTournamentRules('token', {
      _id: 'serie-v2-progress',
      nombre: 'Serie ascendente',
      descripcion: 'Nueva configuracion',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'PROGRAMADO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2026-05-06T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 2,
        numeroTableros: 6,
      },
    });

    const progress = (service as any).buildSerieV2SessionProgress(
      rules,
      '2026-05-07T15:00:00.000Z',
    );

    expect(progress).toMatchObject({
      version: 2,
      currentBoardIndex: 0,
      totalBoards: 6,
      accumulatedScore: 0,
      boardTimeoutSeconds: 14400,
    });
    expect(progress.boards[0]).toMatchObject({
      index: 1,
      status: 'EN_CURSO',
      startedAt: '2026-05-07T15:00:00.000Z',
      deadlineAt: '2026-05-07T19:00:00.000Z',
    });
    expect(progress.boards[5]).toMatchObject({
      index: 6,
      status: 'PENDIENTE',
      startedAt: null,
      deadlineAt: null,
    });
  });

  it('starts a serie v2 session with per-board progress', async () => {
    const torneo = {
      _id: 'serie-v2-active',
      nombre: 'Serie ascendente',
      descripcion: 'Nueva configuracion',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'ACTIVO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2099-05-08T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 2,
        numeroTableros: 6,
      },
    };

    roble.read.mockImplementation(async (_token, tableName, filters) => {
      const seedRows = readMockSudokuSeedRows(tableName, filters);
      if (seedRows) return seedRows;

      if (tableName === 'Torneos' && filters?._id === 'serie-v2-active') {
        return [torneo];
      }
      if (
        tableName === 'Participantes' &&
        filters?.torneoId === 'serie-v2-active' &&
        filters?.usuarioId === 'user-1'
      ) {
        return [
          {
            torneoId: 'serie-v2-active',
            usuarioId: 'user-1',
            fechaUnion: '2026-05-06T10:10:00.000Z',
          },
        ];
      }
      if (
        tableName === 'SesionesTorneo' &&
        filters?.torneoId === 'serie-v2-active' &&
        filters?.usuarioId === 'user-1'
      ) {
        return [];
      }
      return [];
    });
    roble.insert.mockImplementation(async (_token, tableName, rows) => ({
      data: null,
      inserted:
        tableName === 'SesionesTorneo'
          ? rows.map((row, index) => ({ _id: `session-${index + 1}`, ...row }))
          : [],
      skipped: [],
    }));

    const response = await service.iniciarSesionTorneo(
      'token',
      'serie-v2-active',
      'user-1',
    );

    expect(response.game).toMatchObject({
      serieVersion: 2,
      progressionMode: 'ASCENDENTE',
      boardCount: 6,
    });
    expect(response.session.serieProgress).toMatchObject({
      version: 2,
      currentBoardIndex: 0,
      totalBoards: 6,
      accumulatedScore: 0,
    });
    expect(response.session.serieProgress?.boards?.[0]).toMatchObject({
      status: 'EN_CURSO',
    });
    expect(response.session.seedId).toBe(response.game.boards[0].seedId);
    expect(String(response.session.seedId || '')).not.toContain('serie-v2:');
    const insertedSession = roble.insert.mock.calls.find(
      (call) => call[1] === 'SesionesTorneo',
    )?.[2]?.[0] as any;
    expect(insertedSession).toMatchObject({
      seed: response.game.boards[0].seed,
      seedId: response.game.boards[0].seedId,
    });
    expect(insertedSession.serieProgress).toMatchObject({
      version: 2,
      totalBoards: 6,
    });
    expect(response.notice).toContain('Resuelve el reto actual')
  });

  it('keeps the partial single-player score when the legacy all-or-nothing serie expires', async () => {
    const startedAt = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const torneo = {
      _id: 'serie-legacy-expired',
      nombre: 'Serie todo o nada',
      descripcion: 'Modo clasico',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'ACTIVO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2099-05-08T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 1,
        duracionMaximaMin: 1,
        dificultad: 'Intermedio',
        numeroTableros: 2,
      },
    };
    const rules = await (service as any).getTournamentRules('token', torneo);
    const solvedBoard = generateSudokuSolution(rules.boards[0].seed);
    const unsolvedBoard = createSudokuPuzzle(
      generateSudokuSolution(rules.boards[1].seed),
      Number(rules.boards[1].holes) || rules.holes,
      rules.boards[1].seed,
    );
    const difficulty = resolveSudokuTournamentDifficulty('Intermedio');
    const expectedScore = calculateSudokuBoardScore({
      puzzle: createSudokuPuzzle(
        solvedBoard,
        Number(rules.boards[0].holes) || rules.holes,
        rules.boards[0].seed,
      ),
      board: solvedBoard,
      solution: solvedBoard,
      elapsedSeconds: 85,
      errorCount: 1,
      hintsUsed: 0,
      difficulty,
    });
    const activeSession = {
      _id: 'legacy-session-1',
      torneoId: 'serie-legacy-expired',
      usuarioId: 'user-1',
      juegoId: 'sudoku',
      estado: 'INICIADA',
      seed: rules.seed,
      seedId: rules.seedId,
      intentoNumero: 1,
      fechaInicio: startedAt,
      fechaFin: null,
      tiempoTranscurrido: null,
      puntajeFinal: null,
      errores: null,
      pistasUsadas: null,
    };

    roble.read.mockImplementation(async (_token, tableName, filters) => {
      const seedRows = readMockSudokuSeedRows(tableName, filters);
      if (seedRows) return seedRows;

      if (tableName === 'Torneos' && filters?._id === 'serie-legacy-expired') {
        return [torneo];
      }
      if (
        tableName === 'SesionesTorneo' &&
        filters?._id === 'legacy-session-1' &&
        filters?.torneoId === 'serie-legacy-expired' &&
        filters?.usuarioId === 'user-1'
      ) {
        return [activeSession];
      }
      if (tableName === 'ResultadosTorneo') {
        return [];
      }
      return [];
    });
    roble.update.mockImplementation(async (_token, _tableName, _key, id, payload) => ({
      ...activeSession,
      _id: id,
      ...payload,
    }));
    roble.insert.mockImplementation(async (_token, tableName, rows) => ({
      data: null,
      inserted:
        tableName === 'ResultadosTorneo'
          ? rows.map((row, index) => ({ _id: `resultado-${index + 1}`, ...row }))
          : [],
      skipped: [],
    }));

    const response = await service.finalizarSesionTorneo(
      'token',
      'serie-legacy-expired',
      'legacy-session-1',
      'user-1',
      {
        boards: [solvedBoard, unsolvedBoard],
        errorCount: 1,
        hintsUsed: 0,
        boardElapsedSeconds: [85, 0],
        boardErrorCounts: [1, 0],
      },
    );

    expect(response.outcome).toBe('EXPIRADA');
    expect(response.completedBoards).toBe(1);
    expect(response.score).toBe(expectedScore);
    expect(response.result).toMatchObject({
      usuarioId: 'user-1',
      puntaje: expectedScore,
    });
    expect(response.session.puntajeFinal).toBe(expectedScore);
  });

  it('resumes a serie v2 session by marking the in-progress board with 0 and opening the next one', async () => {
    const startedAt = new Date(Date.now() - 60 * 1000).toISOString();
    const torneo = {
      _id: 'serie-v2-resume',
      nombre: 'Serie ascendente',
      descripcion: 'Nueva configuracion',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'ACTIVO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2099-05-08T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 2,
        numeroTableros: 6,
      },
    };
    const rules = await (service as any).getTournamentRules('token', torneo);
    const progress = (service as any).buildSerieV2SessionProgress(
      rules,
      startedAt,
    );
    const activeSession = {
      _id: 'session-resume',
      torneoId: 'serie-v2-resume',
      usuarioId: 'user-1',
      juegoId: 'sudoku',
      estado: 'INICIADA',
      seed: rules.seed,
      seedId: rules.seedId,
      intentoNumero: 1,
      fechaInicio: startedAt,
      fechaFin: null,
      tiempoTranscurrido: null,
      puntajeFinal: null,
      errores: null,
      pistasUsadas: null,
      serieProgress: progress,
    };

    roble.read.mockImplementation(async (_token, tableName, filters) => {
      const seedRows = readMockSudokuSeedRows(tableName, filters);
      if (seedRows) return seedRows;

      if (tableName === 'Torneos' && filters?._id === 'serie-v2-resume') {
        return [torneo];
      }
      if (
        tableName === 'Participantes' &&
        filters?.torneoId === 'serie-v2-resume' &&
        filters?.usuarioId === 'user-1'
      ) {
        return [
          {
            torneoId: 'serie-v2-resume',
            usuarioId: 'user-1',
            fechaUnion: '2026-05-06T10:10:00.000Z',
          },
        ];
      }
      if (
        tableName === 'SesionesTorneo' &&
        filters?.torneoId === 'serie-v2-resume' &&
        filters?.usuarioId === 'user-1'
      ) {
        return [activeSession];
      }
      return [];
    });
    roble.update.mockImplementation(async (_token, _tableName, _key, id, payload) => ({
      ...activeSession,
      _id: id,
      ...payload,
    }));

    const response = await service.iniciarSesionTorneo(
      'token',
      'serie-v2-resume',
      'user-1',
    );

    expect(response.resumed).toBe(true);
    expect(response.notice).toContain('0 puntos');
    expect(response.session.serieProgress?.boards?.[0]).toMatchObject({
      status: 'OMITIDO',
      score: 0,
    });
    expect(response.session.serieProgress?.boards?.[1]).toMatchObject({
      status: 'EN_CURSO',
    });
  });

  it('completes a serie v2 board and leaves the next board pending until the user confirms', async () => {
    const startedAt = new Date(Date.now() - 90 * 1000).toISOString();
    const torneo = {
      _id: 'serie-v2-advance',
      nombre: 'Serie ascendente',
      descripcion: 'Nueva configuracion',
      creadorId: 'creator-1',
      codigoAcceso: null,
      esPublico: true,
      estado: 'ACTIVO',
      tipo: 'SERIE',
      fechaInicio: '2026-05-06T10:00:00.000Z',
      fechaFin: '2099-05-08T18:00:00.000Z',
      recurrencia: 'NINGUNA',
      fechaCreacion: '2026-05-06T09:00:00.000Z',
      configuracion: {
        serieVersion: 2,
        numeroTableros: 6,
      },
    };
    const rules = await (service as any).getTournamentRules('token', torneo);
    const progress = (service as any).buildSerieV2SessionProgress(
      rules,
      startedAt,
    );
    const activeSession = {
      _id: 'session-advance',
      torneoId: 'serie-v2-advance',
      usuarioId: 'user-1',
      juegoId: 'sudoku',
      estado: 'INICIADA',
      seed: rules.seed,
      seedId: rules.seedId,
      intentoNumero: 1,
      fechaInicio: startedAt,
      fechaFin: null,
      tiempoTranscurrido: null,
      puntajeFinal: null,
      errores: null,
      pistasUsadas: null,
      serieProgress: progress,
    };

    roble.read.mockImplementation(async (_token, tableName, filters) => {
      const seedRows = readMockSudokuSeedRows(tableName, filters);
      if (seedRows) return seedRows;

      if (tableName === 'Torneos' && filters?._id === 'serie-v2-advance') {
        return [torneo];
      }
      if (
        tableName === 'SesionesTorneo' &&
        filters?._id === 'session-advance' &&
        filters?.torneoId === 'serie-v2-advance' &&
        filters?.usuarioId === 'user-1'
      ) {
        return [activeSession];
      }
      return [];
    });
    roble.update.mockImplementation(async (_token, _tableName, _key, id, payload) => ({
      ...activeSession,
      _id: id,
      ...payload,
    }));

    const board = generateSudokuSolution(rules.boards[0].seed);
    const response = await service.avanzarTableroSerieTorneo(
      'token',
      'serie-v2-advance',
      'session-advance',
      'user-1',
      {
        action: 'COMPLETE',
        board,
        errorCount: 0,
        hintsUsed: 0,
      },
    );

    expect(response.boardOutcome).toBe('COMPLETADO');
    expect(response.nextBoardStarted).toBe(false);
    expect(response.nextBoardNumber).toBe(2);
    expect(response.session.serieProgress?.boards?.[0]).toMatchObject({
      status: 'COMPLETADO',
    });
    expect(response.session.serieProgress?.boards?.[1]).toMatchObject({
      status: 'PENDIENTE',
    });
    expect(response.notice).toContain('Decide si quieres continuar');
  });

  it('pauses and resumes the current serie v2 board without consuming pause time', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-07T15:01:00.000Z'));

    try {
      const startedAt = '2026-05-07T15:00:00.000Z';
      const torneo = {
        _id: 'serie-v2-pause',
        nombre: 'Serie ascendente',
        descripcion: 'Nueva configuracion',
        creadorId: 'creator-1',
        codigoAcceso: null,
        esPublico: true,
        estado: 'ACTIVO',
        tipo: 'SERIE',
        fechaInicio: '2026-05-06T10:00:00.000Z',
        fechaFin: '2099-05-08T18:00:00.000Z',
        recurrencia: 'NINGUNA',
        fechaCreacion: '2026-05-06T09:00:00.000Z',
        configuracion: {
          serieVersion: 2,
          numeroTableros: 6,
        },
      };
      const rules = await (service as any).getTournamentRules('token', torneo);
      const progress = (service as any).buildSerieV2SessionProgress(
        rules,
        startedAt,
      );
      let storedSession = {
        _id: 'session-pause',
        torneoId: 'serie-v2-pause',
        usuarioId: 'user-1',
        juegoId: 'sudoku',
        estado: 'INICIADA',
        seed: rules.seed,
        seedId: rules.seedId,
        intentoNumero: 1,
        fechaInicio: startedAt,
        fechaFin: null,
        tiempoTranscurrido: null,
        puntajeFinal: null,
        errores: null,
        pistasUsadas: null,
        serieProgress: progress,
      };

      roble.read.mockImplementation(async (_token, tableName, filters) => {
        const seedRows = readMockSudokuSeedRows(tableName, filters);
        if (seedRows) return seedRows;

        if (tableName === 'Torneos' && filters?._id === 'serie-v2-pause') {
          return [torneo];
        }
        if (
          tableName === 'SesionesTorneo' &&
          filters?._id === 'session-pause' &&
          filters?.torneoId === 'serie-v2-pause' &&
          filters?.usuarioId === 'user-1'
        ) {
          return [storedSession];
        }
        return [];
      });
      roble.update.mockImplementation(async (_token, _tableName, _key, id, payload) => {
        storedSession = {
          ...storedSession,
          _id: String(id),
          ...payload,
        };
        return storedSession;
      });
      const pausedBoard = generateSudokuSolution(rules.boards[0].seed);
      const pausedNotes = Array.from({ length: 9 }, () =>
        Array.from({ length: 9 }, () => [] as number[]),
      );
      pausedNotes[0][1] = [1, 4];

      const pauseResponse = await service.avanzarTableroSerieTorneo(
        'token',
        'serie-v2-pause',
        'session-pause',
        'user-1',
        {
          action: 'PAUSE',
          board: pausedBoard,
          notes: pausedNotes,
          errorCount: 3,
          hintsUsed: 0,
        },
      );

      expect(pauseResponse.boardOutcome).toBe('PAUSADO');
      expect(pauseResponse.session.serieProgress?.boards?.[0]).toMatchObject({
        status: 'EN_CURSO',
        elapsedSeconds: 60,
        pausedAt: '2026-05-07T15:01:00.000Z',
        boardState: pausedBoard,
        notesState: pausedNotes,
        errorCount: 3,
        hintsUsed: 0,
      });

      jest.setSystemTime(new Date('2026-05-07T15:11:00.000Z'));

      const resumeResponse = await service.avanzarTableroSerieTorneo(
        'token',
        'serie-v2-pause',
        'session-pause',
        'user-1',
        {
          action: 'RESUME',
        },
      );

      expect(resumeResponse.boardOutcome).toBe('REANUDADO');
      expect(resumeResponse.session.serieProgress?.boards?.[0]).toMatchObject({
        status: 'EN_CURSO',
        elapsedSeconds: 60,
        pausedAt: null,
        startedAt: '2026-05-07T15:10:00.000Z',
        deadlineAt: '2026-05-07T19:10:00.000Z',
        errorCount: 3,
        hintsUsed: 0,
      });
    } finally {
      jest.useRealTimers();
    }
  });
});
