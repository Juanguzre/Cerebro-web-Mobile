import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../../auth/auth.service';
import { RobleAuthGuard } from './roble-auth.guard';

function contextWithAuthorization(authorization?: string) {
  const request = {
    headers: {
      authorization,
    },
  };

  return {
    request,
    context: {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as any,
  };
}

describe('RobleAuthGuard', () => {
  it('rejects missing or empty bearer tokens', async () => {
    const authService = { authenticate: jest.fn() } as unknown as AuthService;
    const guard = new RobleAuthGuard(authService);

    await expect(
      guard.canActivate(contextWithAuthorization(undefined).context),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      guard.canActivate(contextWithAuthorization('Bearer   ').context),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('authenticates the token and attaches user context to the request', async () => {
    const authService = {
      authenticate: jest.fn().mockResolvedValue({
        sub: 'admin-1',
        email: 'admin@example.com',
        role: 'admin',
      }),
    } as unknown as AuthService;
    const guard = new RobleAuthGuard(authService);
    const { request, context } = contextWithAuthorization('Bearer token-1');

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(authService.authenticate).toHaveBeenCalledWith('token-1');
    expect(request).toMatchObject({
      accessToken: 'token-1',
      robleUser: {
        sub: 'admin-1',
        role: 'admin',
      },
    });
  });
});
