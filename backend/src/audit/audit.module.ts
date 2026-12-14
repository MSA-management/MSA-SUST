import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service.js';

/** Global: almost every feature writes audit rows. */
@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
