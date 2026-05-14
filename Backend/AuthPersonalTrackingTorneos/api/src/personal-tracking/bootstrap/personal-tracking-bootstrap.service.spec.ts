import { HttpException } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import { PersonalTrackingBootstrapService } from './personal-tracking-bootstrap.service';

describe('PersonalTrackingBootstrapService', () => {
  let service: PersonalTrackingBootstrapService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert' | 'update'>>;

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    };
    service = new PersonalTrackingBootstrapService(
      roble as unknown as RobleService,
    );
  });

  it('rejects invalid user ids before touching ROBLE', async () => {
    await expect(
      service.ensureInitialized('token', 'undefined', 'Alice', 'a@example.com'),
    ).rejects.toBeInstanceOf(HttpException);

    expect(roble.read).not.toHaveBeenCalled();
  });

  it('creates a base profile and missing game stats for new users', async () => {
    roble.read.mockImplementation(async (_token, tableName) => {
      if (tableName === 'Perfil') return [];
      if (tableName === 'Juego') {
        return [{ _id: 'sudoku' }, { _id: 'pvp' }] as never;
      }
      if (tableName === 'EstadisticasJuegoUsuario') return [];
      return [];
    });
    roble.insert.mockResolvedValue({ inserted: [], skipped: [] } as never);

    await service.ensureInitialized(
      'token',
      'user-1',
      ' Alice ',
      'ALICE@EXAMPLE.COM',
    );

    expect(roble.insert).toHaveBeenCalledWith(
      'token',
      'Perfil',
      [
        expect.objectContaining({
          usuarioId: 'user-1',
          nombre: 'Alice',
          correo: 'alice@example.com',
          nivel: 1,
          experiencia: 0,
        }),
      ],
    );
    expect(roble.insert).toHaveBeenCalledWith(
      'token',
      'EstadisticasJuegoUsuario',
      [
        expect.objectContaining({ usuarioId: 'user-1', juegoId: 'sudoku' }),
        expect.objectContaining({ usuarioId: 'user-1', juegoId: 'pvp' }),
      ],
    );
  });

  it('hydrates weak existing names and does not duplicate existing stats', async () => {
    roble.read.mockImplementation(async (_token, tableName) => {
      if (tableName === 'Perfil') {
        return [
          {
            _id: 'perfil-1',
            usuarioId: 'user-1',
            nombre: 'alice',
            correo: 'alice@example.com',
          },
        ] as never;
      }
      if (tableName === 'Juego') return [{ _id: 'sudoku' }] as never;
      if (tableName === 'EstadisticasJuegoUsuario') {
        return [{ usuarioId: 'user-1', juegoId: 'sudoku' }] as never;
      }
      return [];
    });

    await service.ensureInitialized(
      'token',
      'user-1',
      'Alice Smith',
      'alice@example.com',
    );

    expect(roble.update).toHaveBeenCalledWith(
      'token',
      'Perfil',
      '_id',
      'perfil-1',
      { nombre: 'Alice Smith' },
    );
    expect(roble.insert).not.toHaveBeenCalledWith(
      'token',
      'EstadisticasJuegoUsuario',
      expect.any(Array),
    );
  });
});
