import { ConfigType } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { appConfig } from './config/configuration';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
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

  const { port } = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
  await app.listen(port);
  // Internal port only: the public entry point is Nginx over HTTPS
  Logger.log(
    `SENTINEL backend listening on internal port ${port}`,
    'Bootstrap',
  );
}

void bootstrap();
