import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { RemindersJob } from './reminders.job.js';

/** Global: many features notify users. */
@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, RemindersJob],
  exports: [NotificationsService],
})
export class NotificationsModule {}
