import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PersonalTrackingBootstrapService } from '../src/personal-tracking/bootstrap/personal-tracking-bootstrap.service';
import { RobleAuthGuard } from '../src/common/guards/roble-auth.guard';
import { TorneosController } from '../src/torneos/torneos.controller';
import { TorneosService } from '../src/torneos/torneos.service';

class TestRobleAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    req.accessToken = 'token-test';
    req.robleUser = {
      sub: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      role: 'player',
    };
    return true;
  }
}

describe('TorneosController (e2e)', () => {
  let app: INestApplication;
  const torneosService = {
    listarTorneosPublicos: jest.fn(),
    obtenerTorneoDetallePublico: jest.fn(),
    listarParticipantesPublico: jest.fn(),
    obtenerRankingPublico: jest.fn(),
    obtenerBracketPvpPublico: jest.fn(),
    listarTorneos: jest.fn(),
    resolverTorneoPrivadoPorCodigo: jest.fn(),
    obtenerResultadosPorUsuario: jest.fn(),
    listarHistorialParticipacion: jest.fn(),
    obtenerTorneoDetalle: jest.fn(),
    crearTorneo: jest.fn(),
    editarTorneo: jest.fn(),
    cancelarTorneo: jest.fn(),
    unirseATorneo: jest.fn(),
    iniciarSesionTorneo: jest.fn(),
    finalizarSesionTorneo: jest.fn(),
    avanzarTableroSerieTorneo: jest.fn(),
    listarParticipantes: jest.fn(),
    registrarResultado: jest.fn(),
    obtenerRanking: jest.fn(),
    obtenerBracketPvp: jest.fn(),
    abrirCrucePvpActual: jest.fn(),
    actualizarEstadoTorneo: jest.fn(),
    diagnosticarSesionesTorneo: jest.fn(),
  };
  const bootstrapService = {
    ensureInitialized: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TorneosController],
      providers: [
        {
          provide: TorneosService,
          useValue: torneosService,
        },
        {
          provide: PersonalTrackingBootstrapService,
          useValue: bootstrapService,
        },
      ],
    })
      .overrideGuard(RobleAuthGuard)
      .useClass(TestRobleAuthGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
      }),
    );
    await app.init();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('returns public tournaments without authentication', async () => {
    torneosService.listarTorneosPublicos.mockResolvedValue([
      { _id: 'torneo-publico' },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/torneos/public')
      .expect(200);

    expect(response.body).toEqual([{ _id: 'torneo-publico' }]);
    expect(bootstrapService.ensureInitialized).not.toHaveBeenCalled();
  });

  it('returns public tournament detail without authentication', async () => {
    torneosService.obtenerTorneoDetallePublico.mockResolvedValue({
      _id: 'torneo-publico',
      nombre: 'Serie abierta',
    });

    const response = await request(app.getHttpServer())
      .get('/api/torneos/public/torneo-publico')
      .expect(200);

    expect(response.body).toEqual({
      _id: 'torneo-publico',
      nombre: 'Serie abierta',
    });
    expect(bootstrapService.ensureInitialized).not.toHaveBeenCalled();
  });

  it('returns public ranking without authentication', async () => {
    torneosService.obtenerRankingPublico.mockResolvedValue([
      { usuarioId: 'user-1', puntaje: 100 },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/torneos/public/torneo-publico/ranking')
      .expect(200);

    expect(response.body).toEqual([{ usuarioId: 'user-1', puntaje: 100 }]);
    expect(bootstrapService.ensureInitialized).not.toHaveBeenCalled();
  });

  it('returns public participants without authentication', async () => {
    torneosService.listarParticipantesPublico.mockResolvedValue([
      { usuarioId: 'user-1', nombre: 'Alice' },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/torneos/public/torneo-publico/participantes')
      .expect(200);

    expect(torneosService.listarParticipantesPublico).toHaveBeenCalledWith(
      'torneo-publico',
    );
    expect(response.body).toEqual([{ usuarioId: 'user-1', nombre: 'Alice' }]);
    expect(bootstrapService.ensureInitialized).not.toHaveBeenCalled();
  });

  it('returns the public PvP bracket without authentication', async () => {
    torneosService.obtenerBracketPvpPublico.mockResolvedValue({
      torneoId: 'torneo-pvp',
      rounds: [],
    });

    const response = await request(app.getHttpServer())
      .get('/api/torneos/public/torneo-pvp/bracket')
      .expect(200);

    expect(torneosService.obtenerBracketPvpPublico).toHaveBeenCalledWith(
      'torneo-pvp',
    );
    expect(response.body).toEqual({ torneoId: 'torneo-pvp', rounds: [] });
    expect(bootstrapService.ensureInitialized).not.toHaveBeenCalled();
  });

  it('lists authenticated tournaments and bootstraps the current user', async () => {
    torneosService.listarTorneos.mockResolvedValue([{ _id: 'torneo-1' }]);

    const response = await request(app.getHttpServer())
      .get('/api/torneos')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(bootstrapService.ensureInitialized).toHaveBeenCalledWith(
      'token-test',
      'user-1',
      'Alice',
      'alice@example.com',
    );
    expect(torneosService.listarTorneos).toHaveBeenCalledWith(
      'token-test',
      'user-1',
      'player',
    );
    expect(response.body).toEqual([{ _id: 'torneo-1' }]);
  });

  it('resolves private tournaments by access code for authenticated users', async () => {
    torneosService.resolverTorneoPrivadoPorCodigo.mockResolvedValue({
      _id: 'torneo-privado',
    });

    const response = await request(app.getHttpServer())
      .post('/api/torneos/resolver-codigo')
      .set('Authorization', 'Bearer token-test')
      .send({ codigoAcceso: 'ABC123' })
      .expect(201);

    expect(torneosService.resolverTorneoPrivadoPorCodigo).toHaveBeenCalledWith(
      'token-test',
      'ABC123',
      'user-1',
      'player',
    );
    expect(response.body).toEqual({ _id: 'torneo-privado' });
  });

  it('rejects invalid tournament creation payloads', async () => {
    await request(app.getHttpServer())
      .post('/api/torneos')
      .set('Authorization', 'Bearer token-test')
      .send({
        descripcion: 'Sin nombre',
      })
      .expect(400);

    expect(torneosService.crearTorneo).not.toHaveBeenCalled();
  });

  it('creates tournaments with a valid payload and bootstraps the current user', async () => {
    torneosService.crearTorneo.mockResolvedValue({ _id: 'torneo-1' });

    const payload = {
      nombre: 'Serie de prueba',
      descripcion: 'Torneo de integracion',
      esPublico: true,
      tipo: 'SERIE',
      fechaInicio: '2026-03-28T14:00:00.000Z',
      fechaFin: '2026-03-29T14:00:00.000Z',
      recurrencia: 'NINGUNA',
      configuracion: {
        duracionMaximaMin: 20,
        dificultad: 'Intermedio',
        numeroTableros: 3,
      },
    };

    const response = await request(app.getHttpServer())
      .post('/api/torneos')
      .set('Authorization', 'Bearer token-test')
      .send(payload)
      .expect(201);

    expect(bootstrapService.ensureInitialized).toHaveBeenCalledWith(
      'token-test',
      'user-1',
      'Alice',
      'alice@example.com',
    );
    expect(torneosService.crearTorneo).toHaveBeenCalledWith(
      'token-test',
      'user-1',
      expect.objectContaining(payload),
    );
    expect(response.body).toEqual({ _id: 'torneo-1' });
  });

  it('joins a tournament with an access code and bootstraps the current user', async () => {
    torneosService.unirseATorneo.mockResolvedValue({ ok: true });

    const response = await request(app.getHttpServer())
      .post('/api/torneos/torneo-1/unirse')
      .set('Authorization', 'Bearer token-test')
      .send({
        codigoAcceso: 'ABC123',
      })
      .expect(201);

    expect(bootstrapService.ensureInitialized).toHaveBeenCalledWith(
      'token-test',
      'user-1',
      'Alice',
      'alice@example.com',
    );
    expect(torneosService.unirseATorneo).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      'ABC123',
    );
    expect(response.body).toEqual({ ok: true });
  });

  it('rejects invalid state transitions before reaching the service', async () => {
    await request(app.getHttpServer())
      .patch('/api/torneos/torneo-1/estado')
      .set('Authorization', 'Bearer token-test')
      .send({
        estado: 'DESCONOCIDO',
      })
      .expect(400);

    expect(torneosService.actualizarEstadoTorneo).not.toHaveBeenCalled();
  });

  it('updates tournament state with a valid payload and the current role', async () => {
    torneosService.actualizarEstadoTorneo.mockResolvedValue({
      _id: 'torneo-1',
      estado: 'ACTIVO',
    });

    const response = await request(app.getHttpServer())
      .patch('/api/torneos/torneo-1/estado')
      .set('Authorization', 'Bearer token-test')
      .send({
        estado: 'ACTIVO',
      })
      .expect(200);

    expect(bootstrapService.ensureInitialized).toHaveBeenCalledWith(
      'token-test',
      'user-1',
      'Alice',
      'alice@example.com',
    );
    expect(torneosService.actualizarEstadoTorneo).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      'player',
      'ACTIVO',
    );
    expect(response.body).toEqual({
      _id: 'torneo-1',
      estado: 'ACTIVO',
    });
  });

  it('returns authenticated tournament detail with current user context', async () => {
    torneosService.obtenerTorneoDetalle.mockResolvedValue({
      _id: 'torneo-1',
      nombre: 'Serie autenticada',
    });

    const response = await request(app.getHttpServer())
      .get('/api/torneos/torneo-1')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(torneosService.obtenerTorneoDetalle).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      'player',
    );
    expect(response.body).toEqual({
      _id: 'torneo-1',
      nombre: 'Serie autenticada',
    });
  });

  it('edits tournaments with current user ownership context', async () => {
    torneosService.editarTorneo.mockResolvedValue({
      _id: 'torneo-1',
      nombre: 'Serie editada',
    });

    const response = await request(app.getHttpServer())
      .put('/api/torneos/torneo-1')
      .set('Authorization', 'Bearer token-test')
      .send({
        nombre: 'Serie editada',
        descripcion: 'Descripcion actualizada',
      })
      .expect(200);

    expect(torneosService.editarTorneo).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      'player',
      expect.objectContaining({
        nombre: 'Serie editada',
        descripcion: 'Descripcion actualizada',
      }),
    );
    expect(response.body).toEqual({
      _id: 'torneo-1',
      nombre: 'Serie editada',
    });
  });

  it('cancels tournaments with current user ownership context', async () => {
    torneosService.cancelarTorneo.mockResolvedValue({
      _id: 'torneo-1',
      estado: 'CANCELADO',
    });

    const response = await request(app.getHttpServer())
      .delete('/api/torneos/torneo-1')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(torneosService.cancelarTorneo).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      'player',
    );
    expect(response.body).toEqual({
      _id: 'torneo-1',
      estado: 'CANCELADO',
    });
  });

  it('starts tournament sessions for authenticated participants', async () => {
    torneosService.iniciarSesionTorneo.mockResolvedValue({
      session: { _id: 'session-1' },
    });

    const response = await request(app.getHttpServer())
      .post('/api/torneos/torneo-1/sesiones/iniciar')
      .set('Authorization', 'Bearer token-test')
      .expect(201);

    expect(torneosService.iniciarSesionTorneo).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
    );
    expect(response.body).toEqual({ session: { _id: 'session-1' } });
  });

  it('finalizes tournament sessions with submitted board data', async () => {
    torneosService.finalizarSesionTorneo.mockResolvedValue({
      outcome: 'COMPLETADA',
      score: 120,
    });

    const payload = {
      boards: [
        [
          [1, 2, 3],
          [4, 5, 6],
        ],
      ],
      errorCount: 0,
      hintsUsed: 0,
    };

    const response = await request(app.getHttpServer())
      .post('/api/torneos/torneo-1/sesiones/session-1/finalizar')
      .set('Authorization', 'Bearer token-test')
      .send(payload)
      .expect(201);

    expect(torneosService.finalizarSesionTorneo).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'session-1',
      'user-1',
      expect.objectContaining(payload),
    );
    expect(response.body).toEqual({ outcome: 'COMPLETADA', score: 120 });
  });

  it('rejects invalid serie advance actions before reaching the service', async () => {
    await request(app.getHttpServer())
      .post('/api/torneos/torneo-1/sesiones/session-1/serie/avanzar')
      .set('Authorization', 'Bearer token-test')
      .send({ action: 'INVALIDA' })
      .expect(400);

    expect(torneosService.avanzarTableroSerieTorneo).not.toHaveBeenCalled();
  });

  it('advances serie boards with a valid action', async () => {
    torneosService.avanzarTableroSerieTorneo.mockResolvedValue({
      boardOutcome: 'OMITIDO',
      nextBoardStarted: false,
    });

    const response = await request(app.getHttpServer())
      .post('/api/torneos/torneo-1/sesiones/session-1/serie/avanzar')
      .set('Authorization', 'Bearer token-test')
      .send({ action: 'SKIP', errorCount: 0, hintsUsed: 0 })
      .expect(201);

    expect(torneosService.avanzarTableroSerieTorneo).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'session-1',
      'user-1',
      expect.objectContaining({ action: 'SKIP', errorCount: 0, hintsUsed: 0 }),
    );
    expect(response.body).toEqual({
      boardOutcome: 'OMITIDO',
      nextBoardStarted: false,
    });
  });

  it('registers tournament results for the authenticated user', async () => {
    torneosService.registrarResultado.mockResolvedValue({
      _id: 'resultado-1',
      puntaje: 300,
    });

    const payload = {
      puntaje: 300,
      tiempo: 120,
    };

    const response = await request(app.getHttpServer())
      .post('/api/torneos/torneo-1/resultados')
      .set('Authorization', 'Bearer token-test')
      .send(payload)
      .expect(201);

    expect(torneosService.registrarResultado).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      expect.objectContaining(payload),
    );
    expect(response.body).toEqual({ _id: 'resultado-1', puntaje: 300 });
  });

  it('returns authenticated ranking with current user context', async () => {
    torneosService.obtenerRanking.mockResolvedValue([
      { usuarioId: 'user-1', puntaje: 300 },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/torneos/torneo-1/ranking')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(torneosService.obtenerRanking).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      'player',
    );
    expect(response.body).toEqual([{ usuarioId: 'user-1', puntaje: 300 }]);
  });

  it('returns authenticated participants with current user context', async () => {
    torneosService.listarParticipantes.mockResolvedValue([
      { usuarioId: 'user-1' },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/torneos/torneo-1/participantes')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(torneosService.listarParticipantes).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      'player',
    );
    expect(response.body).toEqual([{ usuarioId: 'user-1' }]);
  });

  it('returns authenticated PvP bracket with current user context', async () => {
    torneosService.obtenerBracketPvp.mockResolvedValue({
      torneoId: 'torneo-pvp',
      rounds: [],
    });

    const response = await request(app.getHttpServer())
      .get('/api/torneos/torneo-pvp/bracket')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(torneosService.obtenerBracketPvp).toHaveBeenCalledWith(
      'token-test',
      'torneo-pvp',
      'user-1',
      'player',
    );
    expect(response.body).toEqual({ torneoId: 'torneo-pvp', rounds: [] });
  });

  it('opens the current PvP match for the authenticated participant', async () => {
    torneosService.abrirCrucePvpActual.mockResolvedValue({
      tournamentId: 'torneo-pvp',
      pvpMatchId: 'match-1',
      shouldAutoJoin: true,
    });

    const response = await request(app.getHttpServer())
      .post('/api/torneos/torneo-pvp/pvp/abrir-match')
      .set('Authorization', 'Bearer token-test')
      .expect(201);

    expect(torneosService.abrirCrucePvpActual).toHaveBeenCalledWith(
      'token-test',
      'torneo-pvp',
      'user-1',
      'player',
    );
    expect(response.body).toEqual({
      tournamentId: 'torneo-pvp',
      pvpMatchId: 'match-1',
      shouldAutoJoin: true,
    });
  });

  it('returns the current user tournament history', async () => {
    torneosService.listarHistorialParticipacion.mockResolvedValue([
      { _id: 'torneo-1', miPosicion: 1 },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/torneos/me/historial')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(torneosService.listarHistorialParticipacion).toHaveBeenCalledWith(
      'token-test',
      'user-1',
    );
    expect(response.body).toEqual([{ _id: 'torneo-1', miPosicion: 1 }]);
  });

  it('returns tournament results for a requested user', async () => {
    torneosService.obtenerResultadosPorUsuario.mockResolvedValue([
      { torneoId: 'torneo-1', puntaje: 300 },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/torneos/usuarios/user-2/resultados')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(torneosService.obtenerResultadosPorUsuario).toHaveBeenCalledWith(
      'token-test',
      'user-2',
    );
    expect(response.body).toEqual([{ torneoId: 'torneo-1', puntaje: 300 }]);
  });

  it('returns session diagnostics for authenticated users', async () => {
    torneosService.diagnosticarSesionesTorneo.mockResolvedValue({
      torneoId: 'torneo-1',
      resumen: { inscritos: 33, resultados: 11 },
      participantes: [],
    });

    const response = await request(app.getHttpServer())
      .get('/api/torneos/torneo-1/sesiones/diagnostico')
      .set('Authorization', 'Bearer token-test')
      .expect(200);

    expect(bootstrapService.ensureInitialized).toHaveBeenCalledWith(
      'token-test',
      'user-1',
      'Alice',
      'alice@example.com',
    );
    expect(torneosService.diagnosticarSesionesTorneo).toHaveBeenCalledWith(
      'token-test',
      'torneo-1',
      'user-1',
      'player',
    );
    expect(response.body).toEqual({
      torneoId: 'torneo-1',
      resumen: { inscritos: 33, resultados: 11 },
      participantes: [],
    });
  });
});
