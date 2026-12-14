import { Body, Controller, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { RolePolicy } from '../auth/role.policy.js';
import type { AuthUser } from '../users/user.types.js';
import { attendanceSchema, idSchema, reasonSchema, type ReasonInput } from './events.schemas.js';
import { RegistrationsService } from './registrations.service.js';

/** Moderator decisions on one registration. */
@Can(RolePolicy, 'runEvents')
@Controller('registrations')
export class RegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  @Post(':id/confirm')
  @HttpCode(200)
  confirm(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.registrations.confirm(user, id);
  }

  @Post(':id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: reasonSchema }) body: ReasonInput,
  ) {
    return this.registrations.reject(user, id, body.reason);
  }

  @Patch(':id/attendance')
  attendance(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: attendanceSchema }) body: { attended: boolean },
  ) {
    return this.registrations.setAttended(id, body.attended);
  }
}
