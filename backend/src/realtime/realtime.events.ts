/* 
Every event that travels over the Socket.io connection, with the shape of
its data. The rest of the backend imports these types from here, never
from anywhere else.

The payload types are a copy of shared/types/attack.types.ts: the backend
image is built from ./backend only, so it cannot import that folder yet.
Keep both files in sync. When the backend can import shared/, replace the
copies below with `export type { ... } from` that file; nothing that
imports from here has to change.

Several fields (source_ip, credentials_used, session_commands...) come
from attackers. They are data, never markup: the frontend must render
them as text.
*/

// Copied from shared/types/attack.types.ts

export type Protocol = 'ssh' | 'telnet' | 'smb' | 'ftp' | 'http' | 'other';

export type HoneypotType = 'cowrie' | 'dionaea' | 'heralding';

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type AttackType =
  | 'brute_force'
  | 'malware_drop'
  | 'port_scan'
  | 'exploit'
  | 'command_injection'
  | 'other';

export interface AttackEvent {
  id: string;
  timestamp: string;
  source_ip: string;
  source_country: string;
  source_city: string;
  source_lat: number;
  source_lng: number;
  protocol: Protocol;
  honeypot_type: HoneypotType;
  attack_type: AttackType;
  severity: Severity;
  mitre_tactic: string;
  mitre_technique: string;
  credentials_used?: {
    username: string;
    password: string;
  };
  session_commands?: string[];
  malware_hash?: string;
}

export interface HoneypotStatus {
  name: HoneypotType;
  status: 'active' | 'idle' | 'no-data';
  attacks_last_hour: number;
  last_attack_at: string | null;
}

export type NotificationType =
  'alert' | 'friend' | 'message' | 'profile' | 'api_key' | 'attack_critical';

export type NotificationAction = 'created' | 'updated' | 'deleted';

export interface NotificationPayload {
  id: string;
  type: NotificationType;
  action: NotificationAction;
  content: string;
  is_read: boolean;
  created_at: string;
  metadata?: Record<string, unknown>;
}

export interface UserStatusPayload {
  user_id: string;
  username: string;
  is_online: boolean;
  last_seen_at: string;
}

// Socket.io event maps

// Server → client. The names are WebSocketEventType from shared/: emitting
// an event that is not here, or with the wrong data, does not compile.
export interface ServerToClientEvents {
  'new-attack': (attack: AttackEvent) => void;
  'honeypot-status': (status: HoneypotStatus) => void;
  notification: (notification: NotificationPayload) => void;
  'user-online': (user: UserStatusPayload) => void;
  'user-offline': (user: UserStatusPayload) => void;
}

// Client → server. Empty on purpose: the gateway handles no client event
// yet. Each one added later (chat, #67) must validate its data, because
// anything can arrive from the client whatever this type says.
export type ClientToServerEvents = Record<never, never>;

// Between backend instances (Redis adapter). Only one instance today.
export type InterServerEvents = Record<never, never>;
