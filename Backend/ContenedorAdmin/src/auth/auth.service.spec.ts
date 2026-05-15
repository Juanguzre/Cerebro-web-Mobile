import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

function jsonResponse(payload: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: jest.fn().mockResolvedValue(JSON.stringify(payload)),
  } as unknown as Response;
}

describe('AuthService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.restoreAllMocks();
    process.env = {
      ...originalEnv,
      ROBLE_AUTH_BASE: 'https://roble.test/auth',
      ROBLE_DBNAME: 'cerebro',
    };
    global.fetch = jest.fn();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('logs in through ROBLE and accepts only admin users', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce(
        jsonResponse({
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          valid: true,
          user: {
            userId: 'admin-1',
            email: 'admin@example.com',
            role: 'admin',
          },
        }),
      );

    const service = new AuthService();
    const result = await service.login('admin@example.com', 'Secret1!');

    expect(result).toEqual({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      'https://roble.test/auth/cerebro/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@example.com',
          password: 'Secret1!',
        }),
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      'https://roble.test/auth/cerebro/verify-token',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer access-token',
        }),
      }),
    );
  });

  it('rejects login when ROBLE authenticates a non-admin user', async () => {
    (fetch as jest.Mock)
      .mockResolvedValueOnce(jsonResponse({ accessToken: 'user-token' }))
      .mockResolvedValueOnce(
        jsonResponse({
          valid: true,
          user: {
            sub: 'user-1',
            email: 'user@example.com',
            role: 'jugador',
          },
        }),
      );

    const service = new AuthService();

    await expect(service.login('user@example.com', 'Secret1!')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('normalizes authenticated users and rejects invalid token payloads', async () => {
    (fetch as jest.Mock).mockResolvedValueOnce(
      jsonResponse({
        valid: true,
        user: {
          usuarioId: 'admin-2',
          email: 'root@example.com',
          nombre: 'Root',
          role: 'admin',
        },
      }),
    );

    const service = new AuthService();

    await expect(service.authenticate('token')).resolves.toMatchObject({
      sub: 'admin-2',
      email: 'root@example.com',
      nombre: 'Root',
      role: 'admin',
    });

    (fetch as jest.Mock).mockResolvedValueOnce(
      jsonResponse({
        valid: true,
        user: { email: 'missing-id@example.com', role: 'admin' },
      }),
    );

    await expect(service.authenticate('token')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
