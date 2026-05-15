import { HttpException } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import { TitlesService } from './tittles.service';

describe('TitlesService', () => {
  let service: TitlesService;
  let roble: jest.Mocked<Pick<RobleService, 'read' | 'insert' | 'update'>>;

  beforeEach(() => {
    roble = {
      read: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
    };
    service = new TitlesService(roble as unknown as RobleService);
  });

  it('lists all titles from ROBLE', async () => {
    roble.read.mockResolvedValue([{ _id: 'title-1', nombre: 'Maestro' }] as never);

    await expect(service.getAll('token')).resolves.toEqual([
      { _id: 'title-1', nombre: 'Maestro' },
    ]);
    expect(roble.read).toHaveBeenCalledWith('token', 'Titulo');
  });

  it('returns null when a title id does not exist', async () => {
    roble.read.mockResolvedValue([]);

    await expect(service.getById('token', 'missing')).resolves.toBeNull();
  });

  it('creates a title and returns the inserted row', async () => {
    roble.insert.mockResolvedValue({
      inserted: [{ _id: 'title-1', nombre: 'Maestro' }],
      skipped: [],
    } as never);

    const result = await service.create('token', {
      nombre: 'Maestro',
      descripcion: 'Gana partidas',
      rareza: 'epico',
    });

    expect(result).toEqual({ _id: 'title-1', nombre: 'Maestro' });
  });

  it('wraps ROBLE failures in an HttpException', async () => {
    roble.read.mockRejectedValue(new Error('ROBLE down'));

    await expect(service.getAll('token')).rejects.toBeInstanceOf(HttpException);
  });
});
