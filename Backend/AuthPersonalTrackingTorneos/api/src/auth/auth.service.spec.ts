import { AuthService } from './auth.service';
import { RobleService } from '../roble/roble.service';

describe('AuthService', () => {
  let service: AuthService;
  let robleService: jest.Mocked<
    Pick<
      RobleService,
      | 'login'
      | 'refreshToken'
      | 'signup'
      | 'signupDirect'
      | 'verifyEmail'
      | 'forgotPassword'
      | 'resetPassword'
      | 'logout'
      | 'listAuthUsers'
      | 'verifyToken'
      | 'read'
      | 'readWithPublicToken'
    >
  >;

  beforeEach(() => {
    robleService = {
      login: jest.fn(),
      refreshToken: jest.fn(),
      signup: jest.fn(),
      signupDirect: jest.fn(),
      verifyEmail: jest.fn(),
      forgotPassword: jest.fn(),
      resetPassword: jest.fn(),
      logout: jest.fn(),
      listAuthUsers: jest.fn(),
      verifyToken: jest.fn(),
      read: jest.fn(),
      readWithPublicToken: jest.fn(),
    };

    service = new AuthService(robleService as unknown as RobleService);
  });

  it('delegates login credentials to ROBLE auth', async () => {
    robleService.login.mockResolvedValue({
      accessToken: 'token',
      user: { id: 'user-1' },
    } as never);
    robleService.read.mockResolvedValue([] as never);

    const result = await service.login('user@example.com', 'Secret1!');

    expect(robleService.login).toHaveBeenCalledWith(
      'user@example.com',
      'Secret1!',
    );
    expect(robleService.read).toHaveBeenCalledWith('token', 'Perfil', {
      usuarioId: 'user-1',
    });
    expect(result).toEqual({ accessToken: 'token', user: { id: 'user-1' } });
  });

  it('delegates refresh tokens to ROBLE auth', async () => {
    robleService.refreshToken.mockResolvedValue({ accessToken: 'next' } as never);

    const result = await service.refresh('refresh-123');

    expect(robleService.refreshToken).toHaveBeenCalledWith('refresh-123');
    expect(result).toEqual({ accessToken: 'next' });
  });

  it('delegates account lifecycle payloads without mutating them', async () => {
    const signupDto = {
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Secret1!',
    };
    const verifyDto = { email: 'alice@example.com', code: '123456' };
    const forgotDto = { email: 'alice@example.com' };
    const resetDto = { token: 'reset-token', newPassword: 'NuevaClave1!' };

    robleService.signup.mockResolvedValue({ userId: 'user-1' } as never);
    robleService.signupDirect.mockResolvedValue({ userId: 'user-2' } as never);
    robleService.verifyEmail.mockResolvedValue({ ok: true } as never);
    robleService.forgotPassword.mockResolvedValue({ ok: true } as never);
    robleService.resetPassword.mockResolvedValue({ ok: true } as never);
    robleService.readWithPublicToken.mockResolvedValue([] as never);

    await expect(service.signup(signupDto)).resolves.toEqual({ userId: 'user-1' });
    await expect(service.signupDirect(signupDto)).resolves.toEqual({
      userId: 'user-2',
    });
    await expect(service.verifyEmail(verifyDto)).resolves.toEqual({ ok: true });
    await expect(service.forgotPassword(forgotDto)).resolves.toEqual({ ok: true });
    await expect(service.resetPassword(resetDto)).resolves.toEqual({ ok: true });

    expect(robleService.signup).toHaveBeenCalledWith(signupDto);
    expect(robleService.readWithPublicToken).toHaveBeenCalledWith('Perfil', {
      correo: 'alice@example.com',
    });
    expect(robleService.signupDirect).toHaveBeenCalledWith(signupDto);
    expect(robleService.verifyEmail).toHaveBeenCalledWith(verifyDto);
    expect(robleService.forgotPassword).toHaveBeenCalledWith(forgotDto);
    expect(robleService.resetPassword).toHaveBeenCalledWith(resetDto);
  });

  it('rejects signup when the email belongs to a deleted or deactivated profile', async () => {
    const signupDto = {
      name: 'Alice',
      email: 'ALICE@example.com',
      password: 'Secret1!',
    };

    robleService.readWithPublicToken.mockResolvedValue([
      { usuarioId: 'user-1', activa: 'Off' },
    ] as never);

    await expect(service.signup(signupDto)).rejects.toThrow(
      'El correo no puede ser utilizado porque pertenece a una cuenta borrada o desactivada.',
    );

    expect(robleService.readWithPublicToken).toHaveBeenCalledWith('Perfil', {
      correo: 'alice@example.com',
    });
    expect(robleService.signup).not.toHaveBeenCalled();
  });

  it('delegates logout and user listing with the current access token', async () => {
    robleService.logout.mockResolvedValue({ ok: true } as never);
    robleService.listAuthUsers.mockResolvedValue([{ id: 'user-1' }] as never);

    await expect(service.logout('token-123')).resolves.toEqual({ ok: true });
    await expect(service.listUsers('token-123')).resolves.toEqual([
      { id: 'user-1' },
    ]);

    expect(robleService.logout).toHaveBeenCalledWith('token-123');
    expect(robleService.listAuthUsers).toHaveBeenCalledWith('token-123');
  });

  it('extracts the bearer token before verifying it', async () => {
    robleService.verifyToken.mockResolvedValue({
      valid: true,
      user: { sub: 'user-1' },
    } as never);

    const result = await service.verifyToken('Bearer token-abc');

    expect(robleService.verifyToken).toHaveBeenCalledWith('token-abc');
    expect(result).toEqual({ valid: true, user: { sub: 'user-1' } });
  });

  it('rejects invalid authorization headers before calling ROBLE', async () => {
    await expect(service.verifyToken('token-abc')).rejects.toThrow(
      'Invalid Authorization header',
    );

    expect(robleService.verifyToken).not.toHaveBeenCalled();
  });
});
