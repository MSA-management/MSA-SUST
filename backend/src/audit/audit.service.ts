import { Injectable } from '@nestjs/common';
import type { Database } from '../db/database.js';
import { auditLogs } from '../db/schema.js';

/** The database or an open transaction: anything that can insert. */
type Executor = Pick<Database, 'insert'>;

export type AuditEntry = {
  actorId: number;
  action: string; // e.g. "event.approve"
  targetType: string; // e.g. "event"
  targetId?: number | null;
  summary: string; // one line for the audit table
  before?: unknown;
  after?: unknown;
};

/**
 * Append-only audit log. Pass the transaction the action runs in, so the log row and the
 * change are saved together or not at all.
 */
@Injectable()
export class AuditService {
  async record(tx: Executor, entry: AuditEntry) {
    await tx.insert(auditLogs).values({
      actorId: entry.actorId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId ?? null,
      summary: entry.summary,
      before: entry.before ?? null,
      after: entry.after ?? null,
    });
  }
}
