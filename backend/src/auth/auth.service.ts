import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from 'argon2';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { EmailVerificationService } from './email-verification.service.js';
import { LoginDto } from './dto/login.dto.js';

export interface RegisteredUser {
  id: string;
  email: string;
  displayName: string;
}

export interface LoginResult {
  accessToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailVerification: EmailVerificationService,
    private readonly jwt: JwtService,
  ) {}

  private readonly dummyHash = hash('not-the-password-of-anyone');

  async register(dto: RegisterDto): Promise<RegisteredUser> {
    const passwordHash = await hash(dto.password);
    const user = await this.createUser(dto, passwordHash);

    try {
      await this.emailVerification.send(user);
    } catch (error) {
      this.logger.error(
        `Could not send the verification mail of user ${user.id}`,
        error instanceof Error ? error.stack : undefined,
      );
    }

    return { id: user.id, email: user.email, displayName: dto.displayName };
  }

  async login(dto: LoginDto): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, passwordHash: true, emailVerifiedAt: true },
    });

    const passwordHash = user?.passwordHash ?? (await this.dummyHash);
    const passwordOk = await verify(passwordHash, dto.password);
    if (!user?.passwordHash || !passwordOk) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!user.emailVerifiedAt) {
      throw new ForbiddenException('Verify your email address first.');
    }

    const accessToken = await this.jwt.signAsync({ sub: user.id });
    return { accessToken };
  }

  private async createUser(dto: RegisterDto, passwordHash: string) {
    try {
      return await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          profile: { create: { displayName: dto.displayName } },
        },
        select: { id: true, email: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('This email is already used.');
      }
      throw error;
    }
  }
}
