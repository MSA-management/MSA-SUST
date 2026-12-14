import { Controller, Get, Header, Param, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, inArray } from 'drizzle-orm';
import type { Request } from 'express';
import type { Database } from '../db/database.js';
import { events } from '../db/schema.js';
import { idSchema } from './events.schemas.js';

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Dhaka',
});

/**
 * Link previews for Facebook and WhatsApp. Their crawlers don't run JavaScript, so the
 * single-page app can't give them a title or image. This tiny page carries the Open Graph
 * tags and sends people on to the real event page.
 */
@Public()
@Controller('share')
export class ShareController {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly config: ConfigService,
  ) {}

  @Get('events/:id')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=300')
  async event(@Param('id', { schema: idSchema }) id: number, @Req() req: Request) {
    const frontend = this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:5173';
    const target = `${frontend}/events/${id}`;
    const [event] = await this.db
      .select({
        title: events.title,
        venue: events.venue,
        startsAt: events.startsAt,
        coverUrl: events.coverUrl,
        status: events.status,
      })
      .from(events)
      .where(and(eq(events.id, id), inArray(events.status, ['published', 'cancelled'])));

    const title = event ? event.title : 'Mymensingh Student Association';
    const description = event
      ? `${event.status === 'cancelled' ? 'Cancelled · ' : ''}${dateFormat.format(event.startsAt)} · ${event.venue}`
      : 'Events of the Mymensingh Student Association';
    const selfUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

    return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<title>${escape(title)}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="Mymensingh Student Association">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${escape(selfUrl)}">
${event?.coverUrl ? `<meta property="og:image" content="${escape(event.coverUrl)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=${escape(target)}">
</head><body><p><a href="${escape(target)}">${escape(title)}</a></p></body></html>`;
  }
}
