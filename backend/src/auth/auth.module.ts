import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ListsModule } from '../lists/lists.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordChangeGuard } from './password-change.guard.js';
import { RolePolicy } from './role.policy.js';
import { SessionAuth } from './session-auth.provider.js';
import { SessionsStore } from './sessions.store.js';
import './auth.types.js';

@Module({
  imports: [UsersModule, ListsModule],
  controllers: [AuthController],
  providers: [
    SessionsStore,
    SessionAuth,
    AuthService,
    RolePolicy,
    // Here, not in AppModule: it must run after authentication has set request.user.
    { provide: APP_GUARD, useClass: PasswordChangeGuard },
  ],
})
export class AuthModule {}
