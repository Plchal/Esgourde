import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase } from './utils/database.js';

describe('POST /auth/register (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;

  const alice = {
    email: 'alice@example.com',
    password: 'motdepasse123',
    displayName: 'Alice',
  };

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    prisma = app.get(PrismaService);
  });

  // Each test starts from empty tables.
  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates the account and never returns the password', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send(alice)
      .expect(201);

    expect(res.body).toEqual({
      id: expect.any(String),
      email: 'alice@example.com',
      displayName: 'Alice',
    });
  });

  it('stores the email in lower case and the password hashed', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...alice, email: '  Alice@Example.COM ' })
      .expect(201);

    const user = await prisma.user.findFirstOrThrow({
      include: { profile: true },
    });
    expect(user.email).toBe('alice@example.com');
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(user.profile?.displayName).toBe('Alice');
  });

  it('refuses an email already used, whatever its case', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send(alice)
      .expect(201);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...alice, email: 'ALICE@example.com' })
      .expect(409);

    expect(await prisma.user.count()).toBe(1);
  });

  it('refuses invalid data and unknown fields', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'not-an-email',
        password: 'short',
        displayName: 'A',
        emailVerifiedAt: '2026-01-01',
      })
      .expect(400);

    expect(res.body.message).toContain(
      'property emailVerifiedAt should not exist',
    );
    expect(await prisma.user.count()).toBe(0);
  });
});
