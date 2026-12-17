import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ description: 'The token from the link of the mail.' })
  @IsString()
  @Length(43, 43)
  token: string;
}
