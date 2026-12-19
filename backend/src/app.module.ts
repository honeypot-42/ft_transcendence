import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { join } from 'node:path';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import cookieParser from 'cookie-parser';
import {
  appConfig,
  databaseConfig,
  elasticsearchConfig,
  jwtConfig,
} from './config/configuration';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AttacksModule } from './attacks/attacks.module';
import { WebsocketModule } from './websocket/websocket.module';
import { ElasticsearchModule } from './elasticsearch/elasticsearch.module';
import { HealthModule } from './health/health.module';
import { configSchema } from './config/config.schema';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Always inside Docker: every value comes from compose, no .env is read
      ignoreEnvFile: true,
      load: [appConfig, databaseConfig, jwtConfig, elasticsearchConfig],
      validationSchema: configSchema,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('database.url'),
        autoLoadEntities: true,
        migrations: [join(__dirname, 'database', 'migrations', '*.js')],
        migrationsRun: true,
        synchronize: false,
      }),
    }),
    AuthModule,
    UsersModule,
    AttacksModule,
    WebsocketModule,
    ElasticsearchModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(cookieParser()).forRoutes('{*path}');
  }
}
