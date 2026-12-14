import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PasswordHasher, SignInService } from '@nestjs/authentication';
import { uniqueViolation } from '../db/pg-errors.js';
import { ListsService } from '../lists/lists.service.js';
import { UsersRepository } from '../users/users.repository.js';
import type { AuthUser } from '../users/user.types.js';
import type { ChangePasswordInput, LoginInput, RegisterInput } from './auth.schemas.js';

const INVALID_LOGIN = 'Invalid username/email or password';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly lists: ListsService,
    private readonly passwordHasher: PasswordHasher,
    private readonly signInService: SignInService,
  ) {}

  /** Creates the account and signs the new member in. */
  async register(input: RegisterInput): Promise<AuthUser> {
    await this.lists.assertActive(input.departmentId, input.upazilaId);
    const passwordHash = await this.passwordHasher.hash(input.password);

    let user: AuthUser;
    try {
      user = await this.users.create({
        fullName: input.fullName,
        username: input.username,
        email: input.email.toLowerCase(),
        session: input.session,
        departmentId: input.departmentId,
        upazilaId: input.upazilaId,
        isGraduated: input.isGraduated,
        passwordHash,
      });
    } catch (error) {
      // Insert first and map the unique index, instead of checking first (which races).
      const constraint = uniqueViolation(error);
      if (constraint === 'user_username_lower_idx') {
        throw new ConflictException('Username is already taken');
      }
      if (constraint === 'user_email_lower_idx') {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }

    await this.signInService.signIn(String(user.id), { method: 'password' });
    return user;
  }

  async login(input: LoginInput): Promise<AuthUser> {
    const found = await this.users.findCredentials(input.login);
    // Always check a hash (a dummy one for unknown logins) so timing reveals nothing.
    const valid = await this.passwordHasher.verify(input.password, found?.passwordHash);
    if (!valid || !found || found.user.status === 'deleted') {
      throw new UnauthorizedException(INVALID_LOGIN);
    }
    if (found.user.status === 'suspended') {
      throw new ForbiddenException({
        statusCode: 403,
        message: 'This account is suspended. Contact a moderator.',
        errorCode: 'account_suspended',
      });
    }
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      const newHash = await this.passwordHasher.hash(input.password);
      await this.users.updatePassword(found.user.id, newHash, found.user.mustChangePassword);
    }

    await this.signInService.signIn(String(found.user.id), { method: 'password' });
    return found.user;
  }

  async logout(): Promise<void> {
    await this.signInService.signOut();
  }

  /** Changes the password, ends every other session and keeps this browser signed in. */
  async changePassword(user: AuthUser, input: ChangePasswordInput): Promise<void> {
    const currentHash = await this.users.findPasswordHash(user.id);
    const valid = await this.passwordHasher.verify(input.currentPassword, currentHash);
    if (!valid) throw new UnauthorizedException('Current password is wrong');

    const newHash = await this.passwordHasher.hash(input.newPassword);
    await this.users.updatePassword(user.id, newHash, false);
    await this.signInService.signOutEverywhere(String(user.id));
    await this.signInService.signIn(String(user.id), { method: 'password' });
  }
}
