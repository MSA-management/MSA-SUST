import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Number of proxies in front of the API (Vercel + Render = 2), so req.ip, and with it the
  // rate limits, is the visitor's IP and not the last proxy's. Unset locally: no proxy is trusted.
  const proxies = Number(process.env.TRUST_PROXY_HOPS ?? 0);
  if (proxies > 0) app.set('trust proxy', proxies);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',
    credentials: true,
  });
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
