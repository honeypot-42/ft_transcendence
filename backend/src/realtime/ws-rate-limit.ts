import type { Logger } from '@nestjs/common';
import type { AuthenticatedSocket } from './ws-auth.middleware';

// Token bucket: a socket can send a burst of MAX_EVENT_BURST events, and
// then EVENTS_PER_SECOND on average. Typing fast in the chat is a burst;
// a script flooding the server is a sustained rate.
export const MAX_EVENT_BURST = 20;
export const EVENTS_PER_SECOND = 10;

/*
 * Limits how many events one socket can send to the server. Each event the
 * client sends is parsed and handled, so without a limit a single socket
 * could keep the server busy. A socket that goes over it is disconnected.
 *
 * It only sees events, after Socket.io has read them: the size of each
 * message is limited separately (maxHttpBufferSize in the gateway).
 */
export function limitIncomingEvents(
  socket: AuthenticatedSocket,
  logger: Logger,
): void {
  let tokens = MAX_EVENT_BURST;
  // performance.now() is monotonic: changing the system clock cannot
  // refill the bucket
  let lastRefill = performance.now();

  socket.use((_event, next) => {
    // Events that arrived together with the one that went over the limit
    // still pass through here after the disconnect: drop them without
    // logging, or a flood would also flood the logs
    if (!socket.connected) {
      return;
    }

    const now = performance.now();
    const elapsedSeconds = (now - lastRefill) / 1000;
    tokens = Math.min(
      MAX_EVENT_BURST,
      tokens + elapsedSeconds * EVENTS_PER_SECOND,
    );
    lastRefill = now;

    if (tokens < 1) {
      logger.warn(
        `User ${socket.data.user.id} sent too many events: disconnected`,
      );
      // Not next(err): it would only drop this event and leave the socket
      // open for the rest of the flood. Not calling next drops it too.
      socket.disconnect(true);
      return;
    }

    tokens -= 1;
    next();
  });
}
