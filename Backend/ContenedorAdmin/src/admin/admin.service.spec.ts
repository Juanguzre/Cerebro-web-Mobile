import { BadRequestException } from '@nestjs/common';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  let service: AdminService;

  beforeEach(() => {
    jest.restoreAllMocks();
    service = new AdminService();
  });

  it('creates official tournaments with sanitized SERIE configuration', async () => {
    const requestContenedor1 = jest
      .spyOn(service as any, 'requestContenedor1')
      .mockResolvedValue({ _id: 'torneo-1' });

    await expect(
      service.createTorneo('token', {
        nombre: 'Copa Admin',
        descripcion: 'Torneo desde admin',
        esPublico: true,
        tipo: 'SERIE',
        fechaInicio: '2026-05-14T10:00:00.000Z',
        fechaFin: '2026-05-15T10:00:00.000Z',
        recurrencia: 'DIARIA',
        configuracion: {
          numeroTableros: 18,
          dificultad: 'Experto',
        },
      }),
    ).resolves.toEqual({ _id: 'torneo-1' });

    expect(requestContenedor1).toHaveBeenCalledWith(
      'torneos',
      'POST',
      expect.objectContaining({
        nombre: 'Copa Admin',
        tipo: 'SERIE',
        recurrencia: 'DIARIA',
        configuracion: {
          serieVersion: 2,
          numeroTableros: 18,
          esOficial: true,
        },
      }),
      { accessToken: 'token' },
    );
  });

  it('rejects invalid tournament types before proxying the request', async () => {
    const requestContenedor1 = jest
      .spyOn(service as any, 'requestContenedor1')
      .mockResolvedValue({});

    await expect(
      service.createTorneo('token', {
        nombre: 'Copa Admin',
        descripcion: 'Torneo desde admin',
        esPublico: true,
        tipo: 'INVALIDO',
        fechaInicio: '2026-05-14T10:00:00.000Z',
        fechaFin: '2026-05-15T10:00:00.000Z',
      } as any),
    ).rejects.toThrow(BadRequestException);

    expect(requestContenedor1).not.toHaveBeenCalled();
  });

  it('patches tournament state with a default admin reason and invalidates cache', async () => {
    const requestContenedor1 = jest
      .spyOn(service as any, 'requestContenedor1')
      .mockResolvedValue({ estado: 'ACTIVO' });
    const invalidateSnapshotCache = jest.spyOn(
      service as any,
      'invalidateSnapshotCache',
    );

    await expect(
      service.patchTorneoEstado('token', 'torneo-1', { estado: 'ACTIVO' }),
    ).resolves.toEqual({ estado: 'ACTIVO' });

    expect(requestContenedor1).toHaveBeenCalledWith(
      'torneos/torneo-1/estado',
      'PATCH',
      {
        estado: 'ACTIVO',
        razon: 'Actualizado desde modulo admin',
      },
      { accessToken: 'token' },
    );
    expect(invalidateSnapshotCache).toHaveBeenCalled();
  });

  it('unwraps tournament participant, ranking and diagnostic responses from Contenedor1', async () => {
    const requestContenedor1 = jest
      .spyOn(service as any, 'requestContenedor1')
      .mockResolvedValueOnce({ data: [{ usuarioId: 'user-1' }] })
      .mockResolvedValueOnce({ data: [{ puntaje: 300 }] })
      .mockResolvedValueOnce({ data: { resumen: { sesiones: 2 } } });

    await expect(
      service.getTorneoParticipantes('token', 'torneo-1'),
    ).resolves.toEqual([{ usuarioId: 'user-1' }]);
    await expect(service.getTorneoRanking('token', 'torneo-1')).resolves.toEqual([
      { puntaje: 300 },
    ]);
    await expect(
      service.getTorneoSesionesDiagnostico('token', 'torneo-1'),
    ).resolves.toEqual({ resumen: { sesiones: 2 } });

    expect(requestContenedor1).toHaveBeenNthCalledWith(
      1,
      'torneos/torneo-1/participantes',
      'GET',
      undefined,
      { accessToken: 'token' },
    );
  });

  it('builds dashboard snapshots with optional tournament data', async () => {
    jest.spyOn(service, 'buildOverview').mockResolvedValue({ totalUsers: 2 } as any);
    jest.spyOn(service, 'getTotalUsers').mockResolvedValue({ totalUsers: 2 } as any);
    jest.spyOn(service, 'getGamesByUser').mockResolvedValue({ data: [] } as any);
    jest
      .spyOn(service, 'getUsersTimeSeries')
      .mockResolvedValue({ data: [] } as any);
    jest
      .spyOn(service, 'getAverageTimeByDifficulty')
      .mockResolvedValue({ data: [] } as any);
    const getTorneos = jest
      .spyOn(service, 'getTorneos')
      .mockResolvedValue([{ _id: 'torneo-1' }] as any);

    await expect(
      service.getDashboardSnapshot('token', undefined, undefined, false),
    ).resolves.toMatchObject({
      overview: { totalUsers: 2 },
      source: 'contenedor1-contenedor2',
    });
    expect(getTorneos).not.toHaveBeenCalled();

    await expect(
      service.getDashboardSnapshot('token', undefined, undefined, true),
    ).resolves.toMatchObject({
      torneos: {
        data: [{ _id: 'torneo-1' }],
        count: 1,
      },
    });
  });
});
