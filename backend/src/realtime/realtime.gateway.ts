import { Inject } from '@nestjs/common';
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
import {
  createWsAuthMiddleware,
  disconnectWhenSessionExpires,
} from './ws-auth.middleware';
import type {
  AuthenticatedServer,
  AuthenticatedSocket,
} from './ws-auth.middleware';

/*
 * Same HTTP server and port as the REST API, default path /socket.io/
 * (the one Nginx proxies with Upgrade).
 *
 * WebSocket transport only. Browsers always send Origin on a WebSocket
 * handshake, but not on same-origin GET requests, and the long-polling
 * transport starts with one: the Origin check would refuse every
 * legitimate browser. The client must use io({ transports: ['websocket'] }).
 */
@WebSocketGateway({ transports: ['websocket'] })
export class RealtimeGateway
  implements
    OnGatewayInit<AuthenticatedServer>,
    OnGatewayConnection<AuthenticatedSocket>
{
  @WebSocketServer()
  server!: AuthenticatedServer;

  constructor(
    private readonly authService: AuthService,
    @Inject(appConfig.KEY)
    private readonly app: ConfigType<typeof appConfig>,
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
    await socket.join([ATTACKS_ROOM, userRoom(socket.data.user.id)]);
    disconnectWhenSessionExpires(socket);
  }
}
