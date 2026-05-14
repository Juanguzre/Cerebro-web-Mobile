import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { AdminService } from '../src/admin/admin.service';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { LiveService } from '../src/live/live.service';

describe('ContenedorAdmin HTTP integration', () => {
  let app: INestApplication;
  let server: Server;
  let baseUrl: string;

  const authService = {
    login: jest.fn(),
    logout: jest.fn(),
    authenticate: jest.fn(),
  };
  const adminService = {
    buildOverview: jest.fn(),
    getDashboardSnapshot: jest.fn(),
    getUserGames: jest.fn(),
    createTorneo: jest.fn(),
  };
  const liveService = {
    recordHeartbeat: jest.fn(),
    getSnapshot: jest.fn(),
    subscribe: jest.fn(),
  };

  async function request(path: string, init: RequestInit = {}) {
    return fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
      },
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AuthService)
      .useValue(authService)
      .overrideProvider(AdminService)
      .useValue(adminService)
      .overrideProvider(LiveService)
      .useValue(liveService)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();

    server = await app.listen(0);
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    authService.authenticate.mockImplementation((token: string) => {
      if (token === 'admin-token') {
        return Promise.resolve({
          sub: 'admin-1',
          email: 'admin@example.com',
          role: 'admin',
        });
      }
      if (token === 'player-token') {
        return Promise.resolve({
          sub: 'player-1',
          email: 'player@example.com',
          role: 'jugador',
        });
      }
      return Promise.reject(new Error('Invalid token'));
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('validates login payloads before delegating to AuthService', async () => {
    const invalid = await request('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'not-email', password: '' }),
    });

    expect(invalid.status).toBe(400);
    expect(authService.login).not.toHaveBeenCalled();

    authService.login.mockResolvedValueOnce({
      accessToken: 'admin-token',
      refreshToken: 'refresh-token',
    });

    const valid = await request('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin@example.com',
        password: 'Secret1!',
      }),
    });

    await expect(valid.json()).resolves.toEqual({
      accessToken: 'admin-token',
      refreshToken: 'refresh-token',
    });
    expect(authService.login).toHaveBeenCalledWith(
      'admin@example.com',
      'Secret1!',
    );
  });

  it('protects admin routes with bearer auth and admin role', async () => {
    const noToken = await request('/api/admin/overview');
    expect(noToken.status).toBe(401);

    const nonAdmin = await request('/api/admin/overview', {
      headers: { Authorization: 'Bearer player-token' },
    });
    expect(nonAdmin.status).toBe(403);

    adminService.buildOverview.mockResolvedValueOnce({
      totalUsers: 10,
      source: 'contenedor1-contenedor2',
    });

    const admin = await request('/api/admin/overview', {
      headers: { Authorization: 'Bearer admin-token' },
    });

    expect(admin.status).toBe(200);
    await expect(admin.json()).resolves.toEqual({
      totalUsers: 10,
      source: 'contenedor1-contenedor2',
    });
    expect(adminService.buildOverview).toHaveBeenCalledWith('admin-token');
  });

  it('passes snapshot query params and maps missing users to 404', async () => {
    adminService.getDashboardSnapshot.mockResolvedValueOnce({
      overview: { totalUsers: 1 },
      torneos: { count: 2 },
    });

    const snapshot = await request(
      '/api/admin/snapshot?from=2026-05-01&to=2026-05-14&includeTorneos=yes',
      {
        headers: { Authorization: 'Bearer admin-token' },
      },
    );

    expect(snapshot.status).toBe(200);
    expect(adminService.getDashboardSnapshot).toHaveBeenCalledWith(
      'admin-token',
      '2026-05-01',
      '2026-05-14',
      true,
    );

    adminService.getUserGames.mockResolvedValueOnce(null);
    const missing = await request('/api/admin/users/missing-user/games', {
      headers: { Authorization: 'Bearer admin-token' },
    });

    expect(missing.status).toBe(404);
  });

  it('validates tournament creation and wraps successful proxy responses', async () => {
    const invalid = await request('/api/admin/torneos', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: JSON.stringify({
        nombre: '',
        tipo: 'SERIE',
      }),
    });

    expect(invalid.status).toBe(400);
    expect(adminService.createTorneo).not.toHaveBeenCalled();

    adminService.createTorneo.mockResolvedValueOnce({ _id: 'torneo-1' });
    const valid = await request('/api/admin/torneos', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: JSON.stringify({
        nombre: 'Copa Admin',
        descripcion: 'Torneo oficial',
        esPublico: true,
        tipo: 'SERIE',
        fechaInicio: '2026-05-14T10:00:00.000Z',
        fechaFin: '2026-05-15T10:00:00.000Z',
      }),
    });

    expect(valid.status).toBe(201);
    await expect(valid.json()).resolves.toEqual({
      source: 'contenedor1',
      data: { _id: 'torneo-1' },
    });
  });

  it('allows heartbeat for authenticated users and protects live snapshot for admins', async () => {
    liveService.recordHeartbeat.mockReturnValueOnce({
      ok: true,
      mode: 'sudoku',
      activeSessions: 1,
    });

    const heartbeat = await request('/api/admin/live/heartbeat', {
      method: 'POST',
      headers: { Authorization: 'Bearer player-token' },
      body: JSON.stringify({
        sessionId: 'session-1',
        path: '/sudoku',
      }),
    });

    expect(heartbeat.status).toBe(200);
    expect(liveService.recordHeartbeat).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'player-1' }),
      expect.objectContaining({ sessionId: 'session-1' }),
    );

    const nonAdminSnapshot = await request('/api/admin/live/snapshot', {
      headers: { Authorization: 'Bearer player-token' },
    });
    expect(nonAdminSnapshot.status).toBe(403);

    liveService.getSnapshot.mockReturnValueOnce({
      onlineUsers: 1,
      activeSessions: 1,
    });
    const adminSnapshot = await request('/api/admin/live/snapshot', {
      headers: { Authorization: 'Bearer admin-token' },
    });

    expect(adminSnapshot.status).toBe(200);
    await expect(adminSnapshot.json()).resolves.toEqual({
      onlineUsers: 1,
      activeSessions: 1,
    });
  });
});
