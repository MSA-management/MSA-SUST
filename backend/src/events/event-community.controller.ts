import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { RolePolicy } from '../auth/role.policy.js';
import type { AuthUser } from '../users/user.types.js';
import { CommunityService } from './community.service.js';
import {
  addTeamMemberSchema,
  attendanceSchema,
  commentSchema,
  convenerSchema,
  feedbackSchema,
  idSchema,
  recapSchema,
  registrantsQuerySchema,
  segmentSchema,
  volunteerDecisionSchema,
  volunteerSchema,
  type CommentInput,
  type FeedbackInput,
  type RecapInput,
  type SegmentInput,
  type VolunteerDecision,
} from './events.schemas.js';
import { TeamService } from './team.service.js';

/**
 * Everything around an event besides the event itself: the organising team (segments,
 * volunteers), door check-in, discussion, feedback and the recap.
 */
@Controller('events/:id')
export class EventCommunityController {
  constructor(
    private readonly team: TeamService,
    private readonly community: CommunityService,
  ) {}

  // ---------- Organising team ----------

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get('team')
  getTeam(@Param('id', { schema: idSchema }) id: number, @CurrentUser() viewer: AuthUser | null) {
    return this.team.team(id, viewer);
  }

  @Can(RolePolicy, 'runEvents')
  @Post('conveners')
  addConvener(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: convenerSchema }) body: z.infer<typeof convenerSchema>,
  ) {
    return this.team.addConvener(actor, id, body.userId);
  }

  @Can(RolePolicy, 'runEvents')
  @Delete('conveners/:convenerId')
  @HttpCode(204)
  removeConvener(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('convenerId', { schema: idSchema }) convenerId: number,
  ) {
    return this.team.removeConvener(actor, id, convenerId);
  }

  @Can(RolePolicy, 'runEvents')
  @Post('segments')
  addSegment(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: segmentSchema }) body: SegmentInput,
  ) {
    return this.team.addSegment(actor, id, body);
  }

  @Can(RolePolicy, 'runEvents')
  @Put('segments/:segmentId')
  updateSegment(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('segmentId', { schema: idSchema }) segmentId: number,
    @Body({ schema: segmentSchema }) body: SegmentInput,
  ) {
    return this.team.updateSegment(actor, id, segmentId, body);
  }

  @Can(RolePolicy, 'runEvents')
  @Delete('segments/:segmentId')
  @HttpCode(204)
  removeSegment(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('segmentId', { schema: idSchema }) segmentId: number,
  ) {
    return this.team.removeSegment(actor, id, segmentId);
  }

  @Can.Anyone()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('volunteer')
  volunteer(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: volunteerSchema }) body: z.infer<typeof volunteerSchema>,
  ) {
    return this.team.volunteer(user, id, body.segmentId, body.note);
  }

  @Can.Anyone()
  @Delete('volunteer')
  @HttpCode(204)
  withdraw(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.team.withdraw(user, id);
  }

  @Can(RolePolicy, 'runEvents')
  @Post('volunteers')
  addMember(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: addTeamMemberSchema }) body: z.infer<typeof addTeamMemberSchema>,
  ) {
    return this.team.addMember(actor, id, body.segmentId, body.userId, body.isHead);
  }

  @Can(RolePolicy, 'runEvents')
  @Patch('volunteers/:volunteerId')
  decide(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('volunteerId', { schema: idSchema }) volunteerId: number,
    @Body({ schema: volunteerDecisionSchema }) body: VolunteerDecision,
  ) {
    return this.team.decide(actor, id, volunteerId, body);
  }

  @Can(RolePolicy, 'runEvents')
  @Delete('volunteers/:volunteerId')
  @HttpCode(204)
  removeVolunteer(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('volunteerId', { schema: idSchema }) volunteerId: number,
  ) {
    return this.team.removeVolunteer(actor, id, volunteerId);
  }

  // ---------- Check-in (moderators and accepted team members) ----------

  @Can.Anyone()
  @Get('checkin')
  checkinList(
    @CurrentUser() viewer: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Query({ schema: registrantsQuerySchema }) query: z.infer<typeof registrantsQuerySchema>,
  ) {
    return this.team.checkinList(viewer, id, query.search);
  }

  @Can.Anyone()
  @Patch('checkin/:registrationId')
  checkin(
    @CurrentUser() viewer: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('registrationId', { schema: idSchema }) registrationId: number,
    @Body({ schema: attendanceSchema }) body: { attended: boolean },
  ) {
    return this.team.checkin(viewer, id, registrationId, body.attended);
  }

  // ---------- Discussion (signed in) ----------

  @Can.Anyone()
  @Get('comments')
  comments(@CurrentUser() viewer: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.community.comments(viewer, id);
  }

  @Can.Anyone()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('comments')
  addComment(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: commentSchema }) body: CommentInput,
  ) {
    return this.community.addComment(user, id, body);
  }

  @Can.Anyone()
  @Delete('comments/:commentId')
  @HttpCode(204)
  removeComment(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('commentId', { schema: idSchema }) commentId: number,
  ) {
    return this.community.removeComment(user, id, commentId);
  }

  // ---------- Feedback ----------

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get('feedback')
  feedback(@Param('id', { schema: idSchema }) id: number, @CurrentUser() viewer: AuthUser | null) {
    return this.community.feedback(id, viewer);
  }

  @Can.Anyone()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Put('feedback')
  giveFeedback(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: feedbackSchema }) body: FeedbackInput,
  ) {
    return this.community.giveFeedback(user, id, body);
  }

  // ---------- Recap (moderators) ----------

  @Can(RolePolicy, 'runEvents')
  @Put('recap')
  saveRecap(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: recapSchema }) body: RecapInput,
  ) {
    return this.community.saveRecap(actor, id, body);
  }
}
