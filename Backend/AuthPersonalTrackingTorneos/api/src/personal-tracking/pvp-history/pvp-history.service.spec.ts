import { RobleService } from '../../roble/roble.service';
import { TorneosService } from '../../torneos/torneos.service';
import { PvpHistoryService } from './pvp-history.service';
import { SyncPvpHistoryDto } from './dto/sync-pvp-history.dto';

describe('PvpHistoryService', () => {
  let service: PvpHistoryService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert' | 'update'>>;
  let torneos: jest.Mocked<Pick<TorneosService, 'sincronizarResultadoBracketPvpDesdeMatch'>>;

  const dto: SyncPvpHistoryDto = {
    externalMatchId: 'match-1',
    seed: 123,
    difficultyKey: 'medio',
    mode: 'standalone',
    torneoId: null,
    status: 'FINISHED',
    winnerUserId: 'user-1',
    createdAt: '2026-05-14T10:00:00.000Z',
    startedAt: '2026-05-14T10:01:00.000Z',
    finishedAt: '2026-05-14T10:05:00.000Z',
    durationMs: 240000,
    endedReason: null,
    forfeitedByUserId: null,
    players: [
      {
        userId: 'user-1',
        slot: 1,
        result: 'winner',
        finalScore: 300,
        mistakes: 1,
        correctCells: 45,
        finished: true,
        finishedAt: '2026-05-14T10:05:00.000Z',
        durationMs: 240000,
        eloBefore: 1000,
        eloAfter: 1015,
      },
    ],
  };

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    };
    torneos = {
      sincronizarResultadoBracketPvpDesdeMatch: jest.fn(),
    };
    service = new PvpHistoryService(
      roble as unknown as RobleService,
      torneos as unknown as TorneosService,
    );
  });

  it('inserts a new match and its players', async () => {
    roble.read.mockResolvedValue([]);
    roble.insert
      .mockResolvedValueOnce({ inserted: [{ id: 77 }], skipped: [] } as never)
      .mockResolvedValueOnce({ inserted: [{ id: 88 }], skipped: [] } as never);

    const result = await service.syncSnapshot(dto, 'token');

    expect(roble.insert).toHaveBeenCalledWith(
      'token',
      'pvp_matches',
      [expect.objectContaining({ external_match_id: 'match-1', seed: 123 })],
    );
    expect(roble.insert).toHaveBeenCalledWith(
      'token',
      'pvp_match_players',
      [expect.objectContaining({ match_id: '77', user_id: 'user-1' })],
    );
    expect(result).toEqual({
      ok: true,
      externalMatchId: 'match-1',
      matchId: '77',
      playersSynced: 1,
    });
  });

  it('updates existing tournament matches and notifies Torneos when finished', async () => {
    roble.read.mockImplementation(async (_token, tableName) => {
      if (tableName === 'pvp_matches') return [{ id: 77 }] as never;
      if (tableName === 'pvp_match_players') return [{ id: 88 }] as never;
      return [];
    });

    const tournamentDto = {
      ...dto,
      mode: 'torneo' as const,
      torneoId: 'torneo-1',
    };

    await service.syncSnapshot(tournamentDto, 'token');

    expect(roble.update).toHaveBeenCalledWith(
      'token',
      'pvp_matches',
      'id',
      '77',
      expect.objectContaining({ torneo_id: 'torneo-1' }),
    );
    expect(torneos.sincronizarResultadoBracketPvpDesdeMatch).toHaveBeenCalledWith(
      'token',
      {
        externalMatchId: 'match-1',
        torneoId: 'torneo-1',
        status: 'FINISHED',
        winnerUserId: 'user-1',
      },
    );
  });
});
