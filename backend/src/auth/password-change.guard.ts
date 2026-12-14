import {
  ForbiddenException,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthUser } from '../users/user.types.js';

const ALLOW_KEY = 'allowWithTemporaryPassword';

/** Marks a route a user with a temporary password may still call (me, logout, change password). */
export const AllowWithTemporaryPassword = () => SetMetadata(ALLOW_KEY, true);

/**
 * After a moderator resets a password, the member must set a new one before doing anything else.
 * Runs after authentication, so request.user is already loaded.
 */
@Injectable()
export class PasswordChangeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<{ user?: AuthUser | null }>().user;
    if (!user?.mustChangePassword) return true;
    const allowed = this.reflector.getAllAndOverride<boolean>(ALLOW_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (allowed) return true;
    throw new ForbiddenException({
      statusCode: 403,
      message: 'You must change your temporary password first',
      errorCode: 'password_change_required',
    });
  }
}
