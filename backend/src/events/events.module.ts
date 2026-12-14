import { Module } from '@nestjs/common';
import { BudgetService } from './budget.service.js';
import { CommunityService } from './community.service.js';
import { EventCommunityController } from './event-community.controller.js';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';
import { RegistrationsController } from './registrations.controller.js';
import { RegistrationsService } from './registrations.service.js';
import { ShareController } from './share.controller.js';
import { SportsController } from './sports.controller.js';
import { SportsService } from './sports.service.js';
import { TeamService } from './team.service.js';

@Module({
  controllers: [EventsController, EventCommunityController, RegistrationsController, ShareController, SportsController],
  providers: [EventsService, RegistrationsService, BudgetService, TeamService, CommunityService, SportsService],
})
export class EventsModule {}
