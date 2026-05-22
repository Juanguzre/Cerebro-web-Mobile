import { RobleService } from '../roble/roble.service';
import { RankingService } from './ranking.service';

describe('RankingService', () => {
  let service: RankingService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert'>>;

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
    };

    service = new RankingService(roble as unknown as RobleService);
  });

  it('returns the latest ranking for a user when one already exists', async () => {
    roble.read.mockResolvedValue([
      {
        _id: 'old',
        usuarioId: 'user-1',
        elo: 980,
        victorias: 1,
        derrotas: 3,
        fechaActualizacion: '2026-05-20T10:00:00.000Z',
      },
      {
        _id: 'latest',
        usuarioId: 'user-1',
        elo: 1040,
        victorias: 4,
        derrotas: 3,
        fechaActualizacion: '2026-05-21T10:00:00.000Z',
      },
    ] as never);

    await expect(service.getOrCreateRanking('user-1', 'token')).resolves.toEqual(
      expect.objectContaining({
        _id: 'latest',
        usuarioId: 'user-1',
        elo: 1040,
      }),
    );
    expect(roble.insert).not.toHaveBeenCalled();
  });

  it('creates a default ranking when the user does not have one yet', async () => {
    roble.read.mockResolvedValue([]);
    roble.insert.mockResolvedValue({
      inserted: [
        {
          _id: 'rank-1',
          usuarioId: 'user-1',
          elo: 1000,
          victorias: 0,
          derrotas: 0,
          fechaActualizacion: '2026-05-21T10:00:00.000Z',
        },
      ],
      skipped: [],
    } as never);

    const result = await service.getOrCreateRanking('user-1', 'token');

    expect(roble.insert).toHaveBeenCalledWith('token', 'RankingPvP', [
      expect.objectContaining({
        usuarioId: 'user-1',
        elo: 1000,
        victorias: 0,
        derrotas: 0,
      }),
    ]);
    expect(result._id).toBe('rank-1');
  });

  it('updates winner and loser elo with new historical ranking entries', async () => {
    roble.read.mockResolvedValue([
      {
        _id: 'winner-old',
        usuarioId: 'winner',
        elo: 1000,
        victorias: 2,
        derrotas: 1,
        fechaActualizacion: '2026-05-21T09:00:00.000Z',
      },
      {
        _id: 'loser-old',
        usuarioId: 'loser',
        elo: 1000,
        victorias: 1,
        derrotas: 2,
        fechaActualizacion: '2026-05-21T09:00:00.000Z',
      },
    ] as never);
    roble.insert.mockResolvedValue({ inserted: [], skipped: [] } as never);

    const result = await service.updateElo('winner', 'loser', 'token');

    expect(result).toEqual({
      ganador: { usuarioId: 'winner', nuevoElo: 1016 },
      perdedor: { usuarioId: 'loser', nuevoElo: 984 },
    });
    expect(roble.insert).toHaveBeenNthCalledWith(1, 'token', 'RankingPvP', [
      expect.objectContaining({
        usuarioId: 'winner',
        elo: 1016,
        victorias: 3,
        derrotas: 1,
      }),
    ]);
    expect(roble.insert).toHaveBeenNthCalledWith(2, 'token', 'RankingPvP', [
      expect.objectContaining({
        usuarioId: 'loser',
        elo: 984,
        victorias: 1,
        derrotas: 3,
      }),
    ]);
  });

  it('returns a top 20 ranking using only the latest record per player', async () => {
    const historicalRecords = Array.from({ length: 21 }, (_, index) => ({
      _id: `rank-${index}`,
      usuarioId: `user-${index}`,
      elo: 1000 + index,
      victorias: index,
      derrotas: 0,
      fechaActualizacion: `2026-05-${String((index % 9) + 1).padStart(2, '0')}T10:00:00.000Z`,
    }));

    roble.read.mockResolvedValue([
      {
        _id: 'user-5-old',
        usuarioId: 'user-5',
        elo: 900,
        victorias: 1,
        derrotas: 4,
        fechaActualizacion: '2026-05-01T10:00:00.000Z',
      },
      {
        _id: 'user-5-new',
        usuarioId: 'user-5',
        elo: 1205,
        victorias: 6,
        derrotas: 4,
        fechaActualizacion: '2026-05-21T10:00:00.000Z',
      },
      ...historicalRecords,
    ] as never);

    const result = await service.getTop20('token');

    expect(result).toHaveLength(20);
    expect(result[0]).toMatchObject({ usuarioId: 'user-5', elo: 1205 });
    expect(result.some((entry) => entry.elo === 900)).toBe(false);
    expect(result[result.length - 1].elo).toBeGreaterThanOrEqual(1001);
  });

  it('reuses getOrCreateRanking for my ranking requests', async () => {
    const getOrCreateRanking = jest
      .spyOn(service, 'getOrCreateRanking')
      .mockResolvedValue({
        _id: 'rank-me',
        usuarioId: 'user-1',
        elo: 1100,
        victorias: 8,
        derrotas: 2,
        fechaActualizacion: '2026-05-21T10:00:00.000Z',
      });

    await expect(service.getMyRanking('user-1', 'token')).resolves.toEqual(
      expect.objectContaining({ _id: 'rank-me', elo: 1100 }),
    );
    expect(getOrCreateRanking).toHaveBeenCalledWith('user-1', 'token');
  });
});
