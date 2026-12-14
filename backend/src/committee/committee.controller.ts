import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { Authenticate, CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { RolePolicy } from '../auth/role.policy.js';
import type { AuthUser } from '../users/user.types.js';
import { committeeInputSchema, CommitteeService, type CommitteeInput } from './committee.service.js';

const idSchema = z.coerce.number().int().positive();
const reasonSchema = z.object({ reason: z.string().trim().min(3).max(500) });
const searchSchema = z.object({ q: z.string().trim().min(2).max(60) });

/** Visitors read; moderators create and edit; admins approve (plan.md roles table). */
@Controller('committee')
export class CommitteeController {
  constructor(private readonly committee: CommitteeService) {}

  @Public()
  @Get()
  sessions() {
    return this.committee.sessions();
  }

  @Public()
  @Get('posts')
  posts() {
    return this.committee.posts();
  }

  @Can(RolePolicy, 'moderate')
  @Get('review')
  review() {
    return this.committee.review();
  }

  /** Moderators (committee autofill) and admins (linking advisors). */
  @Can(RolePolicy, 'moderate')
  @Get('member-search')
  searchMembers(@Query({ schema: searchSchema }) q: z.infer<typeof searchSchema>) {
    return this.committee.searchMembers(q.q);
  }

  @Can(RolePolicy, 'runEvents')
  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: committeeInputSchema }) body: CommitteeInput) {
    return this.committee.create(user, body);
  }

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get(':id')
  get(@Param('id', { schema: idSchema }) id: number, @CurrentUser() user: AuthUser | null) {
    return this.committee.get(id, user);
  }

  @Can(RolePolicy, 'runEvents')
  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: committeeInputSchema }) body: CommitteeInput,
  ) {
    return this.committee.update(user, id, body);
  }

  @Can(RolePolicy, 'administer')
  @Post(':id/approve')
  @HttpCode(200)
  approve(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.committee.approve(user, id);
  }

  @Can(RolePolicy, 'administer')
  @Post(':id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: reasonSchema }) body: z.infer<typeof reasonSchema>,
  ) {
    return this.committee.reject(user, id, body.reason);
  }
}
