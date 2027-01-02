import { Logger } from '@nestjs/common';
import type { AuthenticatedSocket } from './ws-auth.middleware';
import { createSingleHandshakeMiddleware } from './ws-single-handshake';

// Only what the middleware uses of the underlying connection
function fakeConnection() {
  const conn = {
    readyState: 'open',
    close: jest.fn(() => {
      conn.readyState = 'closing';
    }),
  };
  return conn;
}

describe('createSingleHandshakeMiddleware', () => {
  let warn: jest.SpyInstance;
  let middleware: ReturnType<typeof createSingleHandshakeMiddleware>;

  beforeEach(() => {
    const logger = new Logger('test');
    warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    middleware = createSingleHandshakeMiddleware(logger);
  });

  // One "connect" packet: Socket.io creates a new socket for each of them,
  // all with the same conn. Returns the next() it was given.
  function handshake(conn: ReturnType<typeof fakeConnection>): jest.Mock {
    const next = jest.fn();
    middleware({ conn } as unknown as AuthenticatedSocket, next);
    return next;
  }

  it('accepts the first handshake of a connection', () => {
    const conn = fakeConnection();

    const next = handshake(conn);

    expect(next).toHaveBeenCalledWith();
    expect(conn.close).not.toHaveBeenCalled();
  });

  it('refuses the second one and closes the connection', () => {
    const conn = fakeConnection();
    handshake(conn);

    const next = handshake(conn);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(conn.close).toHaveBeenCalledTimes(1);
  });

  it('answers every packet of a flood but logs and closes once', () => {
    const conn = fakeConnection();
    handshake(conn);

    const flood = Array.from({ length: 10 }, () => handshake(conn));

    for (const next of flood) {
      expect(next).toHaveBeenCalledWith(expect.any(Error));
    }
    expect(warn).toHaveBeenCalledTimes(1);
    expect(conn.close).toHaveBeenCalledTimes(1);
  });

  it('does not affect other connections', () => {
    const flooded = fakeConnection();
    handshake(flooded);
    handshake(flooded);

    const other = fakeConnection();
    const next = handshake(other);

    expect(next).toHaveBeenCalledWith();
    expect(other.close).not.toHaveBeenCalled();
  });
});
