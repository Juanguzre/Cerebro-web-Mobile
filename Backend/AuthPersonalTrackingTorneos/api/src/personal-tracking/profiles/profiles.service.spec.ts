import { HttpException } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import { TitlesService } from '../tittles/tittles.service';
import { ProfilesService } from './profiles.service';

describe('ProfilesService', () => {
  let service: ProfilesService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert' | 'update'>>;
  let titles: jest.Mocked<Pick<TitlesService, 'getById'>>;

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    };
    titles = {
      getById: jest.fn().mockResolvedValue(null),
    };
    service = new ProfilesService(
      roble as unknown as RobleService,
      titles as unknown as TitlesService,
    );
  });

  it('normalizes profile numbers and hydrates active title text', async () => {
    roble.read.mockResolvedValue([
      {
        usuarioId: 'user-1',
        nivel: '3',
        experiencia: '40',
        rachaActual: '2',
        rachaMaxima: '5',
        salvadoresRacha: '1',
        tituloActivo: 'title-1',
      },
    ] as never);
    titles.getById.mockResolvedValue({ _id: 'title-1', nombre: 'Maestro' } as never);

    const result = await service.getProfile('user-1', 'token');

    expect(result).toMatchObject({
      nivel: 3,
      experiencia: 40,
      rachaActual: 2,
      rachaMaxima: 5,
      salvadoresRacha: 1,
      tituloActivoTexto: 'Maestro',
    });
  });

  it('creates a profile with normalized defaults for new users', async () => {
    roble.read.mockResolvedValue([]);
    roble.insert.mockResolvedValue({
      inserted: [
        {
          usuarioId: 'user-1',
          nombre: 'Alice',
          correo: 'alice@example.com',
          nivel: 1,
          experiencia: 0,
          rachaActual: 0,
          rachaMaxima: 0,
          salvadoresRacha: 0,
          tituloActivo: null,
        },
      ],
      skipped: [],
    } as never);

    const result = await service.createProfile(
      { nombre: ' Alice ', correo: 'ALICE@EXAMPLE.COM' },
      'token',
      'user-1',
    );

    expect(roble.insert).toHaveBeenCalledWith(
      'token',
      'Perfil',
      [
        expect.objectContaining({
          nombre: 'Alice',
          correo: 'alice@example.com',
          nivel: 1,
          experiencia: 0,
        }),
      ],
    );
    expect(result.usuarioId).toBe('user-1');
  });

  it('retries profile creation without correo when ROBLE rejects the column', async () => {
    roble.read.mockResolvedValue([]);
    roble.insert
      .mockResolvedValueOnce({
        inserted: [],
        skipped: [{ index: 0, reason: 'columnas invalidas: correo' }],
      } as never)
      .mockResolvedValueOnce({
        inserted: [{ usuarioId: 'user-1', nombre: 'Alice', nivel: 1 }],
        skipped: [],
      } as never);

    await service.createProfile(
      { nombre: 'Alice', correo: 'alice@example.com' },
      'token',
      'user-1',
    );

    expect(roble.insert).toHaveBeenNthCalledWith(
      2,
      'token',
      'Perfil',
      [expect.not.objectContaining({ correo: expect.anything() })],
    );
  });

  it('adds experience and levels up when the threshold is reached', async () => {
    roble.read.mockResolvedValue([
      {
        usuarioId: 'user-1',
        nivel: 1,
        experiencia: 90,
        rachaActual: 0,
        rachaMaxima: 0,
        salvadoresRacha: 0,
        tituloActivo: null,
      },
    ] as never);
    roble.update.mockResolvedValue({
      usuarioId: 'user-1',
      nivel: 2,
      experiencia: 10,
      rachaActual: 0,
      rachaMaxima: 0,
      salvadoresRacha: 0,
    } as never);

    const result = await service.addExperience('user-1', 20, 'token');

    expect(roble.update).toHaveBeenCalledWith(
      'token',
      'Perfil',
      'usuarioId',
      'user-1',
      { nivel: 2, experiencia: 10 },
    );
    expect(result).toMatchObject({ nivel: 2, experiencia: 10 });
  });

  it('rejects invalid user ids', async () => {
    await expect(service.getProfile('', 'token')).rejects.toBeInstanceOf(
      HttpException,
    );
  });
});
