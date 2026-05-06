import { NotFoundException } from '@nestjs/common';
import { RobleService } from 'src/roble/roble.service';
import { TorneosService } from './torneos.service';

describe('TorneosService', () => {
  let service: TorneosService;
  let roble: jest.Mocked<
    Pick<RobleService, 'read' | 'readWithPublicToken' | 'listAuthUsers'>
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
    fechaInicio: '2026-05-07T15:00:00.000Z',
    fechaFin: '2026-05-07T17:00:00.000Z',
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

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      readWithPublicToken: jest.fn(),
      listAuthUsers: jest.fn().mockResolvedValue([]),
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
});
