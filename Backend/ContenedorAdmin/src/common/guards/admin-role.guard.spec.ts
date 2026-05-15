import { ForbiddenException } from '@nestjs/common';
import { AdminRoleGuard } from './admin-role.guard';

function contextWithRole(role?: string) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        robleUser: {
          role,
        },
      }),
    }),
  } as any;
}

describe('AdminRoleGuard', () => {
  it('allows users with admin role ignoring case and whitespace', () => {
    const guard = new AdminRoleGuard();

    expect(guard.canActivate(contextWithRole(' Admin '))).toBe(true);
  });

  it('rejects authenticated users without admin role', () => {
    const guard = new AdminRoleGuard();

    expect(() => guard.canActivate(contextWithRole('jugador'))).toThrow(
      ForbiddenException,
    );
  });
});
