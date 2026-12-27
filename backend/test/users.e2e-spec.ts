import { randomUUID } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';

const ME = '/api/v1/users/me';
const PASSWORD = 'correct horse battery';

describe('Users (e2e)', () => {
  let app: NestExpressApplication;

  // Registers a new user, logs in and returns their data and access cookie
  async function signUp() {
    const username = `u_${randomUUID().slice(0, 8)}`;
    const credentials = {
      email: `${username}@example.com`,
      password: PASSWORD,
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

  const getMe = (cookie: string) =>
    request(app.getHttpServer()).get(ME).set('Cookie', cookie);
  const getUser = (cookie: string, username: string) =>
    request(app.getHttpServer())
      .get(`/api/v1/users/${username}`)
      .set('Cookie', cookie);
  const patchMe = (cookie: string, body: object) =>
    request(app.getHttpServer()).patch(ME).set('Cookie', cookie).send(body);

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

      const res = await getMe(cookie).expect(200);

      expect(res.body).toEqual({
        ...user,
        role: 'viewer',
        display_name: null,
        bio: null,
        avatar_url: null,
      });
    });
  });

  describe('PATCH /users/me', () => {
    it('returns 401 without a cookie', () => {
      return request(app.getHttpServer())
        .patch(ME)
        .send({ bio: 'hi' })
        .expect(401);
    });

    it('changes only the fields it receives', async () => {
      const { cookie, ...user } = await signUp();
      await patchMe(cookie, { display_name: 'Ana', bio: 'Hi' }).expect(200);

      const res = await patchMe(cookie, { bio: 'Bye' }).expect(200);

      const expected = {
        ...user,
        role: 'viewer',
        display_name: 'Ana',
        bio: 'Bye',
        avatar_url: null,
      };
      expect(res.body).toEqual(expected);
      await getMe(cookie).expect(200, expected);
    });

    it('accepts an empty body and changes nothing', async () => {
      const { cookie } = await signUp();
      const before = await getMe(cookie).expect(200);

      await patchMe(cookie, {}).expect(200, before.body as object);
    });

    it.each([[null], [''], ['   ']])(
      'empties display_name and bio with %j',
      async (empty) => {
        const { cookie } = await signUp();
        await patchMe(cookie, { display_name: 'Ana', bio: 'Hi' }).expect(200);

        const res = await patchMe(cookie, {
          display_name: empty,
          bio: empty,
        }).expect(200);

        expect(res.body).toMatchObject({ display_name: null, bio: null });
      },
    );

    it('trims the texts and lowercases the email', async () => {
      const { cookie, email } = await signUp();

      const res = await patchMe(cookie, {
        display_name: '  Ana  ',
        bio: ' line 1\nline 2 ',
        email: ` NEW_${email.toUpperCase()} `,
        current_password: PASSWORD,
      }).expect(200);

      expect(res.body).toMatchObject({
        display_name: 'Ana',
        bio: 'line 1\nline 2',
        email: `new_${email}`,
      });
    });

    it('accepts texts of exactly the maximum length', async () => {
      const { cookie } = await signUp();

      await patchMe(cookie, {
        display_name: '😀'.repeat(50),
        bio: 'ñ'.repeat(500),
      }).expect(200);
    });

    it.each([
      ['a role', { role: 'admin' }],
      ['a username', { username: 'other' }],
      ['a null email', { email: null }],
      ['an invalid email', { email: 'not-an-email' }],
      ['a display_name of 51 characters', { display_name: 'a'.repeat(51) }],
      ['50 emojis of 2 characters', { display_name: '❤️'.repeat(50) }],
      ['a display_name with a line break', { display_name: 'a\nb' }],
      ['a display_name that is not a text', { display_name: 123 }],
      ['a bio of 501 characters', { bio: 'a'.repeat(501) }],
      ['a bio with a null byte', { bio: 'a\u0000b' }],
    ])('returns 400 with %s', async (_name, body) => {
      const { cookie } = await signUp();
      const before = await getMe(cookie).expect(200);

      await patchMe(cookie, body).expect(400);

      await getMe(cookie).expect(200, before.body as object);
    });

    it('returns 409 if the email belongs to another user', async () => {
      const other = await signUp();
      const { cookie, email } = await signUp();

      await patchMe(cookie, {
        email: other.email.toUpperCase(),
        current_password: PASSWORD,
      }).expect(409);

      const res = await getMe(cookie).expect(200);
      expect(res.body).toMatchObject({ email });
    });

    it.each([
      ['without the password', {}],
      ['with a null password', { current_password: null }],
      ['with a wrong password', { current_password: 'not my password' }],
    ])('returns 403 to an email change %s', async (_name, password) => {
      const { cookie, email } = await signUp();

      await patchMe(cookie, { email: `new_${email}`, ...password }).expect(403);

      const res = await getMe(cookie).expect(200);
      expect(res.body).toMatchObject({ email });
    });

    it('does not ask for the password if the email stays the same', async () => {
      const { cookie, email } = await signUp();

      await patchMe(cookie, { email, bio: 'Hi' }).expect(200);
    });

    it('keeps both changes when two requests arrive at once', async () => {
      const { cookie } = await signUp();

      await Promise.all([
        patchMe(cookie, { display_name: 'Ana' }).expect(200),
        patchMe(cookie, { bio: 'Hi' }).expect(200),
      ]);

      const res = await getMe(cookie).expect(200);
      expect(res.body).toMatchObject({ display_name: 'Ana', bio: 'Hi' });
    });
  });

  describe('GET /users/:username', () => {
    it('returns 401 without a cookie', async () => {
      const { username } = await signUp();

      await request(app.getHttpServer())
        .get(`/api/v1/users/${username}`)
        .expect(401);
    });

    // toEqual checks the exact fields: the email must never be here
    it('returns only the public data of another user', async () => {
      const other = await signUp();
      await patchMe(other.cookie, { display_name: 'Luis' }).expect(200);
      const { cookie } = await signUp();

      const res = await getUser(cookie, other.username).expect(200);

      expect(res.body).toEqual({
        username: other.username,
        role: 'viewer',
        display_name: 'Luis',
        bio: null,
        avatar_url: null,
        created_at: expect.any(String) as string,
      });
    });

    it('finds the user in uppercase too', async () => {
      const { cookie, username } = await signUp();

      const res = await getUser(cookie, username.toUpperCase()).expect(200);

      expect(res.body).toMatchObject({ username });
    });

    it('returns 404 if the user does not exist', async () => {
      const { cookie } = await signUp();

      await getUser(cookie, 'nobody-has-this-name').expect(404);
    });

    it.each([
      ['a short username', 'ab'],
      ['a long username', 'a'.repeat(51)],
      ['a dot', 'ana.garcia'],
      ['a null byte', 'ana%00'],
    ])('returns 400 with %s', async (_name, username) => {
      const { cookie } = await signUp();

      await getUser(cookie, username).expect(400);
    });
  });
});
