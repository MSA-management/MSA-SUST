import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../users/user.types.js';
import { ImageUploadService } from '../uploads/image-upload.service.js';
import { EducationService } from './education.service.js';
import {
  educationSchema,
  type EducationInput,
  deleteAccountSchema,
  updateProfileSchema,
  type DeleteAccountInput,
  type UpdateProfileInput,
} from './profile.schemas.js';
import { ProfileService } from './profile.service.js';

const idSchema = z.coerce.number().int().positive();

/** The signed-in member's own profile. */
@Can.Anyone()
@Controller('profile')
export class ProfileController {
  constructor(
    private readonly profile: ProfileService,
    private readonly images: ImageUploadService,
    private readonly education: EducationService,
  ) {}

  // ----- Education (Facebook style: institution, degree, subject, years) -----

  @Get('education')
  educationList(@CurrentUser('id') userId: number) {
    return this.education.list(userId);
  }

  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post('education')
  addEducation(@CurrentUser() user: AuthUser, @Body({ schema: educationSchema }) body: EducationInput) {
    return this.education.add(user, body);
  }

  @Put('education/:entryId')
  updateEducation(
    @CurrentUser() user: AuthUser,
    @Param('entryId', { schema: idSchema }) id: number,
    @Body({ schema: educationSchema }) body: EducationInput,
  ) {
    return this.education.update(user, id, body);
  }

  @Delete('education/:entryId')
  @HttpCode(204)
  removeEducation(@CurrentUser() user: AuthUser, @Param('entryId', { schema: idSchema }) id: number) {
    return this.education.remove(user, id);
  }

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body({ schema: updateProfileSchema }) body: UpdateProfileInput) {
    return this.profile.update(user, body);
  }

  /** A one-time signature for uploading a profile photo straight to Cloudinary. */
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('photo-signature')
  @HttpCode(200)
  photoSignature(@CurrentUser('id') userId: number) {
    return this.images.sign('profile', userId);
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('delete-account')
  @HttpCode(204)
  deleteAccount(@CurrentUser() user: AuthUser, @Body({ schema: deleteAccountSchema }) body: DeleteAccountInput) {
    return this.profile.deleteAccount(user, body);
  }
}
