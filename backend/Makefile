# Backend checks, the same ones the CI Backend job runs (.github/workflows/ci.yml).
# Run from backend/, after `npm ci`. Needs Docker for the e2e tests.
#   make help    list the targets
#   make test    unit + e2e tests
#   make ci      every step of the CI Backend job, in the same order
# Details: backend/README.md, "Running the tests with make".
#
# The e2e database has no password (trust) and only listens on 127.0.0.1:
# never publish it on every interface. Its container is removed at the end,
# also when a test fails or the run is interrupted.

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
E2E_DATABASE_URL := postgresql://$(PG_USER)@localhost:$(PG_PORT)/$(PG_DB)
PG_DOWN := docker rm -f $(PG_CONTAINER) >/dev/null 2>&1 || true

.PHONY: help ci test audit typecheck lint test-unit test-e2e build e2e-db-down

help: ## List the targets
> @grep -E '^[a-z0-9-]+:.*## ' $(firstword $(MAKEFILE_LIST)) \
>   | awk -F ':.*## ' '{ printf "  %-12s %s\n", $$1, $$2 }'

ci: audit typecheck lint test-unit test-e2e build ## Every step of the CI Backend job, in the same order

test: test-unit test-e2e ## Unit tests, then e2e tests

audit: ## npm audit of production dependencies (fails on high or critical)
> npm audit --omit=dev --audit-level=high

typecheck: ## TypeScript type check
> npx tsc --noEmit -p tsconfig.json

# Never `npm run lint`: it runs with --fix and would hide the errors
lint: ## ESLint with 0 warnings, without fixing files
> npx eslint "{src,test}/**/*.ts" --max-warnings 0

test-unit: ## Jest unit tests (src/**/*.spec.ts)
> npm test -- --ci

# No $(MAKE) in this recipe: with .ONESHELL, `make -n` would run all of it
test-e2e: ## e2e tests against a temporary PostgreSQL
> # Removed on exit, whether the tests pass, fail or are interrupted
> trap '$(PG_DOWN)' EXIT
> # A leftover container from an interrupted run is removed first
> $(PG_DOWN)
> docker run -d --rm --name $(PG_CONTAINER) \
>   -p 127.0.0.1:$(PG_PORT):5432 \
>   -e POSTGRES_USER=$(PG_USER) -e POSTGRES_DB=$(PG_DB) \
>   -e POSTGRES_HOST_AUTH_METHOD=trust \
>   $(PG_IMAGE) >/dev/null
> # Over TCP (-h 127.0.0.1): on its first start the image runs a temporary
> # server on the Unix socket only, then restarts it
> ready=0
> for _ in $$(seq $(PG_WAIT_SECONDS)); do
>   if docker exec $(PG_CONTAINER) pg_isready -q -h 127.0.0.1 -U $(PG_USER); then
>     ready=1
>     break
>   fi
>   sleep 1
> done
> if [ "$$ready" -ne 1 ]; then
>   echo "PostgreSQL not ready after $(PG_WAIT_SECONDS) s" >&2
>   exit 1
> fi
> # Like CI: every migration, then the latest one reverted and applied again
> # to prove its down() leaves room for up()
> DATABASE_URL='$(E2E_DATABASE_URL)' npm run migration:run
> DATABASE_URL='$(E2E_DATABASE_URL)' npm run migration:revert
> DATABASE_URL='$(E2E_DATABASE_URL)' npm run migration:run
> # test/setup-env.ts sets its own DATABASE_URL for the tests
> npm run test:e2e -- --ci

build: ## Compile to dist/
> npm run build

e2e-db-down: ## Remove the temporary e2e database (normally automatic)
> $(PG_DOWN)
