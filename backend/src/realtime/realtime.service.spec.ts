import type { AttackEvent, NotificationPayload } from './realtime.events';
import type { RealtimeGateway } from './realtime.gateway';
import { RealtimeService } from './realtime.service';

const ANA = '6f1c2a9e-1b7d-4c1e-9a55-0d2b8f3e4a10';

const ATTACK: AttackEvent = {
  id: 'es-doc-1',
  timestamp: '2026-12-21T10:00:00.000Z',
  source_ip: '203.0.113.7',
  source_country: 'NL',
  source_city: 'Amsterdam',
  source_lat: 52.37,
  source_lng: 4.89,
  protocol: 'ssh',
  honeypot_type: 'cowrie',
  attack_type: 'brute_force',
  severity: 'high',
  mitre_tactic: 'TA0006 - Credential Access',
  mitre_technique: 'T1110 - Brute Force',
};

const NOTIFICATION: NotificationPayload = {
  id: 'n-1',
  type: 'friend',
  action: 'created',
  content: 'New friend request',
  is_read: false,
  created_at: '2026-12-21T10:00:00.000Z',
};

describe('RealtimeService', () => {
  let emit: jest.Mock;
  let roomEmit: jest.Mock;
  let to: jest.Mock;
  let service: RealtimeService;

  beforeEach(() => {
    emit = jest.fn();
    roomEmit = jest.fn();
    to = jest.fn(() => ({ emit: roomEmit }));
    const gateway = { server: { emit, to } } as unknown as RealtimeGateway;
    service = new RealtimeService(gateway);
  });

  it('emitToAll sends to every socket', () => {
    service.emitToAll('new-attack', ATTACK);

    expect(emit).toHaveBeenCalledWith('new-attack', ATTACK);
    expect(to).not.toHaveBeenCalled();
  });

  it("emitToUser sends only to that user's room", () => {
    service.emitToUser(ANA, 'notification', NOTIFICATION);

    expect(to).toHaveBeenCalledWith(`user:${ANA}`);
    expect(roomEmit).toHaveBeenCalledWith('notification', NOTIFICATION);
    expect(emit).not.toHaveBeenCalled();
  });

  it('emitToRoom sends to the given room', () => {
    service.emitToRoom('attacks', 'new-attack', ATTACK);

    expect(to).toHaveBeenCalledWith('attacks');
    expect(roomEmit).toHaveBeenCalledWith('new-attack', ATTACK);
  });
});
