import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../users/user.types.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { AllowWithTemporaryPassword } from './password-change.guard.js';

// Stricter limit on the routes bots target: 10 per minute per IP.
const AUTH_LIMIT = { default: { ttl: 60_000, limit: 10 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(AUTH_LIMIT)
  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterInput) {
    return this.auth.register(body);
  }

  @Public()
  @Throttle(AUTH_LIMIT)
  @Post('login')
  @HttpCode(200)
  login(@Body({ schema: loginSchema }) body: LoginInput) {
    return this.auth.login(body);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout() {
    return this.auth.logout();
  }

  /** The signed-in user; 401 for visitors. */
  @Can.Anyone()
  @AllowWithTemporaryPassword()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Can.Anyone()
  @AllowWithTemporaryPassword()
  @Throttle(AUTH_LIMIT)
  @Post('change-password')
  @HttpCode(204)
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordInput,
  ) {
    return this.auth.changePassword(user, body);
  }
}
