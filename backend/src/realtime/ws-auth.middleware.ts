import { Logger, UnauthorizedException } from '@nestjs/common';
import { parse } from 'cookie';
import type { ExtendedError, Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import type { UserRole } from '../users/entities/user.entity';
import type {
  ClientToServerEvents,
  InterServerEvents,
  ServerToClientEvents,
} from './realtime.events';

// What the handshake leaves in socket.data for the rest of the gateway.
// Only what the gateway needs, never the User entity: it carries hashes.
export interface SocketData {
  user: { id: string; username: string; role: UserRole };
  expiresAt: Date;
}

// Typed with the event maps: socket.emit / server.to(...).emit only accept
// the events in ServerToClientEvents, with their data
export type AuthenticatedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export type AuthenticatedServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

type Next = (err?: ExtendedError) => void;

// Node fires a setTimeout at once when the delay is above 2^31 - 1 ms
// (~24.8 days), so longer token lifetimes are cut to that
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

// The reason a handshake is refused. It only goes to the server log: the
// client always gets the same "Unauthorized", so it learns nothing from it.
class HandshakeRejected extends Error {}

/*
 * Socket.io middleware: it runs once per connection, before Socket.io
 * accepts it. Guards (@UseGuards) would not do here: in a gateway they only
 * run on @SubscribeMessage handlers, never on the connection itself.
 */
export function createWsAuthMiddleware(
  authService: AuthService,
  allowedOrigin: string,
): (socket: AuthenticatedSocket, next: Next) => void {
  const logger = new Logger('WsAuth');

  async function authenticate(socket: AuthenticatedSocket): Promise<void> {
    const { origin, cookie: cookieHeader } = socket.handshake.headers;

    // Cross-site WebSocket hijacking: another site opening a socket to us
    // with the victim's cookie. SameSite=Strict already stops the cookie;
    // this is the second lock. Exact match, no prefixes or wildcards.
    if (origin !== allowedOrigin) {
      // JSON.stringify: the header is attacker-controlled, and a raw
      // newline in it could forge extra lines in the log
      throw new HandshakeRejected(
        `unexpected origin ${JSON.stringify(origin ?? null)}`,
      );
    }

    const token = cookieHeader ? parse(cookieHeader).access_token : undefined;
    if (!token) {
      throw new HandshakeRejected('no access_token cookie');
    }

    // Same checks as the REST guard: signature, expiry, type "access" and
    // a user that still exists. A refresh token is refused here too.
    const { user, expiresAt } = await authService
      .verifyAccessToken(token)
      .catch((err: unknown) => {
        if (err instanceof UnauthorizedException) {
          throw new HandshakeRejected('invalid or expired token');
        }
        throw err; // e.g. database down: not the client's fault
      });

    socket.data.user = {
      id: user.id,
      username: user.username,
      role: user.role,
    };
    socket.data.expiresAt = expiresAt;
  }

  return (socket, next) => {
    authenticate(socket).then(
      () => next(),
      (err: unknown) => {
        if (err instanceof HandshakeRejected) {
          logger.warn(`Handshake rejected: ${err.message}`);
        } else {
          logger.error(
            'Handshake failed',
            err instanceof Error ? err.stack : err,
          );
        }
        // Socket.io sends this message to the client as connect_error
        next(new Error('Unauthorized'));
      },
    );
  };
}

/*
 * The handshake checks the token once. Without this, a socket opened one
 * second before the token expired would stay open for hours. The client
 * reconnects after refreshing the cookie and goes through the handshake again.
 */
export function disconnectWhenSessionExpires(
  socket: AuthenticatedSocket,
): void {
  const msLeft = socket.data.expiresAt.getTime() - Date.now();
  const delay = Math.min(Math.max(msLeft, 0), MAX_TIMER_DELAY_MS);

  // true: also closes the underlying connection, not just the namespace
  const timer = setTimeout(() => socket.disconnect(true), delay);
  // A socket that leaves earlier must not keep its timer alive
  socket.once('disconnect', () => clearTimeout(timer));
}
