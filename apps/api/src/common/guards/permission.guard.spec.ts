import { ForbiddenException } from '@nestjs/common';
import { PermissionGuard } from './permission.guard';
import { RbacService } from '../../rbac/rbac.service';
import { AuthUser } from '../../auth/auth.types';

function mockContext(user?: AuthUser) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as never;
}

describe('PermissionGuard', () => {
  const rbac = new RbacService({} as never);
  const reflector = {
    getAllAndOverride: jest.fn(),
  };
  const guard = new PermissionGuard(reflector as never, rbac);

  const user: AuthUser = {
    userId: 'u1',
    tenantId: 't1',
    email: 'a@b.c',
    isPlatformUser: false,
    isPlatformTenant: false,
    permissions: ['users.view'],
    roleCodes: ['STAFF'],
  };

  it('allows when no permission metadata is set', () => {
    reflector.getAllAndOverride.mockReturnValueOnce(false).mockReturnValueOnce(undefined);
    expect(guard.canActivate(mockContext(user))).toBe(true);
  });

  it('allows when the user has the required permission', () => {
    reflector.getAllAndOverride.mockReturnValueOnce(false).mockReturnValueOnce(['users.view']);
    expect(guard.canActivate(mockContext(user))).toBe(true);
  });

  it('forbids when the user lacks the required permission', () => {
    reflector.getAllAndOverride.mockReturnValueOnce(false).mockReturnValueOnce(['users.delete']);
    expect(() => guard.canActivate(mockContext(user))).toThrow(ForbiddenException);
  });
});
