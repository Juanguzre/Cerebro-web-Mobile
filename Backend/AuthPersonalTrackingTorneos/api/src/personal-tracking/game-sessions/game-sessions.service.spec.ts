import { HttpException } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import { GameStatsService } from '../game-stats/game-stats.service';
import { GameSessionsService } from './game-sessions.service';

describe('GameSessionsService', () => {
  let service: GameSessionsService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert' | 'update'>>;
  let stats: jest.Mocked<Pick<GameStatsService, 'createIfNotExists'>>;

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    };
    stats = {
      createIfNotExists: jest.fn(),
    };
    service = new GameSessionsService(
      roble as unknown as RobleService,
      stats as unknown as GameStatsService,
    );
  });

  it('returns a random Sudoku seed by difficulty', async () => {
    jest.spyOn(Math, 'random').mockReturnValueOnce(0);
    roble.read.mockResolvedValue([
      { id: 'seed-1', seed: 123, dificultad: 'Intermedio', huecos: 40 },
    ] as never);

    await expect(
      service.getRandomSudokuSeedByDifficulty('Intermedio', 'token'),
    ).resolves.toEqual({
      seed: '123',
      seedId: 'seed-1',
      huecos: 40,
      dificultad: 'Intermedio',
    });

    jest.spyOn(Math, 'random').mockRestore();
  });

  it('rejects seed requests without difficulty', async () => {
    await expect(
      service.getRandomSudokuSeedByDifficulty('', 'token'),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('returns the latest valid session while excluding requested ids', async () => {
    roble.read.mockResolvedValue([
      { _id: 'skip', jugadoEn: '2026-05-14T11:00:00.000Z' },
      { _id: 'latest', jugadoEn: '2026-05-14T10:00:00.000Z' },
      { _id: 'invalid', jugadoEn: 'not-a-date' },
    ] as never);

    const result = await service.getLatestSession(
      'user-1',
      'sudoku',
      'token',
      'skip',
    );

    expect(result?._id).toBe('latest');
  });

  it('creates a session and updates game stats after the match', async () => {
    roble.read.mockResolvedValue([{ id: 'seed-row-1', seed: 123 }] as never);
    roble.insert.mockResolvedValue({
      inserted: [{ _id: 'session-1', usuarioID: 'user-1' }],
      skipped: [],
    } as never);
    stats.createIfNotExists.mockResolvedValue({
      _id: 'stat-1',
      usuarioId: 'user-1',
      juegoId: 'pvp',
      elo: 1000,
      partidasJugadas: 0,
      victorias: 0,
      derrotas: 0,
      empates: 0,
      ligaId: null,
    });

    const result = await service.createSession(
      'user-1',
      'pvp',
      100,
      'victoria',
      15,
      45.9,
      undefined,
      123,
      'token',
    );

    expect(roble.insert).toHaveBeenCalledWith(
      'token',
      'SesionJuego',
      [
        expect.objectContaining({
          usuarioID: 'user-1',
          juegoId: 'pvp',
          tiempo: 45,
          idseed: 'seed-row-1',
        }),
      ],
    );
    expect(roble.update).toHaveBeenCalledWith(
      'token',
      'EstadisticasJuegoUsuario',
      '_id',
      'stat-1',
      expect.objectContaining({
        partidasJugadas: 1,
        victorias: 1,
        elo: 1015,
      }),
    );
    expect(result._id).toBe('session-1');
  });
});
