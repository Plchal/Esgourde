import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';

export interface HealthStatus {
  status: 'ok';
}

/**
 * Liveness probe, used by the Docker healthcheck and the load tests.
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOkResponse({ description: 'The server is up.' })
  check(): HealthStatus {
    return { status: 'ok' };
  }
}
