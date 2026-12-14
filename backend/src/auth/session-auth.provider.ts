import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import type { AuthUser } from '../users/user.types.js';

/**
 * Reads the session cookie on every request and loads the user fresh from the database,
 * so a suspension or role change takes effect at once.
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<AuthUser> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate(session: SessionRecord) {
    return this.users.findActiveById(Number(session.userId)); // null ends the session
  }
}
