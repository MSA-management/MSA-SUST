import { Module } from '@nestjs/common';
import { ListsModule } from '../lists/lists.module.js';
import { UsersModule } from '../users/users.module.js';
import { ProfileController } from './profile.controller.js';
import { ProfileService } from './profile.service.js';
import { EducationService } from './education.service.js';

@Module({
  imports: [UsersModule, ListsModule],
  controllers: [ProfileController],
  providers: [ProfileService, EducationService],
})
export class ProfileModule {}
