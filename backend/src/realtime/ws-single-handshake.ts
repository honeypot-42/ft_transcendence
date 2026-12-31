import type { Logger } from '@nestjs/common';
import type { ExtendedError } from 'socket.io';
import type { AuthenticatedSocket } from './ws-auth.middleware';

/*
 * Socket.io middleware: accepts one handshake per connection.
 *
 * One WebSocket can carry many "connect" packets, and Socket.io creates a
 * new socket and runs every middleware for each of them. Without this, a
 * single connection could trigger hundreds of token checks, each with its
 * database query. That is why it marks socket.conn (the connection, always
 * the same) and not socket (a new one per packet).
 *
 * Our client never sends a second one: it opens a new connection when it
 * reconnects.
 */
export function createSingleHandshakeMiddleware(
  logger: Logger,
): (socket: AuthenticatedSocket, next: (err?: ExtendedError) => void) => void {
  // Weak: an entry goes away with its connection, so nothing to clean up
  const seen = new WeakSet<object>();

  return (socket, next) => {
    const { conn } = socket;

    // Check and mark with no await in between: packets that arrive together
    // cannot all see an unmarked connection
    if (!seen.has(conn)) {
      seen.add(conn);
      next();
      return;
    }

    // Packets that were already queued still get here after the close. Log
    // only the first one, or a flood would also flood the logs.
    if (conn.readyState === 'open') {
      logger.warn('More than one handshake in a connection: closed');
      conn.close();
    }
    // Always answer: Socket.io keeps the pending socket in memory until
    // next is called
    next(new Error('Too many handshakes'));
  };
}
