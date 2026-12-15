import { Controller, Get } from '@nestjs/common';

export interface HealthStatus {
  status: 'ok';
}

/**
 * Liveness probe for the Docker healthcheck: GET /api/v1/health.
 *
 * It only says "the process is up and answering HTTP". It does not check
 * PostgreSQL or Elasticsearch: compose already waits for them to be healthy
 * before starting the backend, and a liveness probe that depends on other
 * services would mark the backend unhealthy for a problem it cannot fix.
 * Public on purpose and reveals nothing beyond "ok".
 */
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthStatus {
    return { status: 'ok' };
  }
}
