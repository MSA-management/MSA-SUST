import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AuthModule } from './auth/auth.module.js';
import { schema } from './db/database.js';
import { HealthController } from './health/health.controller.js';
import { ListsModule } from './lists/lists.module.js';
import { PasswordResetModule } from './password-reset/password-reset.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { AuditModule } from './audit/audit.module.js';
import { HomeModule } from './home/home.module.js';
import { EventsModule } from './events/events.module.js';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module.js';
import { CommitteeModule } from './committee/committee.module.js';
import { DirectoryModule } from './directory/directory.module.js';
import { PostsModule } from './posts/posts.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { UploadsModule } from './uploads/uploads.module.js';

/**
 * Global guards run in module order: rate limit (this module), authentication (sets
 * request.user), authorization (@Can / @Public), then AuthModule's temporary-password check.
 * Every route is closed unless it says @Public() or @Can(...).
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        drizzle,
        connection: config.getOrThrow<string>('DATABASE_URL'),
        schema,
      }),
    }),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 120 }] }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        session: {
          absoluteTtl: '30d',
          idleTtl: '7d',
          trustedOrigins: [config.get<string>('FRONTEND_URL') ?? 'http://localhost:5173'],
        },
      }),
    }),
    AuthorizationModule.forRoot(),
    AuthModule,
    ListsModule,
    ProfileModule,
    PasswordResetModule,
    AuditModule,
    NotificationsModule,
    UploadsModule,
    HomeModule,
    EventsModule,
    ScheduleModule.forRoot(),
    DirectoryModule,
    CommitteeModule,
    PostsModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
