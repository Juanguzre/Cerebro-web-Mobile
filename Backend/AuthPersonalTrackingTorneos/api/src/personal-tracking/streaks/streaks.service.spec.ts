import { HttpException } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import { StreaksService } from './streaks.service';

describe('StreaksService', () => {
  let service: StreaksService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'update'>>;

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      update: jest.fn(),
    };
    service = new StreaksService(roble as unknown as RobleService);
  });

  it('increases the streak when the latest sessions are from different days', async () => {
    roble.read.mockImplementation(async (_token, tableName) => {
      if (tableName === 'Perfil') {
        return [{ usuarioId: 'user-1', rachaActual: 2, rachaMaxima: 2 }] as never;
      }
      if (tableName === 'SesionJuego') {
        return [
          { jugadoEn: '2026-05-14T10:00:00.000Z' },
          { jugadoEn: '2026-05-13T10:00:00.000Z' },
        ] as never;
      }
      return [];
    });
    roble.update.mockResolvedValue({ rachaActual: 3, rachaMaxima: 3 } as never);

    const result = await service.increaseStreak('user-1', 'token');

    expect(result).toEqual({
      message: 'Racha aumentada correctamente',
      rachaActual: 3,
      rachaMaxima: 3,
    });
  });

  it('does not increase more than once on the same day', async () => {
    roble.read.mockImplementation(async (_token, tableName) => {
      if (tableName === 'Perfil') {
        return [{ usuarioId: 'user-1', rachaActual: 2, rachaMaxima: 4 }] as never;
      }
      if (tableName === 'SesionJuego') {
        return [
          { jugadoEn: '2026-05-14T11:00:00.000Z' },
          { jugadoEn: '2026-05-14T10:00:00.000Z' },
        ] as never;
      }
      return [];
    });

    const result = await service.increaseStreak('user-1', 'token');

    expect(result.message).toBe('La racha no aumenta mas de una vez por dia');
    expect(roble.update).not.toHaveBeenCalled();
  });

  it('rejects using a saver when none are available', async () => {
    roble.read.mockResolvedValue([{ usuarioId: 'user-1', salvadoresRacha: 0 }] as never);

    await expect(service.useSaver('user-1', 'token')).rejects.toBeInstanceOf(
      HttpException,
    );
  });
});
