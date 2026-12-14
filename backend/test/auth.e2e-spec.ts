import { randomUUID } from 'node:crypto';
import { StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import type { Database } from '../src/db/database.js';
import { departments, upazilas, users } from '../src/db/schema.js';

/**
 * Signs up, reads /auth/me, logs out and logs back in through the real routes and
 * the real database. Creates its own list rows and deletes everything afterwards.
 */
describe('Auth (e2e)', () => {
  const origin = 'http://localhost:5173';
  const tag = randomUUID().slice(0, 8);
  const username = `e2e_${tag}`;
  let app: INestApplication;
  let db: Database;
  let departmentId: number;
  let upazilaId: number;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 })) // fast hashes in tests
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();

    db = app.get<Database>(getDrizzleToken());
    [{ id: departmentId }] = await db.insert(departments).values({ name: `e2e-dep-${tag}` }).returning();
    [{ id: upazilaId }] = await db.insert(upazilas).values({ name: `e2e-upa-${tag}` }).returning();
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.username, username));
    await db.delete(departments).where(eq(departments.id, departmentId));
    await db.delete(upazilas).where(eq(upazilas.id, upazilaId));
    await app.close();
  });

  it('registers, keeps the session, logs out and logs in', async () => {
    const server = app.getHttpServer();
    // The session cookie is Secure. Browsers send it to http://localhost, but supertest's
    // cookie jar won't over plain HTTP, so the test forwards it by hand.
    const cookieFrom = (res: request.Response) => String(res.headers['set-cookie']).split(';')[0]!;

    const registered = await request(server)
      .post('/auth/register')
      .set('Origin', origin)
      .send({
        fullName: 'E2E User',
        username,
        email: `${username}@example.com`,
        session: '2020-21',
        departmentId,
        upazilaId,
        password: 'secret1',
        confirmPassword: 'secret1',
      })
      .expect(201);
    expect(registered.body.username).toBe(username);
    expect(registered.body.passwordHash).toBeUndefined();

    let cookie = cookieFrom(registered);
    expect(cookie).toMatch(/^__Host-sid=/);

    const me = await request(server).get('/auth/me').set('Cookie', cookie).expect(200);
    expect(me.body.role).toBe('member');

    await request(server).post('/auth/logout').set('Origin', origin).set('Cookie', cookie).expect(204);
    await request(server).get('/auth/me').set('Cookie', cookie).expect(401);

    const login = await request(server)
      .post('/auth/login')
      .set('Origin', origin)
      .send({ login: username.toUpperCase(), password: 'secret1' })
      .expect(200);
    cookie = cookieFrom(login);
    await request(server).get('/auth/me').set('Cookie', cookie).expect(200);
  });

  it('rejects a wrong password with a generic message', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Origin', origin)
      .send({ login: username, password: 'wrong-password' })
      .expect(401);
    expect(res.body.message).toBe('Invalid username/email or password');
  });
});
