import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailVerificationService } from './email-verification.service.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, EmailVerificationService],
})
export class AuthModule {}
