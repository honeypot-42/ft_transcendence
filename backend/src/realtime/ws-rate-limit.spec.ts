import { Logger } from '@nestjs/common';
import type { AuthenticatedSocket } from './ws-auth.middleware';
import {
  EVENTS_PER_SECOND,
  MAX_EVENT_BURST,
  limitIncomingEvents,
} from './ws-rate-limit';

type EventMiddleware = (event: unknown[], next: () => void) => void;

// Only what the limiter uses: use(), connected, disconnect() and the user
function fakeSocket() {
  const socket = {
    connected: true,
    data: { user: { id: '6f1c2a9e-1b7d-4c1e-9a55-0d2b8f3e4a10' } },
    middleware: undefined as EventMiddleware | undefined,
    use(fn: EventMiddleware) {
      socket.middleware = fn;
    },
    disconnect: jest.fn(() => {
      socket.connected = false;
    }),
  };
  return socket;
}

describe('limitIncomingEvents', () => {
  let now: number;
  let logger: Logger;
  let warn: jest.SpyInstance;
  let socket: ReturnType<typeof fakeSocket>;
  let next: jest.Mock;

  beforeEach(() => {
    now = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    logger = new Logger('test');
    warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    socket = fakeSocket();
    next = jest.fn();
    limitIncomingEvents(socket as unknown as AuthenticatedSocket, logger);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function send(n: number): void {
    for (let i = 0; i < n; i++) {
      socket.middleware?.(['event'], next);
    }
  }

  it(`lets a burst of ${MAX_EVENT_BURST} events through`, () => {
    send(MAX_EVENT_BURST);

    expect(next).toHaveBeenCalledTimes(MAX_EVENT_BURST);
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it('disconnects on the first event over the burst and drops it', () => {
    send(MAX_EVENT_BURST + 1);

    expect(next).toHaveBeenCalledTimes(MAX_EVENT_BURST);
    expect(socket.disconnect).toHaveBeenCalledWith(true);
  });

  it('a flood logs once and disconnects once', () => {
    send(5000);

    expect(next).toHaveBeenCalledTimes(MAX_EVENT_BURST);
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('refills over time', () => {
    send(MAX_EVENT_BURST);
    now += 1000;
    send(EVENTS_PER_SECOND);

    expect(next).toHaveBeenCalledTimes(MAX_EVENT_BURST + EVENTS_PER_SECOND);
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it('a steady rate under the limit never disconnects', () => {
    // 9 events per second for a minute
    for (let i = 0; i < 9 * 60; i++) {
      now += 1000 / 9;
      send(1);
    }

    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it('a long pause does not refill beyond the burst', () => {
    now += 60 * 60 * 1000;
    send(MAX_EVENT_BURST + 1);

    expect(next).toHaveBeenCalledTimes(MAX_EVENT_BURST);
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
  });
});
