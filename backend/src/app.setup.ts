import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';

/*
 * Global app configuration, shared by main.ts and the e2e tests.
 * createNestApplication() in the tests does not run main.ts, so anything
 * set up only there would be missing from what the tests exercise.
 */
export function configureApp(app: NestExpressApplication): void {
  // Express sends "X-Powered-By: Express" by default. It tells an attacker
  // which framework runs behind Nginx for free, so it is turned off.
  app.disable('x-powered-by');

  // Global validation pipe — enforces DTOs with class-validator
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip unknown properties
      forbidNonWhitelisted: true, // Throw on unknown properties
      transform: true, // Auto-transform payloads to DTO instances
    }),
  );

  // Global API prefix
  app.setGlobalPrefix('api/v1');

  // `node` is PID 1 in the prod image and Linux ignores signals sent to PID 1
  // unless the process handles them. This registers a SIGTERM handler that
  // closes the app (HTTP server, DB connections) so `docker stop` is immediate.
  app.enableShutdownHooks();
}
