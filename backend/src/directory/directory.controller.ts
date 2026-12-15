import { Controller, Get, Param, Query } from '@nestjs/common';
import { Authenticate, CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import type { AuthUser } from '../users/user.types.js';
import { DirectoryService } from './directory.service.js';

const listSchema = z.object({
  search: z.string().trim().max(100).optional(),
  place: z.string().trim().max(100).optional(),
  session: z.string().trim().max(10).optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  upazilaId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
const advisorsSchema = z.object({ search: z.string().trim().max(100).optional() });
const usernameSchema = z.string().trim().min(1).max(30);

/** Directory requests are rate limited to slow scraping (plan.md). No bulk export exists. */
const DIRECTORY_LIMIT = { default: { ttl: 60_000, limit: 60 } };

@Controller('directory')
export class DirectoryController {
  constructor(private readonly directory: DirectoryService) {}

  /** Signed-in viewers can also find members by a Members-visible country. */
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Throttle(DIRECTORY_LIMIT)
  @Get()
  list(@Query({ schema: listSchema }) q: z.infer<typeof listSchema>, @CurrentUser() user: AuthUser | null) {
    return this.directory.list(q, user);
  }

  @Public()
  @Get('sessions')
  sessions() {
    return this.directory.sessions();
  }

  /** Advisor email/phone only for signed-in viewers. */
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get('advisors')
  advisors(@Query({ schema: advisorsSchema }) q: z.infer<typeof advisorsSchema>, @CurrentUser() user: AuthUser | null) {
    return this.directory.advisorsList(user, q.search);
  }

  /** Signed-in viewers see Members-visible fields; visitors only Public ones. */
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Throttle(DIRECTORY_LIMIT)
  @Get(':username')
  profile(@Param('username', { schema: usernameSchema }) username: string, @CurrentUser() user: AuthUser | null) {
    return this.directory.profile(username, user);
  }
}
