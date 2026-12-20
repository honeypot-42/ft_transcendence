import { ConfigType } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { appConfig } from './config/configuration';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap(): Promise<void> {
  // Typed as Express so Express-only settings (app.disable) are available
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);

  const { port } = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
  await app.listen(port);
  // Internal port only: the public entry point is Nginx over HTTPS
  Logger.log(
    `SENTINEL backend listening on internal port ${port}`,
    'Bootstrap',
  );
}

void bootstrap();
