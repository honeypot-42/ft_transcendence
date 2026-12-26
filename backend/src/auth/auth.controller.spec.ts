import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app.setup';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

// 'ñ' is 1 character but 2 bytes in UTF-8. Both have fewer than 72 characters,
// so @MaxLength(72) would accept them and bcrypt would cut the longer one.
const PASSWORD_72_BYTES = 'ñ'.repeat(36);
const PASSWORD_74_BYTES = 'ñ'.repeat(37);
const TOO_LONG_MESSAGE = 'password must be at most 72 bytes';

describe('AuthController password length', () => {
  let app: NestExpressApplication;
  const authService = { register: jest.fn(), login: jest.fn() };

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: JwtService, useValue: {} },
      ],
    }).compile();

    app = module.createNestApplication<NestExpressApplication>();
    // Same ValidationPipe and /api/v1 prefix as the real app
    configureApp(app);
    await app.init();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  const register = (password: string) =>
    request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ username: 'ana', email: 'ana@example.com', password });

  const login = (password: string) =>
    request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'ana@example.com', password });

  it('register rejects a 74-byte password with only 37 characters', async () => {
    const res = await register(PASSWORD_74_BYTES).expect(400);

    expect(res.body).toMatchObject({ message: [TOO_LONG_MESSAGE] });
    expect(authService.register).not.toHaveBeenCalled();
  });

  it('register accepts a password of exactly 72 bytes', async () => {
    await register(PASSWORD_72_BYTES).expect(201);

    expect(authService.register).toHaveBeenCalledTimes(1);
  });

  it('login rejects a 74-byte password with only 37 characters', async () => {
    const res = await login(PASSWORD_74_BYTES).expect(400);

    expect(res.body).toMatchObject({ message: [TOO_LONG_MESSAGE] });
    expect(authService.login).not.toHaveBeenCalled();
  });

  it('login does not reveal the minimum length', async () => {
    authService.login.mockRejectedValue(new UnauthorizedException());

    // 401 like any wrong password, not a 400 from the validation
    await login('x').expect(401);
  });
});
