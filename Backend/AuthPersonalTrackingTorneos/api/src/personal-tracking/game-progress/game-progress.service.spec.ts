import { HttpException } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import { GameProgressService } from './game-progress.service';

describe('GameProgressService', () => {
  let service: GameProgressService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert' | 'update'>>;

  const validDto = {
    difficultyKey: 'medio',
    difficultyLabel: 'Intermedio',
    board: [[1]],
    puzzle: [[0]],
    solution: [[1]],
    notes: [[[]]],
    noteMode: false,
    highlightEnabled: true,
    paused: false,
    completed: false,
    seconds: 12,
    errorCount: 0,
    hintsUsed: 0,
    hintsRemaining: 3,
    hintLimit: 3,
    seed: 123,
    seedId: 'seed-1',
    statusMessage: '',
  };

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    };
    service = new GameProgressService(roble as unknown as RobleService);
  });

  it('returns the latest active Sudoku progress', async () => {
    roble.read.mockResolvedValue([
      { _id: 'old', estado: 'activa', ultimaActividadEn: '2026-05-13T10:00:00.000Z' },
      { _id: 'new', estado: 'activa', ultimaActividadEn: '2026-05-14T10:00:00.000Z' },
    ] as never);

    const result = await service.getActiveSudokuProgress('user-1', 'token');

    expect(result?._id).toBe('new');
  });

  it('updates an existing active progress snapshot', async () => {
    roble.read.mockResolvedValue([{ _id: 'progress-1', estado: 'activa' }] as never);

    const result = await service.upsertActiveSudokuProgress(
      'user-1',
      validDto,
      'token',
    );

    expect(roble.update).toHaveBeenCalledWith(
      'token',
      'PartidaSudokuActiva',
      '_id',
      'progress-1',
      expect.objectContaining({
        estado: 'activa',
        snapshot: expect.objectContaining({ difficultyKey: 'medio' }),
      }),
    );
    expect(result).toMatchObject({ _id: 'progress-1', estado: 'activa' });
  });

  it('rejects invalid snapshots before writing them', async () => {
    await expect(
      service.upsertActiveSudokuProgress(
        'user-1',
        { ...validDto, board: null as never },
        'token',
      ),
    ).rejects.toBeInstanceOf(HttpException);

    expect(roble.insert).not.toHaveBeenCalled();
  });

  it('returns updated false when there is no active progress to close', async () => {
    roble.read.mockResolvedValue([]);

    await expect(
      service.closeActiveSudokuProgress('user-1', 'descartada', 'token'),
    ).resolves.toEqual({ updated: false });
  });
});
