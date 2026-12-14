import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, SignInService } from '@nestjs/authentication';
import { ListsService } from '../lists/lists.service.js';
import { UsersRepository } from '../users/users.repository.js';
import type { AuthUser } from '../users/user.types.js';
import { ImageUploadService } from '../uploads/image-upload.service.js';
import type { DeleteAccountInput, UpdateProfileInput } from './profile.schemas.js';

const STAFF_FIELDS = ['fullName', 'photoUrl', 'theme'];

@Injectable()
export class ProfileService {
  constructor(
    private readonly users: UsersRepository,
    private readonly lists: ListsService,
    private readonly images: ImageUploadService,
    private readonly passwordHasher: PasswordHasher,
    private readonly signInService: SignInService,
  ) {}

  async update(user: AuthUser, changes: UpdateProfileInput): Promise<AuthUser> {
    // Staff accounts are not member profiles: only their name, photo and theme can change.
    if (user.role !== 'member') {
      const extra = Object.keys(changes).filter((k) => !STAFF_FIELDS.includes(k));
      if (extra.length) throw new BadRequestException(extra.map((k) => `${k}: Not used for staff accounts`));
    }
    if (changes.departmentId !== undefined || changes.upazilaId !== undefined) {
      await this.lists.assertActive(changes.departmentId, changes.upazilaId);
    }
    if (changes.photoUrl) this.images.assertOwnUrl('profile', changes.photoUrl, 'photoUrl', user.id);

    const updated = await this.users.updateProfile(user.id, changes);
    if (!updated) throw new NotFoundException('Account not found');
    return updated;
  }

  /** The member deletes their own account (soft delete). Asks for the password first. */
  async deleteAccount(user: AuthUser, input: DeleteAccountInput): Promise<void> {
    const hash = await this.users.findPasswordHash(user.id);
    const valid = await this.passwordHasher.verify(input.password, hash);
    if (!valid) throw new UnauthorizedException('Password is wrong');

    await this.users.softDelete(user.id);
    await this.signInService.signOutEverywhere(String(user.id));
  }
}
