import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
  ApiAcceptedResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import {
  AuthService,
  type RegisteredUser,
  type LoginResult,
} from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { ResendVerificationDto } from './dto/resend-verification.dto.js';
import { EmailVerificationService } from './email-verification.service.js';
import { LoginDto } from './dto/login.dto.js';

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

  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({
    description: 'A new link is sent if the account needs one.',
  })
  @ApiBadRequestResponse({ description: 'The email is invalid.' })
  async resendVerification(
    @Body() { email }: ResendVerificationDto,
  ): Promise<{ message: string }> {
    await this.emailVerification.resend(email);
    return {
      message: 'If this account needs it, a new link has been sent by mail.',
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'The access token of the user.' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password.' })
  @ApiForbiddenResponse({ description: 'The email is not verified yet.' })
  login(@Body() dto: LoginDto): Promise<LoginResult> {
    return this.auth.login(dto);
  }
}
