# Architecture & Classification Mapping

This document describes the honeypot event pipeline and the deterministic rule-based mapping used to classify Cowrie events into MITRE ATT&CK metadata, `attack_type`, and `severity`.

For component-level details see:
- [honeypots/cowrie/README.md](../honeypots/cowrie/README.md) — Cowrie isolation and log volume containment
- [elk/logstash/README.md](../elk/logstash/README.md) — modular Logstash pipeline (`10-`, `20-`, `30-`, `90-`), GeoIP, and `sincedb`
- [elk/elasticsearch/README.md](../elk/elasticsearch/README.md) — data streams, ECS templates, ILM retention, and least-privilege roles
- [shared/types/attack.types.ts](../shared/types/attack.types.ts) — shared TypeScript contract (`AttackEvent`, `AttackType`, `Severity`)

## Honeypot Data Flow

1. **Collection (`honeypot_logs` / `cowrie_logs`):** The development simulator and real Cowrie (`3.1.12` in evaluation) write Cowrie JSON Lines logs into separate Docker volumes mounted read-only inside Logstash.
2. **Input (`10-input-honeypot.conf`):** Reads `/var/log/honeypot/cowrie.json*` and `/var/log/cowrie/cowrie.json*` with `codec => json`, inode-backed `sincedb`, and `tags => ["honeypot"]`.
3. **Normalisation (`20-filter-cowrie.conf`):** Drops Cowrie's internal healthcheck events (`src_ip == "127.0.0.1"`), converts `timestamp` to `@timestamp`, renames fields to ECS, generates a deterministic SHA-256 `event.id` (`fingerprint`), enriches IP geolocation (`source.geo.*`), and removes `[event][original]` (data minimisation) and fields not mapped in `template-honeypot.json`.
4. **Classification (`30-filter-mitre.conf`):** Runs chained, rule-based `translate` lookups (never AI) against YAML dictionaries in `elk/logstash/mappings/`.
5. **Storage & Delivery (`90-output.conf`):** Writes `honeypot`-tagged events into the `logs-honeypot-default` Elasticsearch data stream using the least-privilege `logstash_writer` account. The backend reads via `sentinel_reader` and formats `mitre_tactic` / `mitre_technique` as `"${id} - ${name}"`.

## Rule-Based MITRE ATT&CK, `attack_type` & Severity Mapping

### Normalized Dictionary Chain

To avoid repeating official MITRE names and tactic IDs across multiple Cowrie events, `30-filter-mitre.conf` chains flat YAML dictionaries:

- `event.action` → `threat.technique.id` (`mitre.yml`), `attack_type` (`attack-types.yml`), `severity` (`severity.yml`)
- `threat.technique.id` → `threat.technique.name` (`mitre-technique-names.yml`), `threat.tactic.id` (`mitre-tactic-ids.yml`)
- `threat.tactic.id` → `threat.tactic.name` (`mitre-tactic-names.yml`)

### Complete Mapping Table

| Cowrie `event.action` | `threat.technique.id` | `threat.technique.name` | `threat.tactic.id` | `threat.tactic.name` | `attack_type` | `severity` |
| --- | --- | --- | --- | --- | --- | --- |
| `cowrie.session.connect` | `T1046` | `Network Service Discovery` | `TA0007` | `Discovery` | `port_scan` | `low` |
| `cowrie.client.version` | `T1595` | `Active Scanning` | `TA0043` | `Reconnaissance` | `port_scan` | `low` |
| `cowrie.login.failed` | `T1110.001` | `Brute Force: Password Guessing` | `TA0006` | `Credential Access` | `brute_force` | `low` |
| `cowrie.login.success` | `T1078` | `Valid Accounts` | `TA0001` | `Initial Access` | `brute_force` | `medium` |
| `cowrie.command.input` | `T1059.004` | `Command and Scripting Interpreter: Unix Shell` | `TA0002` | `Execution` | `command_injection` | `high` |
| `cowrie.command.failed` | `T1059.004` | `Command and Scripting Interpreter: Unix Shell` | `TA0002` | `Execution` | `command_injection` | `high` |
| `cowrie.session.file_download` | `T1105` | `Ingress Tool Transfer` | `TA0011` | `Command and Control` | `malware_drop` | `critical` |
| `cowrie.session.file_download.failed` | `T1105` | `Ingress Tool Transfer` | `TA0011` | `Command and Control` | `malware_drop` | `high` |
| `cowrie.session.file_upload` | `T1105` | `Ingress Tool Transfer` | `TA0011` | `Command and Control` | `malware_drop` | `critical` |
| `cowrie.direct-tcpip.request` | `T1090` | `Proxy` | `TA0011` | `Command and Control` | `exploit` | `high` |
| `cowrie.session.closed` | `none` | `None` | `none` | `None` | `other` | `low` |
| `cowrie.client.kex` | `none` | `None` | `none` | `None` | `other` | `low` |
| `cowrie.client.size` | `none` | `None` | `none` | `None` | `other` | `low` |
| *(unmapped fallback)* | `unknown` | `Unknown` | `unknown` | `Unknown` | `other` | `low` |

### Design Notes

- **Lifecycle events (`"none"`) vs unmapped events (`"unknown"`):** Non-attack protocol lifecycle events (`cowrie.session.closed`, `cowrie.client.kex`, `cowrie.client.size`) are explicitly mapped to `"none"` / `"None"` so queries can distinguish expected benign session metadata from genuinely unrecognised future events (`"unknown"` / `"Unknown"`).
- **Contract consistency:** Every `attack_type` value matches `AttackType` (`brute_force`, `malware_drop`, `port_scan`, `exploit`, `command_injection`, `other`), and every `severity` value matches `Severity` (`critical`, `high`, `medium`, `low`) in `shared/types/attack.types.ts`.
- **Single source of truth for tactics/names:** Adding a new honeypot event only requires one line in `mitre.yml`, `attack-types.yml`, and `severity.yml` when its MITRE technique already exists in the lookup tables.
- **No dynamic AI or external enrichment:** Classification is 100 % deterministic and local to Logstash. VirusTotal IP reputation is fetched on demand by the backend and never changes `severity`.
