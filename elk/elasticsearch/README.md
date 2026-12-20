# Elasticsearch 8 & ELK Setup

Elasticsearch 8.19 stores honeypot attack events (`logs-honeypot-*`) and application logs
(`logs-app-*`). Security (`xpack.security.enabled=true`) is enabled in every environment.

## Services

| Service | Image | Network | Ports on host | Role |
|---------|-------|---------|---------------|------|
| `elasticsearch` | `docker.elastic.co/elasticsearch/elasticsearch:8.19.26` | `data_net` | None | Single-node store (`-Xms512m -Xmx1g`) |
| `elk-setup` | `curlimages/curl:8.10.1` | `data_net` | None | One-shot init container (`restart: "no"`) |

- **No host ports published:** Elasticsearch is reachable only inside `data_net` (from
  `elk-setup`, `logstash` and `backend`). Debug commands run via `docker compose exec`.
- **Healthcheck (`yellow`):** On a single node, replicas cannot be assigned, so an index
  with replicas stays `yellow` permanently. Waiting for `yellow` verifies all primary
  shards are ready without blocking startup.
- **Same version everywhere:** Elasticsearch, Logstash and Kibana use the same tag
  (8.19.26). Logstash 8.13.x hung its API on recent kernels (JRuby `TCP_INFO` bug).
- **Logstash settings:** `elk/logstash/config/logstash.yml` is mounted read-only and keeps
  the monitoring API (port 9600, no authentication) on `127.0.0.1`. Add Logstash settings
  to that file, never as environment variables: the image would try to write them into the
  read-only file and Logstash would not start.

## Files

| File | Purpose |
|------|---------|
| `setup.sh` | Idempotent one-shot script run by `elk-setup`: waits for ES, applies ILM, templates, and least-privilege roles/users, then exits `0` |
| `ilm-policy.json` | 90-day retention policy (`sentinel-logs`) |
| `component-settings.json` | Reusable settings (`sentinel-settings`): 1 primary shard, 0 replicas, ILM policy `sentinel-logs` |
| `template-honeypot.json` | Data stream template for `logs-honeypot-*` (`priority: 200`, ECS fields) |
| `template-app.json` | Data stream template for `logs-app-*` (`priority: 200`, Nginx and backend logs) |

## Data Stream Templates (`logs-honeypot` & `logs-app`)

Both templates enable `"data_stream": {}`, compose `"sentinel-settings"` (`1` primary shard,
`0` replicas, `sentinel-logs` ILM policy), and set `"priority": 200` so they take precedence
over Elasticsearch 8's built-in `logs` template (`logs-*-*`, priority `100`).

### `logs-honeypot-*` ↔ `shared/types/attack.types.ts`

Mapping contract between ECS fields in `template-honeypot.json` and `AttackEvent` /
`HoneypotStatus` consumed by the backend and frontend:

| Elasticsearch ECS field | Mapping type | `AttackEvent` field | Notes |
|-------------------------|--------------|---------------------|-------|
| `@timestamp` | `date` | `timestamp` | ISO 8601 UTC; also used by `HoneypotStatus.last_attack_at` |
| `event.id` | `keyword` | `id` | Deterministic SHA-256; cursor tiebreaker (`search_after`) |
| `event.action` | `keyword` | — | Raw Cowrie `eventid` (`cowrie.login.failed`, etc.) |
| `source.ip` | `ip` | `source_ip` | Supports CIDR filtering |
| `source.geo.country_iso_code` | `keyword` | `source_country` | ISO 3166-1 alpha-2 |
| `source.geo.city_name` | `keyword` | `source_city` | City name from Logstash GeoIP |
| `source.geo.location` | `geo_point` | `source_lat`, `source_lng` | ES GeoIP uses `{ lat, lon }`; backend maps `lon` → `source_lng` |
| `network.protocol` | `keyword` | `protocol` | `ssh`, `telnet`, etc. |
| `honeypot.type` | `keyword` | `honeypot_type` | `cowrie`, `dionaea`, `heralding` (`HoneypotStatus.name`) |
| `honeypot.session` | `keyword` | — | Correlates events of a single attacker session |
| `attack_type` | `keyword` | `attack_type` | `brute_force`, `malware_drop`, `port_scan`, `exploit`, `command_injection`, `other` |
| `severity` | `keyword` | `severity` | `critical`, `high`, `medium`, `low` |
| `threat.tactic.{id,name}` | `keyword` | `mitre_tactic` | Backend formats `"${id} - ${name}"` |
| `threat.technique.{id,name}` | `keyword` | `mitre_technique` | Backend formats `"${id} - ${name}"` |
| `credentials.{username,password}` | `keyword` | `credentials_used` | Captured SSH/Telnet login pairs |
| `command` | `text` | `session_commands` | Full-text searchable attacker input |
| `file_hash` | `keyword` | `malware_hash` | SHA-256 of downloaded payload (binaries never served) |

### `logs-app-*`

Stores Nginx JSON access logs (`nginx/nginx.conf`) and structured NestJS logs:
`@timestamp` (`date`), `service` (`keyword`), `level` (`keyword`), `message` (`text`),
`client_ip` (`ip`), `method` (`keyword`), `uri` (`keyword`), `status` (`integer`),
`bytes` (`long`), `duration` (`float`), and `user_agent` (`keyword`).

## Retention Policy (`sentinel-logs`)

| Phase | Trigger | Actions |
|-------|---------|---------|
| `hot` | Active write index | Rollover at `1d` or `5gb` primary shard size |
| `warm` | `7d` after rollover | Set `readonly` and `forcemerge` to `1` segment |
| `delete` | `90d` after rollover | Delete backing index |

## Roles and Users (least privilege)

Every client of Elasticsearch has its own user, created by `setup.sh` with the password
from `.env`. The `elastic` superuser is only used by `elk-setup`.

| User | Role | Cluster | Indices (`logs-honeypot-*`, `logs-app-*`) | Used by |
|------|------|---------|-------------------------------------------|---------|
| `${LOGSTASH_ES_USER}` | `logstash_writer` | `monitor` | `create_doc`, `auto_configure` | Logstash |
| `${BACKEND_ES_USER}` | `sentinel_reader` | `monitor` | `read`, `view_index_metadata` | Backend |
| `kibana_system` | built-in | — | — | Kibana (password from `KIBANA_SYSTEM_PASSWORD`) |
| `elastic` | `superuser` | all | all | `elk-setup` only |

- **`monitor`:** the Logstash output calls `GET /` on startup to read the cluster version.
  Without it the pipeline fails with `Could not read Elasticsearch`.
- **`create_doc`, not `index`:** Logstash can append events but never overwrite or delete
  them, so a compromised Logstash cannot tamper with past attack logs.
- **`auto_configure`, not `create_index`:** the first event creates the data stream from its
  template. `create_index` would also let Logstash create arbitrary data streams by hand.
- **`ELASTIC_PASSWORD` outside `elk-setup`:** only the `elasticsearch` container has it,
  because the image uses it to create the superuser on first start, and its healthcheck runs
  before `elk-setup` has created any other user. No client service has it.

## Start and Verify

Make sure `.env` exists (see `CONTRIBUTING.md`) and start Elasticsearch with `elk-setup`:

```bash
docker compose -f docker-compose.dev.yml up -d elasticsearch elk-setup
```

1. **Container health and exit code:**

```bash
docker compose -f docker-compose.dev.yml ps -a elasticsearch elk-setup
docker compose -f docker-compose.dev.yml logs elk-setup
```

`sentinel-elasticsearch` must report `healthy` and `sentinel-elk-setup` must exit with
code `0` ending in `[elk-setup] Done`.

2. **Authentication enforced (`401` without credentials):**

```bash
docker compose -f docker-compose.dev.yml exec elasticsearch \
  curl -i http://localhost:9200/
```

3. **ILM policy and component template applied:**

```bash
docker compose -f docker-compose.dev.yml exec elasticsearch \
  sh -c 'AUTH="elastic:$ELASTIC_PASSWORD"; curl -fsS -u "$AUTH" "http://localhost:9200/_ilm/policy/sentinel-logs?pretty"'

docker compose -f docker-compose.dev.yml exec elasticsearch \
  sh -c 'AUTH="elastic:$ELASTIC_PASSWORD"; curl -fsS -u "$AUTH" "http://localhost:9200/_component_template/sentinel-settings?pretty"'
```

4. **Index templates and ECS `geo_point` mapping verified:**

```bash
docker compose -f docker-compose.dev.yml exec elasticsearch \
  sh -c 'AUTH="elastic:$ELASTIC_PASSWORD"; curl -fsS -u "$AUTH" "http://localhost:9200/_index_template/logs-honeypot?pretty"'

docker compose -f docker-compose.dev.yml exec elasticsearch \
  sh -c 'AUTH="elastic:$ELASTIC_PASSWORD"; curl -fsS -u "$AUTH" "http://localhost:9200/_index_template/logs-app?pretty"'
```

Test indexing an ECS document into a temporary data stream (`logs-honeypot-test`, also
matched by the `logs-honeypot` template), verify `source.geo.location` is mapped as
`geo_point`, and clean up the test stream afterwards:

```bash
docker compose -f docker-compose.dev.yml exec elasticsearch \
  sh -c 'AUTH="elastic:$ELASTIC_PASSWORD"; curl -fsS -u "$AUTH" -X POST \
    "http://localhost:9200/logs-honeypot-test/_doc" \
    -H "Content-Type: application/json" \
    -d '\''{"@timestamp":"2026-12-15T12:00:00Z","event":{"id":"test-1","action":"cowrie.session.connect"},"source":{"ip":"8.8.8.8","geo":{"country_iso_code":"US","city_name":"Mountain View","location":{"lat":37.386,"lon":-122.0838}}},"network":{"protocol":"ssh"},"honeypot":{"type":"cowrie","session":"s1"},"severity":"low"}'\'' \
  && curl -fsS -u "$AUTH" "http://localhost:9200/logs-honeypot-test/_mapping?pretty" \
  && curl -fsS -u "$AUTH" -X DELETE "http://localhost:9200/_data_stream/logs-honeypot-test"'
```

5. **Idempotency check:** re-running `elk-setup` must succeed with exit code `0`:

```bash
docker compose -f docker-compose.dev.yml up elk-setup
```

6. **Least privilege:** each command runs inside the service's own container with its own
   credentials, so no password is typed or printed.

```bash
# Backend (sentinel_reader): read 200, write 403
docker compose -f docker-compose.dev.yml exec -T backend node -e '
const h = { authorization: "Basic " + Buffer.from(process.env.ELASTICSEARCH_USER + ":" + process.env.ELASTICSEARCH_PASSWORD).toString("base64"), "content-type": "application/json" };
(async () => {
  for (const [m, p, b] of [["GET", "/logs-honeypot-*/_search?size=0"], ["POST", "/logs-honeypot-default/_doc", "{\"@timestamp\":\"2026-01-01T00:00:00Z\"}"]])
    console.log(m, p, (await fetch("http://elasticsearch:9200" + p, { method: m, headers: h, body: b })).status);
})();'

# Logstash (logstash_writer): search 403, create a data stream by hand 403
docker compose -f docker-compose.dev.yml exec logstash sh -c '
for r in "GET /logs-honeypot-*/_search?size=0" "PUT /_data_stream/logs-honeypot-test"; do
  set -- $r
  printf "%s %s " "$1" "$2"
  curl -s -o /dev/null -w "%{http_code}\n" -u "$LOGSTASH_ES_USER:$LOGSTASH_ES_PASSWORD" -X "$1" "http://elasticsearch:9200$2"
done'
```

> Never print `.env` or hardcode passwords in commands, commits, or PR descriptions.
