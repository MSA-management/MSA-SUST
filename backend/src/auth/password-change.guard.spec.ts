import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PasswordChangeGuard } from './password-change.guard.js';

function contextFor(user: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe('PasswordChangeGuard', () => {
  it('lets visitors and normal members through', () => {
    const guard = new PasswordChangeGuard(new Reflector());
    expect(guard.canActivate(contextFor(null))).toBe(true);
    expect(guard.canActivate(contextFor({ mustChangePassword: false }))).toBe(true);
  });

  it('blocks a member with a temporary password', () => {
    const guard = new PasswordChangeGuard(new Reflector());
    expect(() => guard.canActivate(contextFor({ mustChangePassword: true }))).toThrow(
      ForbiddenException,
    );
  });

  it('allows routes marked @AllowWithTemporaryPassword()', () => {
    const reflector = new Reflector();
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    const guard = new PasswordChangeGuard(reflector);
    expect(guard.canActivate(contextFor({ mustChangePassword: true }))).toBe(true);
  });
});
