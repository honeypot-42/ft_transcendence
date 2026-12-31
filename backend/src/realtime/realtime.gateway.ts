import { Inject, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { AuthService } from '../auth/auth.service';
import { appConfig } from '../config/configuration';
import { ATTACKS_ROOM, userRoom } from './realtime.rooms';
import { UserConnections } from './user-connections';
import {
  createWsAuthMiddleware,
  disconnectWhenSessionExpires,
} from './ws-auth.middleware';
import { limitIncomingEvents } from './ws-rate-limit';
import { createSingleHandshakeMiddleware } from './ws-single-handshake';
import type {
  AuthenticatedServer,
  AuthenticatedSocket,
} from './ws-auth.middleware';

// 16 KiB: room for a long chat message (#67) in any language, where one
// character can take up to 4 bytes
const MAX_MESSAGE_BYTES = 16 * 1024;

// Message the client gets in connect_error when the user has no room left
export const TOO_MANY_CONNECTIONS = 'Too many connections';

/*
 * Same HTTP server and port as the REST API, default path /socket.io/
 * (the one Nginx proxies with Upgrade).
 *
 * WebSocket transport only. Browsers always send Origin on a WebSocket
 * handshake, but not on same-origin GET requests, and the long-polling
 * transport starts with one: the Origin check would refuse every
 * legitimate browser. The client must use io({ transports: ['websocket'] }).
 * maxHttpBufferSize: the biggest message a client can send, in bytes. Over
 * it, Socket.io closes the connection before reading the message. The
 * default (1 MB) is far more than any event of ours needs.
 */
@WebSocketGateway({
  transports: ['websocket'],
  maxHttpBufferSize: MAX_MESSAGE_BYTES,
})
export class RealtimeGateway
  implements
    OnGatewayInit<AuthenticatedServer>,
    OnGatewayConnection<AuthenticatedSocket>
{
  @WebSocketServer()
  server!: AuthenticatedServer;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly authService: AuthService,
    @Inject(appConfig.KEY)
    private readonly app: ConfigType<typeof appConfig>,
    private readonly connections: UserConnections,
  ) {}

  // Runs once, when the Socket.io server is created and before any client
  // can connect, so no connection ever skips the middleware
  afterInit(server: AuthenticatedServer): void {
    // First, before the auth middleware: that one waits for the database, so
    // repeated handshakes have to be stopped before they reach it
    server.use(createSingleHandshakeMiddleware(this.logger));
    server.use(
      createWsAuthMiddleware(this.authService, `https://${this.app.domain}`),
    );
    // After the auth middleware, so socket.data.user is already set. A full
    // user is refused here, in the handshake: the client gets connect_error
    // with this message and does not retry, unlike a disconnect from
    // handleConnection, which the client answers with refresh + reconnect.
    server.use((socket, next) => {
      if (this.connections.isFull(socket.data.user.id)) {
        next(new Error(TOO_MANY_CONNECTIONS));
        return;
      }
      next();
    });
  }

  // Only sockets that passed the middleware get here, so socket.data.user
  // comes from a verified token. The rooms are chosen here, by the server;
  // there is no handler that lets a client join or leave one.
  async handleConnection(socket: AuthenticatedSocket): Promise<void> {
    const userId = socket.data.user.id;

    // Before any await: the check and the count happen in one step. The
    // handshake already refused a full user; this only catches two sockets
    // that passed that check at the same time for the last place.
    if (!this.connections.tryAcquire(userId)) {
      this.logger.warn(`User ${userId} has too many sockets: refused`);
      // true: closes the connection too
      socket.disconnect(true);
      return;
    }
    // Registered right after counting it, so it is always released
    socket.once('disconnect', () => this.connections.release(userId));
    // Before the await too, so no event gets in unlimited
    limitIncomingEvents(socket, this.logger);

    await socket.join([ATTACKS_ROOM, userRoom(userId)]);
    disconnectWhenSessionExpires(socket);
  }
}
