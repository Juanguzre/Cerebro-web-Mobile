import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { RobleService } from '../../roble/roble.service';
import { RobleAuthGuard, RobleRequest } from './roble-auth.guard';

describe('RobleAuthGuard', () => {
  let guard: RobleAuthGuard;
  let robleService: jest.Mocked<Pick<RobleService, 'verifyToken'>>;
  let req: Partial<RobleRequest> & { headers: Record<string, string> };

  const context = () =>
    ({
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    robleService = {
      verifyToken: jest.fn(),
    };
    guard = new RobleAuthGuard(robleService as unknown as RobleService);
    req = {
      headers: {},
    };
  });

  it('rejects requests without a bearer token', async () => {
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(robleService.verifyToken).not.toHaveBeenCalled();
  });

  it('rejects empty bearer tokens', async () => {
    req.headers.authorization = 'Bearer   ';

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(robleService.verifyToken).not.toHaveBeenCalled();
  });

  it('attaches the verified ROBLE user and normalized access token', async () => {
    req.headers.authorization = 'Bearer token-123';
    robleService.verifyToken.mockResolvedValue({
      valid: true,
      user: {
        userId: 'user-1',
        email: 'alice@example.com',
        name: 'Alice',
        role: 'player',
      },
    } as never);

    await expect(guard.canActivate(context())).resolves.toBe(true);

    expect(robleService.verifyToken).toHaveBeenCalledWith('token-123');
    expect(req.accessToken).toBe('token-123');
    expect(req.robleUser).toMatchObject({
      sub: 'user-1',
      userId: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      role: 'player',
    });
  });

  it('rejects valid responses that do not contain a resolvable user id', async () => {
    req.headers.authorization = 'Bearer token-123';
    robleService.verifyToken.mockResolvedValue({
      valid: true,
      user: {
        email: 'alice@example.com',
      },
    } as never);

    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
