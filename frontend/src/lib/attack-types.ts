// Copied from shared/types/attack.types.ts: the Docker build only sees frontend/,
// so it cannot import from ../shared. Change both files together.

export type Protocol = 'ssh' | 'telnet' | 'smb' | 'ftp' | 'http' | 'other';

export type HoneypotType = 'cowrie' | 'dionaea' | 'heralding';

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type AttackType =
  'brute_force' | 'malware_drop' | 'port_scan' | 'exploit' | 'command_injection' | 'other';

export interface AttackEvent {
  id: string;
  timestamp: string; // ISO 8601
  source_ip: string;
  source_country: string; // ISO 3166-1 alpha-2
  source_city: string;
  source_lat: number;
  source_lng: number;
  protocol: Protocol;
  honeypot_type: HoneypotType;
  attack_type: AttackType;
  severity: Severity;
  mitre_tactic: string;
  mitre_technique: string;
  credentials_used?: { username: string; password: string };
  session_commands?: string[];
  malware_hash?: string;
}
