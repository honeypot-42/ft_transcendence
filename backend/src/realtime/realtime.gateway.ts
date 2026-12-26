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
import type {
  AuthenticatedServer,
  AuthenticatedSocket,
} from './ws-auth.middleware';

// 16 KiB: room for a long chat message (#67) in any language, where one
// character can take up to 4 bytes
const MAX_MESSAGE_BYTES = 16 * 1024;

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
    server.use(
      createWsAuthMiddleware(this.authService, `https://${this.app.domain}`),
    );
  }

  // Only sockets that passed the middleware get here, so socket.data.user
  // comes from a verified token. The rooms are chosen here, by the server;
  // there is no handler that lets a client join or leave one.
  async handleConnection(socket: AuthenticatedSocket): Promise<void> {
    const userId = socket.data.user.id;

    // Before any await: the check and the count happen in one step
    if (!this.connections.tryAcquire(userId)) {
      this.logger.warn(`User ${userId} has too many sockets: refused`);
      // true: closes the connection too. The client does not reconnect on
      // its own after a disconnect from the server.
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
