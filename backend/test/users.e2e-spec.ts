import { randomUUID } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';

const ME = '/api/v1/users/me';

describe('Users (e2e)', () => {
  let app: NestExpressApplication;

  // Registers a new user, logs in and returns their data and access cookie
  async function signUp() {
    const username = `u_${randomUUID().slice(0, 8)}`;
    const credentials = {
      email: `${username}@example.com`,
      password: 'correct horse battery',
    };
    const registered = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ username, ...credentials })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send(credentials)
      .expect(200);
    const cookies = login.headers['set-cookie'] as unknown as string[];

    return {
      id: (registered.body as { id: string }).id,
      username,
      email: credentials.email,
      cookie: cookies.find((c) => c.startsWith('access_token='))!,
    };
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /users/me', () => {
    it('returns 401 without a cookie', () => {
      return request(app.getHttpServer()).get(ME).expect(401);
    });

    // toEqual checks the exact fields: any extra one makes it fail
    it('returns the own profile and nothing else', async () => {
      const { cookie, ...user } = await signUp();

      const res = await request(app.getHttpServer())
        .get(ME)
        .set('Cookie', cookie)
        .expect(200);

      expect(res.body).toEqual({ ...user, role: 'viewer' });
    });
  });
});
