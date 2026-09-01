import { RbacService } from './rbac.service';

describe('RbacService.hasPermission', () => {
  const rbac = new RbacService({} as never);

  it('grants when every required permission is present', () => {
    expect(rbac.hasPermission(['users.view', 'users.create'], ['users.view'])).toBe(true);
  });

  it('denies when a required permission is missing', () => {
    expect(rbac.hasPermission(['users.view'], ['users.create'])).toBe(false);
  });

  it('does not treat role names as permissions', () => {
    expect(rbac.hasPermission(['SAAS_OWNER'], ['users.delete'])).toBe(false);
  });
});
