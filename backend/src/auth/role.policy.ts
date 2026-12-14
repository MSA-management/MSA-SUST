import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../users/user.types.js';

/**
 * Route-level role checks (see the roles table in plan.md). Use on handlers:
 *   @Can(RolePolicy, 'moderate')   moderators and admins (announcements, audit log)
 *   @Can(RolePolicy, 'runEvents')  moderators only: create/edit events, update notes,
 *                                  verify payments, registrant lists (admins approve instead)
 *   @Can(RolePolicy, 'administer') admins only
 */
@Policy()
export class RolePolicy {
  moderate(user: AuthUser | null) {
    return user?.role === 'moderator' || user?.role === 'admin';
  }

  runEvents(user: AuthUser | null) {
    return user?.role === 'moderator';
  }

  administer(user: AuthUser | null) {
    return user?.role === 'admin';
  }
}
