import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import type { User } from '../users/entities/user.entity';
import {
  createWsAuthMiddleware,
  disconnectWhenSessionExpires,
} from './ws-auth.middleware';
import type { AuthenticatedSocket } from './ws-auth.middleware';

const ORIGIN = 'https://localhost';

// Only the fields the middleware reads; the rest of the entity is irrelevant
const USER = {
  id: '6f1c2a9e-1b7d-4c1e-9a55-0d2b8f3e4a10',
  username: 'analyst_ana',
  role: 'analyst',
  email: 'ana@example.com',
  passwordHash: 'must-never-reach-socket-data',
} as unknown as User;

function fakeSocket(headers: Record<string, string>): AuthenticatedSocket {
  return {
    handshake: { headers },
    data: {},
  } as unknown as AuthenticatedSocket;
}

describe('createWsAuthMiddleware', () => {
  let verifyAccessToken: jest.Mock;
  let middleware: ReturnType<typeof createWsAuthMiddleware>;

  beforeEach(() => {
    verifyAccessToken = jest.fn();
    middleware = createWsAuthMiddleware(
      { verifyAccessToken } as unknown as AuthService,
      ORIGIN,
    );
  });

  // Resolves with whatever the middleware passes to next()
  function run(socket: AuthenticatedSocket): Promise<Error | undefined> {
    return new Promise((resolve) => middleware(socket, resolve));
  }

  it('rejects a handshake without cookie', async () => {
    const err = await run(fakeSocket({ origin: ORIGIN }));

    expect(err?.message).toBe('Unauthorized');
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it('rejects a handshake with other cookies but no access_token', async () => {
    const err = await run(
      fakeSocket({ origin: ORIGIN, cookie: 'refresh_token=abc; theme=dark' }),
    );

    expect(err?.message).toBe('Unauthorized');
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it('rejects an expired or invalid token', async () => {
    verifyAccessToken.mockRejectedValue(new UnauthorizedException());

    const err = await run(
      fakeSocket({ origin: ORIGIN, cookie: 'access_token=expired' }),
    );

    expect(err?.message).toBe('Unauthorized');
    expect(verifyAccessToken).toHaveBeenCalledWith('expired');
  });

  it.each([
    ['another site', 'https://evil.example'],
    ['plain http', 'http://localhost'],
    ['a look-alike prefix', 'https://localhost.evil.example'],
  ])('rejects the origin of %s even with a valid cookie', async (_, origin) => {
    verifyAccessToken.mockResolvedValue({ user: USER, expiresAt: new Date() });

    const err = await run(fakeSocket({ origin, cookie: 'access_token=ok' }));

    expect(err?.message).toBe('Unauthorized');
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it('rejects a handshake without Origin', async () => {
    const err = await run(fakeSocket({ cookie: 'access_token=ok' }));

    expect(err?.message).toBe('Unauthorized');
  });

  it('still answers Unauthorized when the check itself fails', async () => {
    verifyAccessToken.mockRejectedValue(new Error('database down'));

    const err = await run(
      fakeSocket({ origin: ORIGIN, cookie: 'access_token=ok' }),
    );

    // The internal reason only goes to the log, never to the client
    expect(err?.message).toBe('Unauthorized');
  });

  it('accepts a valid cookie and stores only id, username and role', async () => {
    const expiresAt = new Date(Date.now() + 15 * 60_000);
    verifyAccessToken.mockResolvedValue({ user: USER, expiresAt });
    const socket = fakeSocket({
      origin: ORIGIN,
      cookie: 'theme=dark; access_token=good-token',
    });

    const err = await run(socket);

    expect(err).toBeUndefined();
    expect(verifyAccessToken).toHaveBeenCalledWith('good-token');
    expect(socket.data.user).toEqual({
      id: USER.id,
      username: 'analyst_ana',
      role: 'analyst',
    });
    expect(socket.data.expiresAt).toBe(expiresAt);
  });
});

describe('disconnectWhenSessionExpires', () => {
  let disconnect: jest.Mock;
  let onDisconnect: (() => void) | undefined;

  beforeEach(() => {
    jest.useFakeTimers();
    disconnect = jest.fn();
    onDisconnect = undefined;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function socketExpiringIn(ms: number): AuthenticatedSocket {
    return {
      data: { expiresAt: new Date(Date.now() + ms) },
      disconnect,
      once: (event: string, listener: () => void) => {
        if (event === 'disconnect') onDisconnect = listener;
      },
    } as unknown as AuthenticatedSocket;
  }

  it('disconnects the socket when the token expires, not before', () => {
    disconnectWhenSessionExpires(socketExpiringIn(15 * 60_000));

    jest.advanceTimersByTime(15 * 60_000 - 1);
    expect(disconnect).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(disconnect).toHaveBeenCalledWith(true);
  });

  it('disconnects at once if the token is already expired', () => {
    disconnectWhenSessionExpires(socketExpiringIn(-1000));

    jest.advanceTimersByTime(0);
    expect(disconnect).toHaveBeenCalledWith(true);
  });

  it('clears the timer when the socket leaves earlier', () => {
    disconnectWhenSessionExpires(socketExpiringIn(15 * 60_000));

    onDisconnect?.();
    jest.advanceTimersByTime(15 * 60_000);

    expect(disconnect).not.toHaveBeenCalled();
  });
});
