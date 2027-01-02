# Contributing Guide — ft_transcendence

> Read this before your first commit. These rules are mandatory for every team member.

---

## 0. One-time setup

Commit with **your own** GitHub account. The subject requires commits from every member,
and GitHub only attributes a commit to you if its email belongs to your account.

```bash
git config --global user.name  "Your Name"
git config --global user.email "the-email-of-your-github-account"
```

### Create your `.env`

Every member creates **their own** `.env` with **their own** random secrets.
These passwords are not shared accounts: they only let the containers on your machine talk to
each other. Compose reads `.env` and hands each value to the services that need it, so
Elasticsearch is created with the same password the backend then uses. Nobody needs anyone
else's values: **never share or commit them** (not on Discord, not on GitHub).

From the repository root:

```bash
# 1. Copy the template (never commit .env)
cp .env.example .env

# 2. Replace every placeholder secret with its own random value
for v in POSTGRES_PASSWORD JWT_SECRET ELASTIC_PASSWORD LOGSTASH_ES_PASSWORD BACKEND_ES_PASSWORD; do
  sed -i "s|^$v=.*|$v=$(openssl rand -hex 32)|" .env
done

# 3. Make the file readable only by you
chmod 600 .env

# 4. Check: it must print "compose OK" with no "variable is not set" warning
docker compose -f docker-compose.dev.yml config -q && echo "compose OK"
```

- You never need to see or remember these values: the containers use them.
- Secrets may only contain `A-Z a-z 0-9 _ -`: `openssl rand -hex 32` always does.
- `KIBANA_SYSTEM_PASSWORD` stays empty in development (there is no Kibana).
- The backend always runs inside Docker and never reads `.env` itself: compose passes the
  values and builds `DATABASE_URL` and `ELASTICSEARCH_*` from `POSTGRES_*` and
  `BACKEND_ES_*`. If your `.env` still has those four variables, delete them: nothing
  reads them.
- Never print the file (`cat .env`, `docker compose config` without `-q`) in a shared screen,
  a screenshot or an issue.

### Updating your `.env`

`.env` is not versioned, so it does not change when you pull. When a PR adds, renames or
removes a variable in `.env.example`, update your `.env` by hand.

1. See which variable names differ (only names are compared, values are never printed):

   ```bash
   diff <(grep -o '^[A-Z_]*=' .env.example | sort) <(grep -o '^[A-Z_]*=' .env | sort)
   ```

   Lines starting with `<` are missing in your `.env`: add them.
   Lines starting with `>` no longer exist: remove them.

2. Give every new secret its own value with `openssl rand -hex 32`. Never reuse one.
   To add a missing secret without typing it (example for `ELASTIC_PASSWORD`):

   ```bash
   grep -q '^ELASTIC_PASSWORD=' .env || echo "ELASTIC_PASSWORD=$(openssl rand -hex 32)" >> .env
   ```

3. If database or Elasticsearch credentials changed, the old volumes still hold the old ones.
   Recreate them (this **deletes local data**):

   ```bash
   docker compose -f docker-compose.dev.yml down -v
   docker compose -f docker-compose.dev.yml up --build
   ```

The PR that changes `.env.example` lists the changes in its description.

---

## 1. Languages

| What | Language |
|------|----------|
| Code, comments, commit messages, PR titles, files in the repository | **English** |
| Issues, PR descriptions, reviews and comments on GitHub | **Spanish** |

---

## 2. Commit convention

We use **Conventional Commits**:

```
<type>(<scope>): <short description>

feat(map): add real-time attack animation
fix(auth): reject expired refresh tokens
chore(docker): add healthcheck to elasticsearch
docs(readme): add database schema section
test(users): add unit tests for friends service
refactor(realtime): extract room logic into a service
```

### Types

| Type | When to use |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `chore` | Config, setup, dependencies, infrastructure, CI |
| `docs` | Documentation only |
| `test` | Adding or updating tests |
| `refactor` | Code change that neither adds a feature nor fixes a bug |
| `style` | Formatting only |

### Scopes

```
auth, users, friends, chat, notifications, alerts, attacks, api-keys,
realtime, websocket, elasticsearch, logstash, kibana, elk, map, dashboard, ui,
backend, config, types, docker, nginx, ci, simulator, cowrie,
docs, readme, contributing
```

### Rules

- Description in **English**, **imperative mood** ("add", not "added")
- First line ≤ **72 characters**, no capital letter at the start, no final period
- One logical change per commit

---

## 3. Branches

```
main      ← stable, receives merges from develop only (see Release)
develop   ← integration branch
feature/P{n}-{short-description}   e.g. feature/P2-nestjs-setup
fix/…  docs/…  chore/…
```

Always branch off `develop`:

```bash
git checkout develop
git pull origin develop
git checkout -b feature/P2-my-task
```

---

## 4. Pull requests

- Target `develop` (never `main`, except the release PR: see [Release](#10-release))
- Title in English following the commit convention; description in Spanish with `Closes #<issue>`
- **1 approval from another member** to merge into `develop`, 2 for `main`
- **Never approve or merge your own PR**
- The author resolves conflicts and review comments
- No PR stays more than 48 h without review — ping the team on Discord

### Template

```
## What does this PR do?

## Related issue
Closes #

## How to test it

## Checklist
- [ ] npm run lint passes with 0 errors and 0 warnings
- [ ] npm run test passes
- [ ] No console.log left (use the NestJS Logger in the backend)
- [ ] No secrets, tokens or real credentials in the diff
- [ ] If .env.example changed: the changes are listed for the team
- [ ] Feature is demonstrable
```

---

## 5. Code style

- **TypeScript** everywhere, `strict` mode
- **ESLint** and **Prettier** (`npm run format`) before pushing
- No commented-out code, no `console.log` in committed code
- Validate every input: DTOs with `class-validator` in the backend, zod schemas in the frontend
- Never use `dangerouslySetInnerHTML`: honeypot data is hostile input

---

## 6. Security rules

- Secrets only in `.env`. `.env.example` contains names and placeholder values only
- Never commit certificates or keys (`*.pem`, `*.key`, `*.crt`)
- Never publish a port in Compose other than Nginx (80/443) and the honeypot ports
- Never mount `/var/run/docker.sock` into a container
- Services connect to Elasticsearch with their own least-privilege user, never as `elastic`
- If a secret is ever pushed, tell the team and **rotate it** — deleting the commit is not enough

---

## 7. Before pushing

```bash
# Backend
cd backend && npx eslint "{src,test}/**/*.ts" --max-warnings 0 && npm test
# every backend test, unit and e2e (needs Docker)
cd backend && make all-test
# or, the whole CI Backend job including the e2e tests (needs Docker)
cd backend && make ci

# Frontend
cd frontend && npx eslint . --max-warnings 0 && npm test
```

The full list of checks is in [Continuous Integration](#8-continuous-integration).

---

## 8. Continuous Integration

Every pull request to `develop` or `main` runs two workflows in GitHub Actions.
A PR cannot be merged until the required checks are green.

### What is checked

| Job | Runs when the PR changes | What it does |
|-----|--------------------------|--------------|
| **Backend** | `backend/**` | `npm ci`, `npm audit` of production dependencies (fails on high or critical), type check, ESLint (0 warnings), unit tests, e2e tests, build |
| **Frontend** | `frontend/**` | `npm ci`, ESLint (0 warnings), build |
| **Docker** | `docker-compose*.yml`, `**/Dockerfile*`, `nginx/**`, `.env.example` | `docker compose config -q`, fails if a service publishes a host port other than 80, 443, 2222 or 2323 or mounts `docker.sock`, and hadolint on every Dockerfile |
| **Simulator** | `simulator/**` | Unit tests of the attack simulator with Python 3.12 (`python -m unittest -v`). The tests import `simulate_attacks.py`, so a syntax error in the script also fails |
| **Secret scan** | always | gitleaks on every commit of the PR |
| **CI result** | always | Fails if any job above failed. A job skipped because its folder did not change counts as passed |
| **CodeQL** | always | Static security analysis of JavaScript/TypeScript and Python, one check per language |

Required checks in branch protection: **CI result**, **Analyze (javascript-typescript)** and **Analyze (python)**.

### Reproduce it locally

```bash
# Backend
cd backend
npm ci
npm audit --omit=dev --audit-level=high
npx tsc --noEmit -p tsconfig.json
npx eslint "{src,test}/**/*.ts" --max-warnings 0   # not `npm run lint`: it uses --fix
npm test
npm run test:e2e   # needs a PostgreSQL on localhost:5432: `make test-e2e` starts one
npm run build
# Every backend step after `npm ci`, in this order: `make ci`
# (targets in backend/README.md, "Running the tests with make")

# Frontend
cd frontend
npm ci
npx eslint . --max-warnings 0
npm run build

# Simulator (Python 3.12, standard library only: nothing to install)
cd simulator
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v

# Docker (from the repository root)
docker compose -f docker-compose.dev.yml --env-file .env.example config -q
docker run --rm -i hadolint/hadolint:v2.15.1 hadolint --failure-threshold warning - < nginx/Dockerfile

# Secrets: commits of your branch that are not in develop yet
gitleaks git --redact --log-opts="origin/develop..HEAD"
```

If `npm audit` fails, run `npm audit fix` (never `--force`: it can jump to a new
major version) and then `npm ci`, so `node_modules` matches the updated lockfile.
A new advisory can turn a PR red even if it does not touch dependencies.

If gitleaks reports a real secret, removing it in a new commit is not enough:
it is still in the history. Rotate the secret and ask for help to rewrite the branch.

### Dependabot

CI only runs on pull requests, so a new advisory about a version we already
use would go unnoticed until someone opens a PR. Dependabot covers that gap,
and only with alerts: it never opens PRs.

- **Alerts are enabled** (Settings → Code security): GitHub checks our
  lockfiles against its advisory database and lists every match in
  **Security → Dependabot**. It reads the default branch (`main`), so a package
  that is only in `develop` is not covered until the next release. The DevOps
  owner (P2) reviews them.
- **Version updates are disabled**: there is no `.github/dependabot.yml` on
  purpose. Every commit in this repository is made by a team member.
- **Security updates are disabled**: GitHub always opens them against `main`,
  which breaks our branch flow.

If a Dependabot PR ever appears, close it without merging and move anything
useful to an issue.

### Updating dependencies

Versions are updated by hand: open an issue, then a PR from a team member with
the usual CI and approval. Use `chore(deps): ...` as the commit message.

- **Vulnerable version**: run `npm audit fix` in its folder, never `--force`.
- **Minor and patch updates**: group them in a single PR. `npm outdated` lists
  the npm ones.
- **Major updates of the agreed stack** (NestJS, React, TypeScript, Tailwind,
  Node): each one gets its own issue. Read its changelog and move all the
  related packages together, such as every `@nestjs/*`, or React, React DOM and
  their types. Node must have the same major in CI, in both Dockerfiles and in
  `@types/node`.
- **GitHub Actions**: they are pinned by SHA, and GitHub sends no alerts for
  actions pinned that way. Check their releases by hand, and change the SHA and
  the `# vX.Y.Z` comment together.
- **Docker images**: do not rely on alerts for them either; check their tags by
  hand. Nginx stays on the stable branch (even minor numbers).

---

## 9. Issue workflow

1. Pick an issue from **To Do** and assign it to yourself
2. Move it to **In Progress** and create your branch
3. Commit following the convention
4. Open a PR → move the issue to **In Review**
5. Another member approves → merge → the issue moves to **Done**

---

## 10. Release

`main` only receives code through a **release**: a pull request from `develop` to `main`
at the end of every sprint (milestone). A release is a snapshot of `develop` on that day:
everything merged into `develop` goes in, even work from later sprints. Unfinished work
stays in its branch and goes into the next release.

Each sprint has its own issue, "Release SN", assigned to the person who does the release
(by default the Project Manager). Follow these steps in order.

### 1. Before opening the PR

- Every issue of the milestone is closed, or moved to the next milestone with a comment
  explaining why. `Closes #N` only closes issues when merging into the default branch
  (`main`), so issues merged into `develop` are closed by hand.
- CI is green on the last commit of `develop`.
- Tell the team that `develop` is frozen until the release is merged. Any new commit on
  `develop` goes into the open release PR and dismisses its approvals.

### 2. Release PR: `develop` → `main`

- Base `main`, compare `develop`.
- Title: `chore(release): merge sprint SN into main` (for example `S2`).
- Description (in Spanish): `Refs #<release issue>` and the list of PRs included
  since the previous release. Use `Refs`, not `Closes`: this PR targets the default
  branch, so `Closes` would close the release issue before steps 4–6 are done.
- It needs **2 approvals** from members other than the author, and the required checks.

### 3. Merge with "Create a merge commit"

Never use squash or rebase (they are disabled in the repository settings, so only
merge commits are allowed). Both rewrite the commits with new SHAs: `main` and `develop`
would stop sharing history and the next release PR would show false conflicts.

### 4. Tag the release

One annotated tag per sprint on the merge commit of `main`: `v0.N.0` for sprint N
(`v0.2.0` for S2 … `v0.11.0` for S11) and `v1.0.0` for the final delivery.

```bash
git fetch origin                                  # get the merge commit created by GitHub
git log origin/main -1 --oneline                  # must be "Merge pull request #N from .../develop"
git tag -a v0.2.0 origin/main -m "Release S2: Fundaciones"
git show v0.2.0 --stat                            # check the commit before pushing
git push origin v0.2.0
```

- Tag `origin/main`, never your local `main`: GitHub made the merge and your local
  `main` may be out of date.
- `-a` creates an annotated tag (author, date and message). Versions always use annotated tags.
- `git push` does not push tags. Push each one by name; never `git push --tags`,
  which would also push any test tag you have locally.
- A pushed tag is never moved. If it is wrong and nobody has used it yet, delete it
  (`git push origin :refs/tags/v0.2.0` and `git tag -d v0.2.0`) and create it again.
  If someone already used it, release `v0.2.1` instead.

### 5. Back-merge PR: `main` → `develop`

The merge commit of the release only exists in `main`. The `main` ruleset requires the
branch to be up to date before merging, so without this PR the next release PR would
start out of date.

- Base `develop`, compare `main`. Title: `chore(release): merge main back into develop after SN`.
- It contains only the release merge commit (0 files changed). 1 approval, as any PR to `develop`.
- Merge it with "Create a merge commit" too. Then `develop` is open again.

### 6. Check

```bash
git fetch origin
git diff origin/main origin/develop                   # prints nothing
git rev-list --count origin/develop..origin/main      # prints 0
git show v0.2.0 --stat                                # the release merge commit
```

Finally, close the release issue and send the team the list of what went into `main`.
