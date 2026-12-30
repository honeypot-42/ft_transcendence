import { Injectable } from '@nestjs/common';

// A few tabs is normal use. More than this from one account is a script.
export const MAX_SOCKETS_PER_USER = 5;

/*
 * How many sockets each user has open. Without a limit, one valid token is
 * enough to open thousands of sockets and exhaust the server's memory.
 *
 * In memory: it only counts the sockets of this backend instance.
 */
@Injectable()
export class UserConnections {
  private readonly counts = new Map<string, number>();

  // Checks and counts in one synchronous step: two sockets of the same user
  // connecting at the same time cannot both see room for one more.
  tryAcquire(userId: string): boolean {
    const open = this.counts.get(userId) ?? 0;
    if (open >= MAX_SOCKETS_PER_USER) {
      return false;
    }
    this.counts.set(userId, open + 1);
    return true;
  }

  // Only looks, never counts: used in the handshake, before the socket
  // exists. tryAcquire still has the last word when two sockets arrive at
  // the same time.
  isFull(userId: string): boolean {
    return (this.counts.get(userId) ?? 0) >= MAX_SOCKETS_PER_USER;
  }

  // Only for a socket whose tryAcquire returned true
  release(userId: string): void {
    const open = this.counts.get(userId) ?? 0;
    if (open <= 1) {
      // No entry left for users with nothing open, or the map would only grow
      this.counts.delete(userId);
    } else {
      this.counts.set(userId, open - 1);
    }
  }
}
