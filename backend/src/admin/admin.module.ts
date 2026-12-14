import { Module } from '@nestjs/common';
import { AdvisorsController } from './advisors.controller.js';
import { InsightsController } from './insights.controller.js';
import { ListsAdminController } from './lists-admin.controller.js';
import { UsersAdminController } from './users-admin.controller.js';

/** Admin and moderation panel endpoints (plan.md, Module 9). */
@Module({
  controllers: [ListsAdminController, AdvisorsController, UsersAdminController, InsightsController],
})
export class AdminModule {}
