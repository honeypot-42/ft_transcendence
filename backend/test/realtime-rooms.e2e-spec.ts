import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { Test, TestingModule } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import type {
  AttackEvent,
  NotificationPayload,
} from './../src/realtime/realtime.events';
import { RealtimeGateway } from './../src/realtime/realtime.gateway';
import { RealtimeService } from './../src/realtime/realtime.service';
import { MAX_SOCKETS_PER_USER } from './../src/realtime/user-connections';
import { MAX_EVENT_BURST } from './../src/realtime/ws-rate-limit';

// setup-env.ts sets DOMAIN=localhost
const ORIGIN = 'https://localhost';

// How long to wait before deciding that an event did not arrive
const SILENCE_MS = 300;

const ATTACK: AttackEvent = {
  id: 'es-doc-1',
  timestamp: '2026-12-21T10:00:00.000Z',
  source_ip: '203.0.113.7',
  source_country: 'NL',
  source_city: 'Amsterdam',
  source_lat: 52.37,
  source_lng: 4.89,
  protocol: 'ssh',
  honeypot_type: 'cowrie',
  attack_type: 'brute_force',
  severity: 'high',
  mitre_tactic: 'TA0006 - Credential Access',
  mitre_technique: 'T1110 - Brute Force',
};

const NOTIFICATION: NotificationPayload = {
  id: 'n-1',
  type: 'friend',
  action: 'created',
  content: 'New friend request',
  is_read: false,
  created_at: '2026-12-21T10:00:00.000Z',
};

interface TestUser {
  id: string;
  cookie: string;
}

/*
 * Rooms and limits with the whole app: real login against PostgreSQL, real
 * Socket.io clients, events sent through RealtimeService like any module
 * would. Every test uses its own users, so the socket limit of one test
 * never affects another.
 */
describe('Realtime rooms and limits (e2e)', () => {
  let app: NestExpressApplication;
  let url: string;
  let realtime: RealtimeService;
  let gateway: RealtimeGateway;
  const opened: Socket[] = [];

  // A new user, registered and logged in: its id and its access_token cookie
  async function newUser(): Promise<TestUser> {
    const suffix = randomUUID().slice(0, 8);
    const credentials = {
      email: `rt_${suffix}@example.com`,
      password: 'correct horse battery',
    };
    const registered = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ username: `rt_${suffix}`, ...credentials })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send(credentials)
      .expect(200);
    const setCookie = login.headers['set-cookie'] as unknown as string[];
    const access = setCookie.find((c) => c.startsWith('access_token='));
    if (!access) throw new Error('login did not set access_token');

    return {
      id: (registered.body as { id: string }).id,
      cookie: access.split(';')[0],
    };
  }

  // A client socket for that user, closed after each test
  function socketFor(user: TestUser): Socket {
    const socket = io(url, {
      transports: ['websocket'],
      extraHeaders: { origin: ORIGIN, cookie: user.cookie },
      reconnection: false,
      forceNew: true,
    });
    opened.push(socket);
    return socket;
  }

  async function connect(user: TestUser): Promise<Socket> {
    const socket = socketFor(user);
    await new Promise<void>((resolve, reject) => {
      socket.on('connect', () => resolve());
      socket.on('connect_error', reject);
    });
    return socket;
  }

  // The data of the next `event`, or null if it does not arrive in time
  function received(socket: Socket, event: string): Promise<unknown> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), SILENCE_MS);
      socket.once(event, (data: unknown) => {
        clearTimeout(timer);
        resolve(data);
      });
    });
  }

  function disconnectReason(socket: Socket): Promise<string> {
    return new Promise((resolve) => socket.once('disconnect', resolve));
  }

  // The rooms the server has this client in
  async function serverRooms(socket: Socket): Promise<string[]> {
    const sockets = await gateway.server.fetchSockets();
    const mine = sockets.find((s) => s.id === socket.id);
    return [...(mine?.rooms ?? [])].filter((room) => room !== socket.id);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    url = `http://127.0.0.1:${port}`;
    realtime = app.get(RealtimeService);
    gateway = app.get(RealtimeGateway);
  });

  afterEach(() => {
    opened.splice(0).forEach((socket) => socket.close());
  });

  afterAll(async () => {
    await app.close();
  });

  it('puts each socket in the attacks room and its own user room', async () => {
    const ana = await newUser();
    const socket = await connect(ana);

    const rooms = await serverRooms(socket);

    expect(rooms.sort()).toEqual(['attacks', `user:${ana.id}`].sort());
  });

  it("a user's event reaches all their tabs and nobody else", async () => {
    const [ana, bob] = await Promise.all([newUser(), newUser()]);
    const anaTab1 = await connect(ana);
    const anaTab2 = await connect(ana);
    const bobTab = await connect(bob);

    const arrivals = Promise.all([
      received(anaTab1, 'notification'),
      received(anaTab2, 'notification'),
      received(bobTab, 'notification'),
    ]);
    realtime.emitToUser(ana.id, 'notification', NOTIFICATION);

    await expect(arrivals).resolves.toEqual([NOTIFICATION, NOTIFICATION, null]);
  });

  it('an event for everyone reaches every user', async () => {
    const [ana, bob] = await Promise.all([newUser(), newUser()]);
    const anaTab = await connect(ana);
    const bobTab = await connect(bob);

    const arrivals = Promise.all([
      received(anaTab, 'new-attack'),
      received(bobTab, 'new-attack'),
    ]);
    realtime.emitToAll('new-attack', ATTACK);

    await expect(arrivals).resolves.toEqual([ATTACK, ATTACK]);
  });

  it("a client cannot join another user's room", async () => {
    const [mallory, victim] = await Promise.all([newUser(), newUser()]);
    const socket = await connect(mallory);

    // The usual ways a client would ask to join a room: no handler exists
    socket.emit('join', `user:${victim.id}`);
    socket.emit('subscribe', { room: `user:${victim.id}` });
    const arrival = received(socket, 'notification');
    realtime.emitToUser(victim.id, 'notification', NOTIFICATION);

    await expect(arrival).resolves.toBeNull();
    expect((await serverRooms(socket)).sort()).toEqual(
      ['attacks', `user:${mallory.id}`].sort(),
    );
  });

  it(`refuses socket ${MAX_SOCKETS_PER_USER + 1} of the same user`, async () => {
    const ana = await newUser();
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i++) {
      await connect(ana);
    }

    const extra = socketFor(ana);

    await expect(disconnectReason(extra)).resolves.toBe('io server disconnect');
  });

  it('a closed socket frees its place', async () => {
    const ana = await newUser();
    const sockets: Socket[] = [];
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i++) {
      sockets.push(await connect(ana));
    }

    sockets[0].close();
    // The server sees the close a moment later
    await new Promise((resolve) => setTimeout(resolve, 100));
    const replacement = await connect(ana);
    // A refused socket connects and is closed by the server right after
    await new Promise((resolve) => setTimeout(resolve, SILENCE_MS));

    expect(replacement.connected).toBe(true);
  });

  it('disconnects a socket that floods the server with events', async () => {
    const ana = await newUser();
    const socket = await connect(ana);
    const reason = disconnectReason(socket);

    for (let i = 0; i < MAX_EVENT_BURST * 5; i++) {
      socket.emit('anything', i);
    }

    await expect(reason).resolves.toBe('io server disconnect');
  });

  it('closes the connection on a message over 16 KiB', async () => {
    const ana = await newUser();
    const socket = await connect(ana);
    const reason = disconnectReason(socket);

    socket.emit('anything', 'a'.repeat(17 * 1024));

    await expect(reason).resolves.toBe('transport close');
  });

  it('a message under the limit keeps the socket open', async () => {
    const ana = await newUser();
    const socket = await connect(ana);

    socket.emit('anything', 'a'.repeat(15 * 1024));
    await new Promise((resolve) => setTimeout(resolve, SILENCE_MS));

    expect(socket.connected).toBe(true);
  });
});
