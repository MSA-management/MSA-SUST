import { Module } from '@nestjs/common';
import { PasswordResetController } from './password-reset.controller.js';

/** Forgot-password requests and the staff queue that handles them. */
@Module({ controllers: [PasswordResetController] })
export class PasswordResetModule {}
