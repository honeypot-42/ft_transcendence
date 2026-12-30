# Backend Docker image

How the backend image is built, how to use it, and why the `Dockerfile` looks the way
it does. Related issue: #23.

Files involved:

| File | Purpose |
|------|---------|
| `backend/Dockerfile` | Multi-stage build: `base`, `dev`, `build`, `prod` |
| `backend/.dockerignore` | Keeps local files out of the build context and the image |
| `docker-compose.dev.yml` | Builds the `dev` target for the `backend` service |

---

## 1. How it works

### Multi-stage build

Every `FROM` starts a **new, empty image**. Nothing from one stage reaches the next one
unless it is copied explicitly with `COPY --from=<stage>`. The `--target` flag (or
`build.target` in compose) chooses which stage becomes the final image; the other stages
are only scaffolding and are thrown away.

```
node:24-alpine
   └── base  (WORKDIR /app)
        ├── dev    deps + devDeps, no source code     ← docker-compose.dev.yml
        └── build  deps + devDeps + src → dist/
                      │
                      │  COPY --from=build /app/dist  (the only thing that crosses)
                      ▼
node:24-alpine
   └── prod   production deps + dist/, runs as `node`
```

| Stage | Used for | Contains |
|-------|----------|----------|
| `base` | Shared start of `dev` and `build` | Node 24 on Alpine, `WORKDIR /app` |
| `dev` | Local development with hot reload | All dependencies. The source code is **not** copied: compose mounts it |
| `build` | Compiling TypeScript | All dependencies + source code → `dist/` |
| `prod` | Evaluation / final image | `dist/`, production dependencies, `package*.json`. No `src/`, no compiler |

Why not a single stage: compiling needs TypeScript, the Nest CLI and `src/`, while
running only needs `dist/` and the production dependencies. A single stage would ship
all of it: a bigger image and a bigger attack surface (more packages that can have
vulnerabilities, plus the source code).

### Hot reload in `dev`

`docker-compose.dev.yml` mounts three volumes on the `backend` service:

```yaml
volumes:
  - ./backend:/app        # bind mount: /app in the container IS your backend/ folder
  - /app/node_modules     # anonymous volume: keeps the image's node_modules
  - avatars_data:/data/avatars   # named volume: the avatars survive a rebuild
```

- Saving a file on the host changes it inside the container at once, and
  `nest start --watch` recompiles and restarts. In the log:
  `File change detected. Starting incremental compilation...`
- The bind mount would hide the `node_modules` installed by `npm ci` in the image. The
  anonymous volume covers that path, so the container uses the image's modules (built
  for Alpine/musl) and never the ones on your host (built for glibc).

---

## 2. How to use it

All commands run from the repository root.

```sh
# Development (needs your .env; also starts postgres, elasticsearch and elk-setup)
docker compose -f docker-compose.dev.yml up --build backend
# → [Bootstrap] SENTINEL backend listening on internal port 3001

# Production image
docker build --target prod -t sentinel-backend:prod backend
```

The `prod` image fails Joi validation if it is started without the environment
variables, so check it with `--entrypoint`: it inspects the image without starting
the app.

```sh
docker run --rm --entrypoint whoami sentinel-backend:prod                            # → node
docker run --rm --entrypoint ls sentinel-backend:prod /app                           # → dist node_modules package-lock.json package.json
docker run --rm --entrypoint ls sentinel-backend:prod /app/node_modules/typescript   # → must fail
docker run --rm --entrypoint npm sentinel-backend:prod audit --omit=dev              # → found 0 vulnerabilities
```

Same checks as CI (`.github/workflows/ci.yml`, job *Docker*):

```sh
docker run --rm -i hadolint/hadolint:v2.15.1 hadolint --failure-threshold warning - < backend/Dockerfile
docker compose -f docker-compose.dev.yml --env-file .env.example config -q
```

> Never run `docker compose ... config` without `-q` against your real `.env`: it prints
> every variable, passwords included.

---

## 3. Design decisions

| Decision | Why |
|----------|-----|
| `node:24-alpine` | Small base image. Node 24 is LTS and the same major version as CI, `@types/node` and the frontend, so the tests run on what production runs |
| `base` stage | The Node version is written once for `dev` and `build` |
| `prod` starts again `FROM node:24-alpine` | Makes it explicit that `prod` inherits nothing from the build stages |
| `package*.json` copied **before** `npm ci`, source code after | Layer cache: `npm ci` only runs again when the dependencies change, not on every code change |
| `npm ci`, never `npm install` | Installs exactly what `package-lock.json` says, the same lockfile `npm audit` checks |
| `--omit=dev --omit=optional` in `prod` | See [Why `--omit=optional`](#why---omitoptional) |
| `npm cache clean --force` in the **same** `RUN` | A separate `RUN` would leave the cache stored in the previous layer |
| `.dockerignore` | Build context goes from ~209 MB to ~460 kB. Keeps the host `node_modules` (glibc binaries, would break `bcrypt` on Alpine) and any `.env*` out of the image |
| `USER node` in `prod`, after every `COPY`/`RUN` | Installing needs root; running does not. Files stay owned by root, so the process can read its code but not modify it (least privilege) |
| No `--chown` on `COPY --from=build` | Same reason: `node` only needs to read `dist/` |
| `USER node` also in `dev` | Otherwise `nest start --watch` writes `backend/dist/` on the host as root, and deleting it needs `sudo`. Works because `node` is uid 1000, the usual uid of the first user on Linux |
| `chown node:node /app` in `dev` | Lets `node` write in `/app` when the image runs without the bind mount. With the bind mount, the host folder's permissions apply |
| `/data/avatars` owned by `node` in `dev` and `prod` | A new named volume copies the owner of the folder. Without the `chown` it would belong to root and `node` could not save the avatars |
| `CMD` in JSON (exec) form | Required by hadolint (DL3025) |
| `CMD ["node", "dist/main"]` in `prod`, not `npm run start:prod` | `node` is PID 1 and gets `SIGTERM` from `docker stop` directly. With `npm` in front the signal may not arrive and the container waits 10 s before being killed. Being PID 1 is not enough: Linux ignores signals sent to PID 1 unless the process handles them, so `main.ts` calls `app.enableShutdownHooks()` to handle `SIGTERM` (close connections, then exit) |

### Why `--omit=optional`

With `--omit=dev` alone, `typescript` and `ts-node` were still in the `prod` image:

```
$ docker run --rm --entrypoint npm sentinel-backend:prod ls typescript --omit=dev
backend@0.0.1 /app
`-- typeorm@1.1.4
  `-- ts-node@10.9.2
    `-- typescript@5.9.3
```

- `typeorm` declares `ts-node` as an **optional peer dependency** (its CLI uses it to read
  `.ts` migrations), and `ts-node`/`typescript` are also our devDependencies.
- npm marks those packages as `devOptional` in `package-lock.json` (18 packages).
- npm docs (`omit` option): *"If a package is type `devOptional`, it is only omitted if
  both `dev` and `optional` are omitted."*

Is `--omit=optional` safe? The `optional` packages in the lockfile are platform binaries
of dev tools (`@parcel/watcher-*`, `@unrs/resolver-binding-*`), `uglify-js`,
`@colors/colors` and `pg-cloudflare`. The only one under a production dependency is
`pg-cloudflare`, which `pg` loads only on Cloudflare Workers. `bcrypt` is a regular
dependency and is not affected: it ships a musl prebuild (`bcrypt.musl.node`) that loads
on Alpine.

Consequence: `npm run migration:run` cannot work in `prod` (no `ts-node`, no `src/`).
See [Migrations run on startup](#migrations-run-on-startup).

---

## 4. Lint and build messages

What each message means and why it is accepted or how it was fixed.

### hadolint

CI fails from `warning` up (`--failure-threshold warning`); `info` does not fail.

| Rule | Level | Status | Explanation |
|------|-------|--------|-------------|
| DL3022 `COPY --from should reference a previously defined FROM alias` | warning | **Fixed** | `prod` copied from `build` before the `build` stage existed. Docker then looks for an image called `build` on Docker Hub (`pull access denied for build`). A stage can only be referenced after it is defined |
| DL3059 `Multiple consecutive RUN instructions` | info | **Fixed** | `npm ci` and `chown` merged into one `RUN`: one layer less |
| DL3066 `Non-numeric user-id may not be resolvable by host system` | info | **Accepted** | The official `node` image always ships the user `node` (uid 1000), and issue #23 asks for `USER node`. Can be silenced with `# hadolint ignore=DL3066` above each `USER`, the same pattern as `nginx/Dockerfile` |

### npm / Docker output

| Message | Where | Status | Explanation |
|---------|-------|--------|-------------|
| `npm warn using --force Recommended protections disabled.` | `prod` | Accepted | Printed by `npm cache clean --force`: npm refuses to clean the cache without `--force`. It only affects that command |
| `npm notice New major version of npm available! 11.x -> 12.x` | every `npm` run | Accepted | Update notifier, informative only. Do **not** upgrade npm in the image: npm 11 ships with `node:24-alpine`. Can be silenced with `ENV NPM_CONFIG_UPDATE_NOTIFIER=false` |
| `19 moderate severity vulnerabilities` | `dev`, `build` | Accepted | These stages install the devDependencies. The `prod` image is the one that matters, and `npm audit --omit=dev` there gives `found 0 vulnerabilities` |
| `npm warn deprecated glob@10.5.0` | `dev`, `build` | Accepted | Comes from a dev tool, not present in `prod` |
| `DEPRECATED: The legacy builder is deprecated` | `docker build` | Local only | Without BuildKit (`buildx`), Docker builds every stage up to the target in order, so `--target prod` also builds `dev`. BuildKit builds only the stages the target needs. Install the `docker-buildx-plugin` package to use it |

---

## 5. Troubleshooting

| Symptom | Cause and fix |
|---------|---------------|
| `npm ci` fails with `gyp` / `make` errors | A native module has no prebuild for musl. Add `RUN apk add --no-cache python3 make g++` in the stage that installs (hadolint will ask to pin versions, DL3018) |
| `EACCES` writing `dist/` in `dev` | Your host uid is not 1000 (`id -u`). Remove `USER node` from the `dev` stage only, never from `prod` |
| `backend/dist/` owned by root on the host | The `dev` container ran as root (old image). Rebuild with `--build` and delete the folder once with `sudo rm -rf backend/dist` |
| Build context of hundreds of MB | `backend/.dockerignore` missing or empty |

---

## 6. Related decisions (issue #23)

### Migrations run on startup

`src/app.module.ts` sets `migrationsRun: true` and loads the **compiled** migrations:

```ts
migrations: [join(__dirname, 'database', 'migrations', '*.js')],
```

- `prod` has no `ts-node` and no `src/`, so `npm run migration:run` cannot work there.
  Running them from `dist/` works the same in `dev` (Nest also compiles to `dist/`) and
  in `prod`, with no extra command before `CMD` (`node` stays PID 1).
- `__dirname` instead of a relative path: it does not depend on the directory the
  process starts from.
- Only `*.js`: in e2e tests `ts-jest` loads `app.module.ts` from `src/`, where there are
  no `.js` files, so the tests do not migrate by themselves. CI runs the migrations
  before the e2e tests (issue #119).
- If a migration fails, the backend does not start and compose restarts it: better than
  running on a half-applied schema. `synchronize` stays `false`.
- Create, run or revert by hand: `backend/README.md` › *Database migrations*.

### The backend always runs inside Docker

PostgreSQL and Elasticsearch are only reachable inside the Docker network, and their
ports are never published. A backend started on the host cannot reach them, so:

- `src/app.module.ts` uses `ignoreEnvFile: true`: no `.env` is read, every value comes
  from compose. Without it, `ConfigModule` would look for `.env` in the working
  directory (`/app/.env`); the old `envFilePath: '../.env'` pointed to `/.env` inside the
  container and depended on where the process was started.
- `.env.example` no longer has the "Backend outside Docker only" block
  (`DATABASE_URL`, `ELASTICSEARCH_*`): compose builds them.
