import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../users/entities/user.entity';
import { Roles } from '../decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

const adminRoute = () => undefined;
Roles('admin')(adminRoute);
const openRoute = () => undefined;

function contextFor(route: () => void, role: UserRole): ExecutionContext {
  return {
    getHandler: () => route,
    getClass: () => Object,
    switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('denies a viewer on an admin route', () => {
    expect(guard.canActivate(contextFor(adminRoute, 'viewer'))).toBe(false);
  });

  it('allows an admin on an admin route', () => {
    expect(guard.canActivate(contextFor(adminRoute, 'admin'))).toBe(true);
  });

  it('allows anyone when the route has no @Roles', () => {
    expect(guard.canActivate(contextFor(openRoute, 'viewer'))).toBe(true);
  });
});
