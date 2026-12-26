/*
 Socket.io rooms. Every room name is built here and only here, from data
 the server trusts (the user id from the verified token), never from
 anything the client sends: a client cannot choose to join a room.
*/

// Every authenticated user: the live attack feed and honeypot status
export const ATTACKS_ROOM = 'attacks';

export type UserRoom = `user:${string}`;

// One per user, for their notifications and chat. All the tabs of a user
// share it, so an event sent to it reaches every tab.
export function userRoom(userId: string): UserRoom {
  return `user:${userId}`;
}

// Every room the server can emit to
export type RealtimeRoom = typeof ATTACKS_ROOM | UserRoom;
