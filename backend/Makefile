# Backend checks, the same ones the CI Backend job runs (.github/workflows/ci.yml).
# Run from backend/, after `npm ci`. Needs Docker for the e2e tests.
#   make help      list the targets
#   make all-test  every backend test: unit + e2e
#   make ci        every step of the CI Backend job, in the same order
#   make clean     remove what the tests leave behind
# Details: backend/README.md, "Running the tests with make".
#
# The e2e database has no password (trust) and only listens on 127.0.0.1:
# never publish it on every interface. Its data lives in memory (tmpfs) and
# its container is removed at the end, also when a test fails or the run is
# interrupted, so nothing is left on disk. Its setup only shows a progress
# line; the full output appears if a step fails.

# ">" instead of a tab as the recipe prefix: tabs get lost when pasting
.RECIPEPREFIX := >
# Each recipe runs in one shell, so the trap in test-e2e covers every step
.ONESHELL:
SHELL := /bin/bash
.SHELLFLAGS := -eu -o pipefail -c
# Prerequisites run in the order written, even with -j
.NOTPARALLEL:
.DEFAULT_GOAL := help

# Same image as the postgres service in .github/workflows/ci.yml. Keep both
# digests in sync by hand: Dependabot updates neither of them.
PG_IMAGE := postgres@sha256:f2f98726820d0342055351c6e9d36e705f5bfffb3dd53ff556325114b08afb6d
PG_CONTAINER := sentinel-pg-e2e
# test/setup-env.ts always connects to localhost:5432
PG_PORT := 5432
PG_USER := sentinel_test
PG_DB := sentinel_test
PG_WAIT_SECONDS := 30
# RAM cap for the e2e data (tmpfs): the test database needs a few MB
PG_TMPFS_SIZE := 256m
E2E_DATABASE_URL := postgresql://$(PG_USER)@localhost:$(PG_PORT)/$(PG_DB)
# -v: also removes the anonymous volumes of the container, if it has any
PG_DOWN := docker rm -f -v $(PG_CONTAINER) >/dev/null 2>&1 || true

.PHONY: help ci all-test test audit typecheck lint test-unit test-e2e build clean

help: ## List the targets
> @grep -E '^[a-z0-9-]+:.*## ' $(firstword $(MAKEFILE_LIST)) \
>   | awk -F ':.*## ' '{ printf "  %-12s %s\n", $$1, $$2 }'

ci: audit typecheck lint test-unit test-e2e build ## Every step of the CI Backend job, in the same order

all-test: test-unit test-e2e ## Every backend test: unit, then e2e

test: all-test ## Same as all-test

audit: ## npm audit of production dependencies (fails on high or critical)
> npm audit --omit=dev --audit-level=high

typecheck: ## TypeScript type check
> npx tsc --noEmit -p tsconfig.json

# Never `npm run lint`: it runs with --fix and would hide the errors
lint: ## ESLint with 0 warnings, without fixing files
> npx eslint "{src,test}/**/*.ts" --max-warnings 0

test-unit: ## Jest unit tests (src/**/*.spec.ts)
> npm test -- --ci

# No $(MAKE) in this recipe: with .ONESHELL, `make -n` would run all of it.
# The "@" of the first line hides the whole recipe: only the progress line
# and the tests are shown. The database steps write to a private temporary
# file (mktemp: unique name, readable only by you), shown only if one fails.
test-e2e: ## e2e tests against a temporary PostgreSQL
> @log=$$(mktemp)
> # Removed on exit, whether the tests pass, fail or are interrupted
> trap 'rm -f "$$log"; $(PG_DOWN)' EXIT
> # "[ 60%] message". On a terminal it rewrites the same line
> progress() {
>   if [ -t 1 ]; then
>     printf '\r\033[K[%3d%%] %s' "$$1" "$$2"
>   else
>     printf '[%3d%%] %s\n' "$$1" "$$2"
>   fi
> }
> # Runs a step without output; if it fails, prints that output and stops
> quiet() {
>   if ! "$$@" >>"$$log" 2>&1; then
>     if [ -t 1 ]; then printf '\n'; fi
>     cat "$$log" >&2
>     exit 1
>   fi
> }
> progress 0 'Starting PostgreSQL'
> # A leftover container from an interrupted run is removed first
> $(PG_DOWN)
> # --tmpfs: the data goes to memory, not to an anonymous volume on disk
> quiet docker run -d --rm --name $(PG_CONTAINER) \
>   -p 127.0.0.1:$(PG_PORT):5432 \
>   -e POSTGRES_USER=$(PG_USER) -e POSTGRES_DB=$(PG_DB) \
>   -e POSTGRES_HOST_AUTH_METHOD=trust \
>   --tmpfs /var/lib/postgresql/data:rw,size=$(PG_TMPFS_SIZE) \
>   $(PG_IMAGE)
> # Over TCP (-h 127.0.0.1): on its first start the image runs a temporary
> # server on the Unix socket only, then restarts it
> ready=0
> for i in $$(seq $(PG_WAIT_SECONDS)); do
>   if docker exec $(PG_CONTAINER) pg_isready -q -h 127.0.0.1 -U $(PG_USER) >>"$$log" 2>&1; then
>     ready=1
>     break
>   fi
>   progress $$((10 + 40 * i / $(PG_WAIT_SECONDS))) 'Waiting for PostgreSQL'
>   sleep 1
> done
> if [ "$$ready" -ne 1 ]; then
>   if [ -t 1 ]; then printf '\n'; fi
>   echo "PostgreSQL not ready after $(PG_WAIT_SECONDS) s" >&2
>   exit 1
> fi
> # Like CI: every migration, then the latest one reverted and applied again
> # to prove its down() leaves room for up()
> progress 60 'Running the migrations'
> quiet env DATABASE_URL='$(E2E_DATABASE_URL)' npm run migration:run
> progress 75 'Reverting the latest migration'
> quiet env DATABASE_URL='$(E2E_DATABASE_URL)' npm run migration:revert
> progress 90 'Running it again'
> quiet env DATABASE_URL='$(E2E_DATABASE_URL)' npm run migration:run
> progress 100 'Database ready'
> printf '\n\n'
> # test/setup-env.ts sets its own DATABASE_URL for the tests. --verbose
> # lists every test, -s hides the npm header
> npm run -s test:e2e -- --ci --verbose

build: ## Compile to dist/
> npm run build

clean: ## Remove the e2e database container and the coverage report
> $(PG_DOWN)
> rm -rf coverage