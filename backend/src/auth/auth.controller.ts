import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService, type RegisteredUser } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { EmailVerificationService } from './email-verification.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  @Post('register')
  @ApiCreatedResponse({ description: 'The account is created.' })
  @ApiBadRequestResponse({ description: 'The data sent is invalid.' })
  @ApiConflictResponse({ description: 'This email is already used.' })
  register(@Body() dto: RegisterDto): Promise<RegisteredUser> {
    return this.auth.register(dto);
  }

  @Get('verify-email')
  @ApiOkResponse({ description: 'The email address is verified.' })
  @ApiBadRequestResponse({ description: 'The link is invalid or expired.' })
  async verifyEmail(
    @Query() { token }: VerifyEmailDto,
  ): Promise<{ message: string }> {
    await this.emailVerification.verify(token);
    return { message: 'Your email address is verified.' };
  }
}
