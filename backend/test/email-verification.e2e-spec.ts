import { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import type { MockInstance } from 'vitest';
import { createApp } from '../src/app.js';
import { MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase } from './utils/database.js';

describe('Email verification (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let sendMail: MockInstance<MailService['send']>;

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
    sendMail = vi.spyOn(app.get(MailService), 'send').mockResolvedValue();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    sendMail.mockClear();
  });

  afterAll(async () => {
    await app.close();
  });

  function http() {
    return request(app.getHttpServer());
  }

  function lastToken(): string {
    const mail = sendMail.mock.lastCall?.[0];
    const match = /token=([\w-]+)/.exec(mail?.text ?? '');
    if (!match) throw new Error('No verification link in the last mail.');
    return match[1];
  }

  async function register(): Promise<string> {
    await http().post('/auth/register').send(alice).expect(201);
    return lastToken();
  }

  function verify(token: string) {
    return http().get('/auth/verify-email').query({ token });
  }

  it('mails a link at registration, and stores only its hash', async () => {
    const token = await register();

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'alice@example.com' }),
    );
    const stored = await prisma.emailToken.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(token);
  });

  it('verifies the email with the link, only once', async () => {
    const token = await register();

    await verify(token).expect(200);
    await verify(token).expect(400);

    const user = await prisma.user.findFirstOrThrow();
    expect(user.emailVerifiedAt).toBeInstanceOf(Date);
  });

  it('refuses an expired link', async () => {
    const token = await register();
    await prisma.emailToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await verify(token).expect(400);

    const user = await prisma.user.findFirstOrThrow();
    expect(user.emailVerifiedAt).toBeNull();
  });

  it('refuses an unknown or malformed token', async () => {
    await register();

    await verify('a'.repeat(43)).expect(400);
    await verify('abc').expect(400);
  });

  it('lets only one of two simultaneous clicks use the link', async () => {
    const token = await register();

    const [first, second] = await Promise.all([verify(token), verify(token)]);

    expect([first.status, second.status].sort((a, b) => a - b)).toEqual([
      200, 400,
    ]);
  });

  it('resends a link that works, and the old one stops working', async () => {
    const oldToken = await register();

    await http()
      .post('/auth/resend-verification')
      .send({ email: 'ALICE@example.com' })
      .expect(202);
    await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(2));
    const newToken = lastToken();

    await verify(newToken).expect(200);
    await verify(oldToken).expect(400);
  });

  it('answers the same for an unknown or verified account, without mail', async () => {
    const token = await register();
    await verify(token).expect(200);
    sendMail.mockClear();

    const unknown = await http()
      .post('/auth/resend-verification')
      .send({ email: 'nobody@example.com' })
      .expect(202);
    const verified = await http()
      .post('/auth/resend-verification')
      .send({ email: 'alice@example.com' })
      .expect(202);

    expect(unknown.body).toEqual(verified.body);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
