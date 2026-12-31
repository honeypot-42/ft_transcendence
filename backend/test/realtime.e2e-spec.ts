import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { io } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { AuthService } from './../src/auth/auth.service';
import { RealtimeGateway } from './../src/realtime/realtime.gateway';

// setup-env.ts sets DOMAIN=localhost
const ORIGIN = 'https://localhost';

// Extra "connect" packets sent through one connection
const FLOOD_SIZE = 500;

/*
 * The real handshake, end to end: real Socket.io client, real HTTP server,
 * real login against PostgreSQL. Nginx is not in between, so the client
 * talks plain ws:// to the app; the headers a browser would send are set
 * by hand.
 */
describe('WebSocket handshake (e2e)', () => {
  let app: NestExpressApplication;
  let url: string;
  let userId: string;
  let accessToken: string;
  let refreshToken: string;

  // Reads one cookie value from the Set-Cookie headers of the login
  function cookieFrom(setCookie: string[], name: string): string {
    const raw = setCookie.find((c) => c.startsWith(`${name}=`));
    if (!raw) throw new Error(`login did not set ${name}`);
    return raw.split(';')[0].slice(name.length + 1);
  }

  // Resolves 'connected' or the connect_error message, then closes
  function connect(headers: Record<string, string>): Promise<string> {
    const socket = io(url, {
      transports: ['websocket'],
      extraHeaders: headers,
      reconnection: false,
      forceNew: true,
    });
    return new Promise<string>((resolve) => {
      socket.on('connect', () => resolve('connected'));
      socket.on('connect_error', (err) => resolve(err.message));
    }).finally(() => socket.close());
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    // Port 0: the OS picks a free one, so the test never clashes
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    url = `http://127.0.0.1:${port}`;

    // Unique per run: the test database keeps rows between local runs
    const suffix = randomUUID().slice(0, 8);
    const credentials = {
      email: `ws_${suffix}@example.com`,
      password: 'correct horse battery',
    };
    const registered = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ username: `ws_${suffix}`, ...credentials })
      .expect(201);
    userId = (registered.body as { id: string }).id;

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send(credentials)
      .expect(200);
    const setCookie = login.headers['set-cookie'] as unknown as string[];
    accessToken = cookieFrom(setCookie, 'access_token');
    refreshToken = cookieFrom(setCookie, 'refresh_token');
  });

  afterAll(async () => {
    await app.close();
  });

  it('refuses a client without cookie', async () => {
    await expect(connect({ origin: ORIGIN })).resolves.toBe('Unauthorized');
  });

  it('refuses an expired access token', async () => {
    // Signed with the real secret, so only the expiry is wrong
    const expired = await app.get(JwtService).signAsync({
      sub: userId,
      type: 'access',
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    await expect(
      connect({ origin: ORIGIN, cookie: `access_token=${expired}` }),
    ).resolves.toBe('Unauthorized');
  });

  it('refuses a refresh token sent as access token', async () => {
    await expect(
      connect({ origin: ORIGIN, cookie: `access_token=${refreshToken}` }),
    ).resolves.toBe('Unauthorized');
  });

  it('refuses a valid cookie from another origin', async () => {
    await expect(
      connect({
        origin: 'https://evil.example',
        cookie: `access_token=${accessToken}`,
      }),
    ).resolves.toBe('Unauthorized');
  });

  it('accepts a valid cookie and stores the user in socket.data', async () => {
    const socket = io(url, {
      transports: ['websocket'],
      extraHeaders: { origin: ORIGIN, cookie: `access_token=${accessToken}` },
      reconnection: false,
      forceNew: true,
    });

    try {
      await new Promise<void>((resolve, reject) => {
        socket.on('connect', () => resolve());
        socket.on('connect_error', reject);
      });

      const sockets = await app.get(RealtimeGateway).server.fetchSockets();
      const mine = sockets.find((s) => s.id === socket.id);

      expect(mine?.data.user.id).toBe(userId);
      expect(mine?.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
    } finally {
      socket.close();
    }
  });

  it('checks the token once when a connection repeats the handshake', async () => {
    const verify = jest.spyOn(app.get(AuthService), 'verifyAccessToken');
    const socket = io(url, {
      transports: ['websocket'],
      extraHeaders: { origin: ORIGIN, cookie: `access_token=${accessToken}` },
      reconnection: false,
      forceNew: true,
    });

    try {
      const closed = new Promise<string>((resolve) =>
        socket.io.on('close', resolve),
      );
      // The client already sends its own connect packet. These go straight
      // to the connection: '0' is CONNECT, and the engine adds the '4'
      // (message) in front, so the server reads "40".
      socket.io.on('open', () => {
        for (let i = 0; i < FLOOD_SIZE; i++) {
          socket.io.engine.send('0');
        }
      });

      const reason = await closed;
      expect(verify.mock.calls.length).toBeLessThanOrEqual(1);
      // 'transport close': the server closed it, not the client
      expect(reason).toBe('transport close');
    } finally {
      socket.close();
      verify.mockRestore();
    }
  });

  it('lets the same client reconnect after a disconnect', async () => {
    const socket = io(url, {
      transports: ['websocket'],
      extraHeaders: { origin: ORIGIN, cookie: `access_token=${accessToken}` },
      reconnection: false,
      forceNew: true,
    });
    const connected = () =>
      new Promise<void>((resolve, reject) => {
        socket.once('connect', () => resolve());
        socket.once('connect_error', reject);
      });

    try {
      await connected();
      // What happens when the token expires: the server disconnects, the
      // client refreshes the cookie and calls connect() on the same socket
      const disconnected = new Promise<string>((resolve) =>
        socket.once('disconnect', resolve),
      );
      app.get(RealtimeGateway).server.in(socket.id!).disconnectSockets(true);
      await expect(disconnected).resolves.toBe('io server disconnect');

      const again = connected();
      socket.connect();
      await expect(again).resolves.toBeUndefined();
    } finally {
      socket.close();
    }
  });
});
