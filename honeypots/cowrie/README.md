# Cowrie — SSH/Telnet honeypot

Cowrie emulates an SSH and Telnet server with a fake shell. Attackers log in, run
commands and download tools; Cowrie records everything as JSON. Logstash reads that
log and sends it to Elasticsearch (`logs-honeypot-default`).

| | |
|---|---|
| Image | `cowrie/cowrie:3.1.12` (pinned, distroless: no shell inside) |
| Ports | `2222` → SSH, `2323` → Telnet (`2223` inside the container) |
| Config | `cowrie.cfg` in this folder: only the values that differ from the image defaults |
| Logs | `cowrie_logs` volume → `/var/log/cowrie/cowrie.json` in Logstash (read-only) |
| Runs in | Evaluation compose (`docker-compose.yml`). Not in development: the simulator replaces it |

## Containment

Cowrie is the only service that talks to attackers, so we assume it can be
compromised and design so that a compromise reaches nothing else.

| Measure | Where | Why |
|---|---|---|
| Own network `honeypot_net`, no other service in it | `docker-compose.yml` | Docker DNS only resolves services on shared networks: `backend`, `postgres`, `elasticsearch`… do not exist for Cowrie. Traffic between Docker networks is dropped by the host firewall |
| Only channel out: its log file, read-only for Logstash | `cowrie_logs` volume | No socket or API between Cowrie and the rest. Logstash cannot be changed through it |
| Own log volume, separate from the simulator's `honeypot_logs` | `docker-compose.yml` | Both write `cowrie.json`: one could overwrite or forge the other's events |
| No capabilities, `no-new-privileges`, not `privileged`, non-root user (999) | `docker-compose.yml` / image | Fewer tools for a container escape |
| Read-only root filesystem | `read_only: true` | Only `var/` (image volume: logs, downloads, host keys) is writable |
| CPU and memory limits | `deploy.resources` | An attack cannot starve the host |
| SSH forwarding disabled | `cowrie.cfg` | With the default (`forwarding = true`), `ssh -L` / `ssh -D` turn Cowrie into a proxy to attack third parties from our IP |
| Fake hostname (`web-prod-02`) | `cowrie.cfg` | The default `svr04` is a known Cowrie fingerprint |
| Downloads kept only inside Cowrie's own volume; only their SHA-256 (`file_hash`) reaches the SIEM | Cowrie + Logstash | No other service mounts the files: the app never serves malware |

### Accepted risk: outbound internet access

`honeypot_net` cannot be `internal: true`: an internal network has no gateway, so
the published ports 2222/2323 would not work. Therefore Cowrie can open outbound
connections:

- Its fake `wget`/`curl` really download the URL (that is how the file hash is captured).
- From `honeypot_net`, the host's published ports (Nginx 80/443) are reachable, the
  same as from the internet and with the same protections.

On a local evaluation machine this is accepted and documented. On the VPS (issue #41),
outbound traffic from the `honeypot_net` subnet is restricted with host firewall
rules in the `DOCKER-USER` chain.

## Verify

```bash
docker compose up -d --build && docker compose ps    # all healthy

# An "attack" (any password is accepted)
ssh -p 2222 -o StrictHostKeyChecking=no root@localhost

# SSH forwarding is refused: "open failed: unknown channel type"
ssh -p 2222 -N -L 18080:example.com:80 root@localhost   # then: curl localhost:18080

# Isolation: from Cowrie's network namespace no service resolves
docker run --rm --network container:sentinel-cowrie-1 python:3.12-alpine \
  python -c "import socket; socket.gethostbyname('elasticsearch')"   # → error
```
