import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { RolePolicy } from '../auth/role.policy.js';
import { ImageUploadService } from '../uploads/image-upload.service.js';
import type { AuthUser } from '../users/user.types.js';
import { postInputSchema, PostsService, postTypeSchema, type PostInput } from './posts.service.js';

const idSchema = z.coerce.number().int().positive();
const listSchema = z.object({ type: postTypeSchema, page: z.coerce.number().int().min(1).max(1000).default(1) });
const createSchema = postInputSchema.extend({ type: postTypeSchema });
const feedbackSchema = z.object({
  feedback: z.string().trim().max(500).transform((v) => v || null).nullable().default(null),
});

@Controller('posts')
export class PostsController {
  constructor(
    private readonly posts: PostsService,
    private readonly images: ImageUploadService,
  ) {}

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get()
  list(@Query({ schema: listSchema }) q: z.infer<typeof listSchema>, @CurrentUser() user: AuthUser | null) {
    return this.posts.list(q.type, q.page, user);
  }

  @Can.Anyone()
  @Get('mine')
  mine(@CurrentUser() user: AuthUser) {
    return this.posts.mine(user);
  }

  /** Plan: moderators review posts (admins' own posts are auto-approved). */
  @Can(RolePolicy, 'runEvents')
  @Get('review')
  review() {
    return this.posts.reviewQueue();
  }

  @Can.Anyone()
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @Post('image-signature')
  @HttpCode(200)
  imageSignature(@CurrentUser('id') userId: number) {
    return this.images.sign('post', userId);
  }

  @Can.Anyone()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post()
  create(@CurrentUser() user: AuthUser, @Body({ schema: createSchema }) body: z.infer<typeof createSchema>) {
    const { type, ...input } = body;
    return this.posts.create(user, type, input);
  }

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get(':id')
  get(@Param('id', { schema: idSchema }) id: number, @CurrentUser() user: AuthUser | null) {
    return this.posts.get(id, user);
  }

  @Can.Anyone()
  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: postInputSchema }) body: PostInput,
  ) {
    return this.posts.update(user, id, body);
  }

  @Can.Anyone()
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number) {
    return this.posts.deleteOwn(user, id);
  }

  @Can(RolePolicy, 'runEvents')
  @Post(':id/approve')
  @HttpCode(200)
  approve(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number, @Body({ schema: feedbackSchema }) b: z.infer<typeof feedbackSchema>) {
    return this.posts.decide(user, id, 'approve', b.feedback);
  }

  @Can(RolePolicy, 'runEvents')
  @Post(':id/reject')
  @HttpCode(200)
  reject(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number, @Body({ schema: feedbackSchema }) b: z.infer<typeof feedbackSchema>) {
    return this.posts.decide(user, id, 'reject', b.feedback);
  }

  /** Moderators delete any achievement or blog for good; `feedback` is the reason sent to the author. */
  @Can(RolePolicy, 'runEvents')
  @Post(':id/delete')
  @HttpCode(204)
  deleteByModerator(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: number, @Body({ schema: feedbackSchema }) b: z.infer<typeof feedbackSchema>) {
    return this.posts.deleteByModerator(user, id, b.feedback);
  }
}
