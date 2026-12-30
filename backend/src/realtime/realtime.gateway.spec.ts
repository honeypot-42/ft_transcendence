import { EventEmitter } from 'node:events';
import { Logger } from '@nestjs/common';
import { RealtimeGateway } from './realtime.gateway';
import { MAX_SOCKETS_PER_USER, UserConnections } from './user-connections';
import type { AuthenticatedSocket } from './ws-auth.middleware';

const ANA = '6f1c2a9e-1b7d-4c1e-9a55-0d2b8f3e4a10';
const BOB = '0b8e5f3c-2d4a-4b6e-8f1a-9c7d3e2b1a00';

// A socket that already passed the handshake: an EventEmitter (for
// "disconnect") with the user the middleware leaves in socket.data
function fakeSocket(userId: string) {
  const socket = Object.assign(new EventEmitter(), {
    connected: true,
    data: {
      user: { id: userId, username: 'user', role: 'viewer' },
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
    join: jest.fn(),
    use: jest.fn(),
    disconnect: jest.fn(() => {
      socket.connected = false;
      socket.emit('disconnect');
    }),
  });
  return socket;
}

describe('RealtimeGateway.handleConnection', () => {
  let gateway: RealtimeGateway;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    // The expiry timer of each socket must not keep Jest running
    jest.useFakeTimers();
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    gateway = new RealtimeGateway(
      {} as never,
      { domain: 'localhost' } as never,
      new UserConnections(),
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  async function connect(userId: string) {
    const socket = fakeSocket(userId);
    await gateway.handleConnection(socket as unknown as AuthenticatedSocket);
    return socket;
  }

  it('joins the attacks room and only its own user room', async () => {
    const socket = await connect(ANA);

    expect(socket.join).toHaveBeenCalledTimes(1);
    expect(socket.join).toHaveBeenCalledWith(['attacks', `user:${ANA}`]);
  });

  it('limits the events of every accepted socket', async () => {
    const socket = await connect(ANA);

    expect(socket.use).toHaveBeenCalledTimes(1);
  });

  it(`refuses socket ${MAX_SOCKETS_PER_USER + 1} of a user`, async () => {
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i++) {
      await connect(ANA);
    }

    const extra = await connect(ANA);

    expect(extra.disconnect).toHaveBeenCalledWith(true);
    expect(extra.join).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('other users are not affected by the limit', async () => {
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i++) {
      await connect(ANA);
    }

    const bob = await connect(BOB);

    expect(bob.disconnect).not.toHaveBeenCalled();
    expect(bob.join).toHaveBeenCalledWith(['attacks', `user:${BOB}`]);
  });

  it('closing a socket frees exactly one place', async () => {
    const sockets = [];
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i++) {
      sockets.push(await connect(ANA));
    }

    sockets[0].emit('disconnect');
    const next = await connect(ANA);
    const extra = await connect(ANA);

    expect(next.disconnect).not.toHaveBeenCalled();
    expect(extra.disconnect).toHaveBeenCalledWith(true);
  });

  it('a refused socket does not free a place when it closes', async () => {
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i++) {
      await connect(ANA);
    }

    // Refused: disconnect() also fires its "disconnect" event
    await connect(ANA);
    const after = await connect(ANA);

    expect(after.disconnect).toHaveBeenCalledWith(true);
  });
});
