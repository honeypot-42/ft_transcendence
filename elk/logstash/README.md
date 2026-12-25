# Logstash Pipeline & Mappings

Modular Logstash configuration for ingesting honeypot logs, normalising events to ECS, enriching IP addresses with GeoIP and MITRE ATT&CK metadata, and writing into Elasticsearch data streams.

## Pipeline Layout

Logstash loads every `.conf` file in `pipeline/` in lexicographical order and runs them as one ordered pipeline:

| File | Stage | Responsibility |
| --- | --- | --- |
| `pipeline/10-input-honeypot.conf` | Input | Tails `/var/log/honeypot/cowrie.json*` (simulator) and `/var/log/cowrie/cowrie.json*` (real Cowrie) (`codec => json`, `tags => ["honeypot"]`) with inode-backed `sincedb`. |
| `pipeline/20-filter-cowrie.conf` | Filter | Drops Cowrie's own healthcheck events (`src_ip` `127.0.0.1`), parses `@timestamp`, renames Cowrie fields to ECS, builds deterministic SHA-256 `event.id`, runs `geoip` (`ecs_compatibility => v8`), and removes `[event][original]` and fields not mapped in `template-honeypot.json`. |
| `pipeline/30-filter-mitre.conf` | Filter | Chains rule-based `translate` lookups across `mappings/*.yml` to populate `threat.technique.{id,name}`, `threat.tactic.{id,name}`, `attack_type`, and `severity` (see [docs/architecture.md](../../docs/architecture.md)). |
| `pipeline/90-output.conf` | Output | Sends `honeypot`-tagged events to the `logs-honeypot-default` data stream (`logs-honeypot` template). |

> **Ordering matters:** `20-filter-cowrie.conf` renames `eventid` to `[event][action]` before `30-filter-mitre.conf` looks it up, and `fingerprint` hashes `timestamp` before `mutate { remove_field }` drops it.

## Key Design Decisions

- **Log rotation & `sincedb`:** `10-input-honeypot.conf` watches `/var/log/honeypot/cowrie.json*` (simulator) and `/var/log/cowrie/cowrie.json*` (real Cowrie, evaluation compose only; both mounted read-only) and stores read offsets in `/usr/share/logstash/data/sincedb-cowrie` (persisted in the `logstash_data` Docker volume). Because rename-based log rotation preserves file inodes, Logstash picks up `cowrie.json.1` without re-ingesting lines across rotations or container restarts.
- **GeoIP without a MaxMind key:** No MaxMind account or licence key is required. By default Logstash 8.19 downloads Elastic's free GeoIP database from `geoip.elastic.co` on startup (accepting MaxMind's EULA automatically) and stores it under `/usr/share/logstash/data/geoip_database_management/`, enriching `source.geo.country_iso_code`, `source.geo.city_name`, and `source.geo.location` (`geo_point`). If startup has no internet access, it logs a sync error and falls back to the bundled Creative Commons database (country-level coordinates, no `city_name`). For strictly air-gapped deployments that never want the download, set `xpack.geoip.downloader.enabled: false` in `elk/logstash/config/logstash.yml` (keeps the CC database indefinitely, without `city_name`, and avoids the 30-day `_geoip_expired_database` expiry of downloaded EULA databases).
- **GDPR / data minimisation:** The `json` codec attaches raw lines under `[event][original]`, which would duplicate attacker-supplied credentials (`credentials.username`, `credentials.password`). `20-filter-cowrie.conf` deletes `[event][original]` along with unused metadata (`version`, `url`, `outfile`, `duration`, `src_port`, `dst_port`, etc.).

## Verification

### 1. Static Config Check

Run Logstash's built-in config syntax test without starting Elasticsearch:

```bash
docker run --rm -e LOGSTASH_ES_USER=x -e LOGSTASH_ES_PASSWORD=x \
  -v "$PWD/elk/logstash/pipeline:/usr/share/logstash/pipeline:ro" \
  -v "$PWD/elk/logstash/mappings:/usr/share/logstash/mappings:ro" \
  docker.elastic.co/logstash/logstash:8.19.26 \
  logstash --config.test_and_exit -f /usr/share/logstash/pipeline
```

### 2. Live Ingestion & `sincedb` Check (Dev Stack)

Start Elasticsearch, bootstrap setup, Logstash, and the Cowrie simulator:

```bash
docker compose -f docker-compose.dev.yml up -d elasticsearch elk-setup logstash simulator
```

Verify that events land in `logs-honeypot-default` with `@timestamp`, SHA-256 `event.id`, `source.geo.location`, `threat.technique.{id,name}`, `threat.tactic.{id,name}`, `attack_type`, `severity`, and none of the dropped fields (`version`, `duration`, `event.original`). Ensure `cowrie.session.file_download` events carry `severity: "critical"` and `attack_type: "malware_drop"`:

```bash
docker compose -f docker-compose.dev.yml exec elasticsearch sh -c \
  'curl -fsS -u "elastic:$ELASTIC_PASSWORD" "http://localhost:9200/logs-honeypot-default/_search?size=1&sort=@timestamp:desc&pretty"'
```

To verify `sincedb` persists inside the `logstash_data` volume (not just inside a reused container), pause the simulator, record `_count`, recreate the `logstash` container from scratch, and confirm `_count` does not double:

```bash
docker compose -f docker-compose.dev.yml stop simulator
docker compose -f docker-compose.dev.yml exec elasticsearch sh -c \
  'curl -fsS -u "elastic:$ELASTIC_PASSWORD" "http://localhost:9200/logs-honeypot-default/_count?pretty"'
docker compose -f docker-compose.dev.yml up -d --force-recreate logstash
docker compose -f docker-compose.dev.yml exec elasticsearch sh -c \
  'curl -fsS -u "elastic:$ELASTIC_PASSWORD" "http://localhost:9200/logs-honeypot-default/_count?pretty"'
```
