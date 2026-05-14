import { RobleService } from '../../roble/roble.service';
import { GameStatsService } from './game-stats.service';

describe('GameStatsService', () => {
  let service: GameStatsService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert' | 'update'>>;

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    };
    service = new GameStatsService(roble as unknown as RobleService);
  });

  it('normalizes stored stats when reading them', async () => {
    roble.read.mockResolvedValue([
      {
        _id: 'stat-1',
        usuarioId: 'user-1',
        juegoId: 'sudoku',
        elo: '1000',
        partidasJugadas: '3',
        victorias: '2',
        derrotas: '1',
        empates: '0',
      },
    ] as never);

    const result = await service.getStats('user-1', 'sudoku', 'token');

    expect(result).toMatchObject({
      elo: 1000,
      partidasJugadas: 3,
      victorias: 2,
      derrotas: 1,
      empates: 0,
    });
  });

  it('creates stats with default values when they do not exist', async () => {
    roble.read.mockResolvedValue([]);
    roble.insert.mockResolvedValue({
      inserted: [
        {
          _id: 'stat-1',
          usuarioId: 'user-1',
          juegoId: 'sudoku',
          elo: 1000,
          partidasJugadas: 0,
          victorias: 0,
          derrotas: 0,
          empates: 0,
          ligaId: null,
        },
      ],
      skipped: [],
    } as never);

    const result = await service.createIfNotExists('user-1', 'sudoku', 'token');

    expect(roble.insert).toHaveBeenCalledWith(
      'token',
      'EstadisticasJuegoUsuario',
      [expect.objectContaining({ elo: 1000, partidasJugadas: 0 })],
    );
    expect(result._id).toBe('stat-1');
  });

  it('records completed matches by incrementing played games, ELO and result counters', async () => {
    jest.spyOn(service, 'createIfNotExists').mockResolvedValue({
      _id: 'stat-1',
      usuarioId: 'user-1',
      juegoId: 'pvp',
      elo: 1000,
      partidasJugadas: 2,
      victorias: 1,
      derrotas: 1,
      empates: 0,
      ligaId: null,
    });
    roble.update.mockResolvedValue({
      _id: 'stat-1',
      elo: 1015,
      partidasJugadas: 3,
      victorias: 2,
    } as never);

    await service.recordCompletedMatch(
      'user-1',
      { juegoId: 'pvp', puntaje: 10, resultado: 'victoria', cambioElo: 15 },
      'token',
    );

    expect(roble.update).toHaveBeenCalledWith(
      'token',
      'EstadisticasJuegoUsuario',
      '_id',
      'stat-1',
      {
        partidasJugadas: 3,
        elo: 1015,
        victorias: 2,
      },
    );
  });

  it('sums total played games for matching game names', async () => {
    roble.read.mockImplementation(async (_token, tableName) => {
      if (tableName === 'Juego') {
        return [
          { _id: 'sudoku-1', nombre: 'Sudoku clasico' },
          { _id: 'pvp-1', nombre: 'PvP' },
        ] as never;
      }
      if (tableName === 'EstadisticasJuegoUsuario') {
        return [
          { juegoId: 'sudoku-1', partidasJugadas: 3 },
          { juegoId: 'pvp-1', partidasJugadas: 5 },
        ] as never;
      }
      return [];
    });

    await expect(service.getTotalPlayedByGame('sudoku', 'token')).resolves.toBe(3);
  });
});
