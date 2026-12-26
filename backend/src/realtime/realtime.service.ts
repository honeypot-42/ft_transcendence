import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';
import type { ServerToClientEvents } from './realtime.events';
import { RealtimeGateway } from './realtime.gateway';
import { userRoom } from './realtime.rooms';
import type { RealtimeRoom } from './realtime.rooms';

type EventName = keyof ServerToClientEvents;
type EventData<E extends EventName> = Parameters<ServerToClientEvents[E]>[0];

/*
 * The only way the rest of the backend sends something over the socket.
 * Other modules (attacks, notifications, chat...) inject this service; they
 * never touch the Socket.io server directly. Every method only accepts the
 * events in ServerToClientEvents, each with its own data.
 */
@Injectable()
export class RealtimeService {
  constructor(private readonly gateway: RealtimeGateway) {}

  // Every connected socket. All of them passed the handshake, so this is
  // every authenticated user.
  emitToAll<E extends EventName>(event: E, data: EventData<E>): void {
    this.server.emit(event, data);
  }

  // Every tab of one user, and only theirs. userId must come from the
  // server (a verified token or the database), never from a client.
  emitToUser<E extends EventName>(
    userId: string,
    event: E,
    data: EventData<E>,
  ): void {
    this.emitToRoom(userRoom(userId), event, data);
  }

  emitToRoom<E extends EventName>(
    room: RealtimeRoom,
    event: E,
    data: EventData<E>,
  ): void {
    this.server.to(room).emit(event, data);
  }

  // The event and its data are checked in the signatures above. Socket.io's
  // own types cannot follow a generic event name through to its data, so
  // the call itself goes through an untyped view of the same server.
  private get server(): Server {
    return this.gateway.server as Server;
  }
}
