# Elasticsearch 8 & ELK Setup

Elasticsearch 8.13 stores honeypot attack events (`logs-honeypot-*`) and application logs
(`logs-app-*`). Security (`xpack.security.enabled=true`) is enabled in every environment.

## Services

| Service | Image | Network | Ports on host | Role |
|---------|-------|---------|---------------|------|
| `elasticsearch` | `docker.elastic.co/elasticsearch/elasticsearch:8.13.4` | `data_net` | None | Single-node store (`-Xms512m -Xmx1g`) |
| `elk-setup` | `curlimages/curl:8.10.1` | `data_net` | None | One-shot init container (`restart: "no"`) |

- **No host ports published:** Elasticsearch is reachable only inside `data_net` (from
  `elk-setup`, `logstash` and `backend`). Debug commands run via `docker compose exec`.
- **Healthcheck (`yellow`):** On a single node, replicas cannot be assigned, so an index
  with replicas stays `yellow` permanently. Waiting for `yellow` verifies all primary
  shards are ready without blocking startup.

## Files

| File | Purpose |
|------|---------|
| `setup.sh` | Idempotent one-shot script run by `elk-setup`: waits for ES, applies ILM, templates, and least-privilege roles/users, then exits `0` |
| `ilm-policy.json` | 90-day retention policy (`sentinel-logs`) |
| `component-settings.json` | Reusable settings (`sentinel-settings`): 1 primary shard, 0 replicas, ILM policy `sentinel-logs` |
| `template-honeypot.json` | Data stream template for `logs-honeypot-*` (`priority: 200`, ECS fields) |
| `template-app.json` | Data stream template for `logs-app-*` (`priority: 200`, Nginx and backend logs) |

## Retention Policy (`sentinel-logs`)

| Phase | Trigger | Actions |
|-------|---------|---------|
| `hot` | Active write index | Rollover at `1d` or `5gb` primary shard size |
| `warm` | `7d` after rollover | Set `readonly` and `forcemerge` to `1` segment |
| `delete` | `90d` after rollover | Delete backing index |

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

4. **Idempotency check:** re-running `elk-setup` must succeed with exit code `0`:

```bash
docker compose -f docker-compose.dev.yml up elk-setup
```

> Never print `.env` or hardcode passwords in commands, commits, or PR descriptions.
