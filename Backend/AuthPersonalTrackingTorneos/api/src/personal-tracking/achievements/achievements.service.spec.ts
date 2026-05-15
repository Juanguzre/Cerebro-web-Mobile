import { HttpException } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import { AchievementsService } from './achievements.service';

describe('AchievementsService', () => {
  let service: AchievementsService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert'>>;

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
    };
    service = new AchievementsService(roble as unknown as RobleService);
  });

  it('returns an existing user achievement instead of inserting duplicates', async () => {
    roble.read.mockResolvedValueOnce([{ usuarioId: 'user-1', logroId: 'logro-1' }] as never);

    const result = await service.unlockAchievement('user-1', 'logro-1', 'token');

    expect(result).toEqual({ usuarioId: 'user-1', logroId: 'logro-1' });
    expect(roble.insert).not.toHaveBeenCalled();
  });

  it('inserts a new user achievement when it does not exist', async () => {
    roble.read.mockResolvedValueOnce([]);
    roble.insert.mockResolvedValue({
      inserted: [{ usuarioId: 'user-1', logroId: 'logro-1' }],
      skipped: [],
    } as never);

    const result = await service.unlockAchievement('user-1', ' logro-1 ', 'token');

    expect(roble.insert).toHaveBeenCalledWith(
      'token',
      'LogroUsuario',
      [expect.objectContaining({ usuarioId: 'user-1', logroId: 'logro-1' })],
    );
    expect(result).toEqual({ usuarioId: 'user-1', logroId: 'logro-1' });
  });

  it('rejects empty achievement ids', async () => {
    await expect(service.unlockAchievement('user-1', ' ', 'token')).rejects.toBeInstanceOf(
      HttpException,
    );
  });
});
