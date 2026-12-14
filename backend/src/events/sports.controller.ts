import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { AuthUser } from '../users/user.types.js';
import {
  applicationDecisionSchema,
  idSchema,
  teamApplicationSchema,
  type ApplicationDecision,
  type TeamApplicationInput,
  matchSchema,
  playerSchema,
  sportTeamSchema,
  teamSetupSchema,
  type MatchInput,
  type PlayerInput,
} from './events.schemas.js';
import { SportsService } from './sports.service.js';

/** Teams and match schedule of a sports event. Editing is checked in the service (conveners). */
@Controller('events/:id/sports')
export class SportsController {
  constructor(private readonly sports: SportsService) {}

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get()
  get(@Param('id', { schema: idSchema }) id: number, @CurrentUser() viewer: AuthUser | null) {
    return this.sports.get(id, viewer);
  }

  @Can.Anyone()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('applications')
  apply(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: teamApplicationSchema }) body: TeamApplicationInput,
  ) {
    return this.sports.apply(user, id, body);
  }

  @Can.Anyone()
  @Delete('applications/mine')
  @HttpCode(204)
  withdraw(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.sports.withdrawApplication(user, id);
  }

  @Can.Anyone()
  @Patch('applications/:applicationId')
  decide(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('applicationId', { schema: idSchema }) applicationId: number,
    @Body({ schema: applicationDecisionSchema }) body: ApplicationDecision,
  ) {
    return this.sports.decide(actor, id, applicationId, body);
  }

  @Can.Anyone()
  @Post('teams/setup')
  setup(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: teamSetupSchema }) body: { count: number },
  ) {
    return this.sports.setupTeams(actor, id, body.count);
  }

  @Can.Anyone()
  @Post('teams')
  addTeam(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: sportTeamSchema }) body: { name: string },
  ) {
    return this.sports.addTeam(actor, id, body.name);
  }

  @Can.Anyone()
  @Put('teams/:teamId')
  renameTeam(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('teamId', { schema: idSchema }) teamId: number,
    @Body({ schema: sportTeamSchema }) body: { name: string },
  ) {
    return this.sports.renameTeam(actor, id, teamId, body.name);
  }

  @Can.Anyone()
  @Delete('teams/:teamId')
  @HttpCode(204)
  removeTeam(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('teamId', { schema: idSchema }) teamId: number,
  ) {
    return this.sports.removeTeam(actor, id, teamId);
  }

  @Can.Anyone()
  @Post('teams/:teamId/players')
  addPlayer(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('teamId', { schema: idSchema }) teamId: number,
    @Body({ schema: playerSchema }) body: PlayerInput,
  ) {
    return this.sports.addPlayer(actor, id, teamId, body);
  }

  @Can.Anyone()
  @Delete('players/:playerId')
  @HttpCode(204)
  removePlayer(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('playerId', { schema: idSchema }) playerId: number,
  ) {
    return this.sports.removePlayer(actor, id, playerId);
  }

  @Can.Anyone()
  @Post('shuffle')
  shuffle(@CurrentUser() actor: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.sports.shuffle(actor, id);
  }

  @Can.Anyone()
  @Post('matches')
  addMatch(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: matchSchema }) body: MatchInput,
  ) {
    return this.sports.addMatch(actor, id, body);
  }

  @Can.Anyone()
  @Post('matches/round-robin')
  roundRobin(@CurrentUser() actor: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.sports.generateRoundRobin(actor, id);
  }

  @Can.Anyone()
  @Put('matches/:matchId')
  updateMatch(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('matchId', { schema: idSchema }) matchId: number,
    @Body({ schema: matchSchema }) body: MatchInput,
  ) {
    return this.sports.updateMatch(actor, id, matchId, body);
  }

  @Can.Anyone()
  @Delete('matches/:matchId')
  @HttpCode(204)
  removeMatch(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('matchId', { schema: idSchema }) matchId: number,
  ) {
    return this.sports.removeMatch(actor, id, matchId);
  }

  @Can.Anyone()
  @Delete('matches')
  @HttpCode(204)
  clearMatches(@CurrentUser() actor: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.sports.clearMatches(actor, id);
  }
}
