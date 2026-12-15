import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { Authenticate, CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { RolePolicy } from '../auth/role.policy.js';
import { ImageUploadService } from '../uploads/image-upload.service.js';
import type { AuthUser } from '../users/user.types.js';
import { BudgetService } from './budget.service.js';
import {
  budgetItemSchema,
  eventInputSchema,
  idSchema,
  MFS_PROVIDERS,
  paymentSchema,
  reasonSchema,
  registrantsQuerySchema,
  updateNoteSchema,
  type BudgetItemInput,
  type EventInput,
  type ReasonInput,
  type UpdateNoteInput,
} from './events.schemas.js';
import { EventsService } from './events.service.js';
import { RegistrationsService } from './registrations.service.js';

const listQuerySchema = z.object({ when: z.enum(['upcoming', 'past']).default('upcoming') });
const registerSchema = z.object({ payment: paymentSchema.nullable().default(null) });

/**
 * Roles (plan.md): visitors read; members register; moderators create, edit, cancel, post
 * notes and verify payments; admins approve or reject events and edits.
 */
@Controller('events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly registrations: RegistrationsService,
    private readonly images: ImageUploadService,
    private readonly budget: BudgetService,
  ) {}

  // ----- Public -----

  @Public()
  @Get()
  list(@Query({ schema: listQuerySchema }) query: z.infer<typeof listQuerySchema>) {
    return this.events.list(query.when);
  }

  @Public()
  @Get('providers')
  providers() {
    return MFS_PROVIDERS;
  }

  // ----- Staff (static paths before ':id') -----

  /** Events waiting for approval, rejected, or with a pending edit. */
  @Can(RolePolicy, 'moderate')
  @Get('review')
  review() {
    return this.events.listInReview();
  }

  @Can(RolePolicy, 'runEvents')
  @Get('payments')
  payments() {
    return this.registrations.paymentQueue();
  }

  @Can(RolePolicy, 'runEvents')
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post('cover-signature')
  @HttpCode(200)
  coverSignature(@CurrentUser('id') userId: number) {
    return this.images.sign('event', userId);
  }

  @Can(RolePolicy, 'runEvents')
  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: eventInputSchema }) body: EventInput) {
    return this.events.create(user, body);
  }

  // ----- One event -----

  /** Visitors see published/cancelled events; signed-in members also see their registration. */
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get(':id')
  get(@Param('id', { schema: idSchema }) id: number, @CurrentUser() user: AuthUser | null) {
    return this.events.get(id, user);
  }

  @Can(RolePolicy, 'runEvents')
  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: eventInputSchema }) body: EventInput,
  ) {
    return this.events.update(user, id, body);
  }

  /** Delete for good (any state); registrants are notified. Moderators and admins. */
  @Can(RolePolicy, 'moderate')
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.events.remove(user, id);
  }

  @Can(RolePolicy, 'runEvents')
  @Post(':id/registration/close')
  closeRegistration(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.events.setRegistrationClosed(user, id, true);
  }

  @Can(RolePolicy, 'runEvents')
  @Post(':id/registration/open')
  openRegistration(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.events.setRegistrationClosed(user, id, false);
  }

  @Can(RolePolicy, 'runEvents')
  @Post(':id/cancel')
  @HttpCode(204)
  cancel(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.events.cancel(user, id);
  }

  @Can(RolePolicy, 'runEvents')
  @Post(':id/updates')
  addUpdate(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateNoteSchema }) body: UpdateNoteInput,
  ) {
    return this.events.addUpdate(user, id, body.text);
  }

  @Can(RolePolicy, 'administer')
  @Post(':id/approve')
  @HttpCode(200)
  approve(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.events.approve(user, id);
  }

  @Can(RolePolicy, 'administer')
  @Post(':id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: reasonSchema }) body: ReasonInput,
  ) {
    return this.events.reject(user, id, body.reason);
  }

  // ----- Registration (member) -----

  @Can.Anyone()
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post(':id/register')
  @HttpCode(200)
  register(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: registerSchema }) body: z.infer<typeof registerSchema>,
  ) {
    return this.registrations.register(user, id, body.payment);
  }

  @Can.Anyone()
  @Delete(':id/registration')
  @HttpCode(204)
  cancelRegistration(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.registrations.cancel(user, id);
  }

  // ----- Registrants (moderator) -----

  @Can(RolePolicy, 'runEvents')
  @Get(':id/registrants')
  registrants(
    @Param('id', { schema: idSchema }) id: number,
    @Query({ schema: registrantsQuerySchema }) query: z.infer<typeof registrantsQuerySchema>,
  ) {
    return this.registrations.registrants(id, query.search);
  }

  @Can(RolePolicy, 'runEvents')
  @Get(':id/registrants.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async registrantsCsv(@Param('id', { schema: idSchema }) id: number) {
    const csv = await this.registrations.csv(id);
    return new StreamableFile(Buffer.from(csv, 'utf8'), {
      disposition: `attachment; filename="event-${id}-registrants.csv"`,
    });
  }

  // ---------- Budget (moderators keep it, admins read it, segment heads their segment) ----------

  @Can.Anyone()
  @Get(':id/budget')
  budgetOf(@CurrentUser() viewer: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.budget.get(viewer, id);
  }

  @Can.Anyone()
  @Post(':id/budget')
  addBudgetItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: budgetItemSchema }) body: BudgetItemInput,
  ) {
    return this.budget.add(actor, id, body);
  }

  @Can.Anyone()
  @Put(':id/budget/:itemId')
  updateBudgetItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('itemId', { schema: idSchema }) itemId: number,
    @Body({ schema: budgetItemSchema }) body: BudgetItemInput,
  ) {
    return this.budget.update(actor, id, itemId, body);
  }

  @Can.Anyone()
  @Delete(':id/budget/:itemId')
  @HttpCode(204)
  removeBudgetItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Param('itemId', { schema: idSchema }) itemId: number,
  ) {
    return this.budget.remove(actor, id, itemId);
  }
}
