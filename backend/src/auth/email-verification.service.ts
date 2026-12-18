import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { EnvironmentVariables } from '../config/env.validation.js';
import { EmailTokenPurpose } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000; // 24h

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);
  private readonly publicUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.publicUrl = config.get('PUBLIC_URL', { infer: true });
  }

  async send(user: { id: string; email: string }): Promise<void> {
    const token = randomBytes(32).toString('base64url');

    await this.prisma.emailToken.create({
      data: {
        userId: user.id,
        purpose: EmailTokenPurpose.VERIFY_EMAIL,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + TOKEN_LIFETIME_MS),
      },
    });

    const link = new URL('/auth/verify-email', this.publicUrl);
    link.searchParams.set('token', token);

    await this.mail.send({
      to: user.email,
      subject: 'Confirm your email address',
      text: [
        'Welcome to Esgourde!',
        '',
        'Open this link to confirm your email address (valid for 24 hours):',
        link.href,
        '',
        'If you did not create an account, you can ignore this mail.',
      ].join('\n'),
    });
  }

  async verify(token: string): Promise<void> {
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.emailToken.updateMany({
        where: {
          tokenHash: hashToken(token),
          purpose: EmailTokenPurpose.VERIFY_EMAIL,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (count === 0) {
        throw new BadRequestException('This link is invalid or has expired.');
      }

      const { userId } = await tx.emailToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(token) },
        select: { userId: true },
      });

      await tx.user.update({
        where: { id: userId },
        data: { emailVerifiedAt: now },
      });

      await tx.emailToken.updateMany({
        where: {
          userId,
          purpose: EmailTokenPurpose.VERIFY_EMAIL,
          usedAt: null,
        },
        data: { usedAt: now },
      });
    });
  }

  async resend(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, emailVerifiedAt: true },
    });
    if (!user || user.emailVerifiedAt) {
      return;
    }

    this.send(user).catch((error: unknown) => {
      this.logger.error(
        `Could not send the verification mail of user ${user.id}`,
        error instanceof Error ? error.stack : undefined,
      );
    });
  }
}
