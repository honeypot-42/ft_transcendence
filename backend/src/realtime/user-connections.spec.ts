import { MAX_SOCKETS_PER_USER, UserConnections } from './user-connections';

const ANA = '6f1c2a9e-1b7d-4c1e-9a55-0d2b8f3e4a10';
const BOB = '0b8e5f3c-2d4a-4b6e-8f1a-9c7d3e2b1a00';

describe('UserConnections', () => {
  let connections: UserConnections;

  beforeEach(() => {
    connections = new UserConnections();
  });

  // Opens n sockets for a user and returns how many were accepted
  function open(userId: string, n: number): number {
    let accepted = 0;
    for (let i = 0; i < n; i++) {
      if (connections.tryAcquire(userId)) {
        accepted++;
      }
    }
    return accepted;
  }

  it(`accepts up to ${MAX_SOCKETS_PER_USER} sockets per user`, () => {
    expect(open(ANA, MAX_SOCKETS_PER_USER)).toBe(MAX_SOCKETS_PER_USER);
  });

  it('refuses every socket over the limit', () => {
    open(ANA, MAX_SOCKETS_PER_USER);

    expect(connections.tryAcquire(ANA)).toBe(false);
    expect(connections.tryAcquire(ANA)).toBe(false);
  });

  it('counts each user separately', () => {
    open(ANA, MAX_SOCKETS_PER_USER);

    expect(connections.tryAcquire(BOB)).toBe(true);
  });

  it('frees exactly one place per release', () => {
    open(ANA, MAX_SOCKETS_PER_USER);

    connections.release(ANA);

    expect(connections.tryAcquire(ANA)).toBe(true);
    expect(connections.tryAcquire(ANA)).toBe(false);
  });

  it('a refused socket does not free a place', () => {
    open(ANA, MAX_SOCKETS_PER_USER + 3);
    connections.release(ANA);

    // Only the one place released, not the three refused sockets
    expect(open(ANA, 3)).toBe(1);
  });

  it('starts from zero again once a user closes everything', () => {
    open(ANA, MAX_SOCKETS_PER_USER);
    for (let i = 0; i < MAX_SOCKETS_PER_USER; i++) {
      connections.release(ANA);
    }

    expect(open(ANA, MAX_SOCKETS_PER_USER)).toBe(MAX_SOCKETS_PER_USER);
  });

  it('a release with nothing open does not give extra places', () => {
    connections.release(ANA);

    expect(open(ANA, MAX_SOCKETS_PER_USER + 1)).toBe(MAX_SOCKETS_PER_USER);
  });
  it('isFull only looks: it never takes a place', () => {
    open(ANA, MAX_SOCKETS_PER_USER - 1);

    expect(connections.isFull(ANA)).toBe(false);
    expect(connections.isFull(ANA)).toBe(false);
    // The last place is still free after looking twice
    expect(connections.tryAcquire(ANA)).toBe(true);
    expect(connections.isFull(ANA)).toBe(true);
  });
});
