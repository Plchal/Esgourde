# =============================================================================
# Makefile — Esgourde.
#
# `make` starts the whole stack from a fresh clone: it creates .env, builds the
# images and waits until every service is healthy. Run `make help` for the
# list of commands.
#
# Docker is the only requirement for `make`. The development commands (lint,
# tests…) also need Node.js: `nix develop .#dev` provides it with the other
# tools.
# =============================================================================

SHELL		:= /bin/sh
.DEFAULT_GOAL	:= all

COMPOSE		:= docker compose
# Each Node project gets the same commands. mobile/ joins in once it exists.
PROJECTS	:= $(wildcard backend mobile)

GITLEAKS_IMAGE	:= ghcr.io/gitleaks/gitleaks:v8.30.1
K6_IMAGE	:= grafana/k6:2.4.0
# The e2e tests run on their own database, never on the development one.
TEST_DB		:= esgourde_test

GREEN		:= \033[0;32m
YELLOW		:= \033[0;33m
RESET		:= \033[0m

# Runs an npm script in every project that defines it.
define npm_each
	@for p in $(PROJECTS); do \
		printf "$(YELLOW)› %s: npm run %s$(RESET)\n" "$$p" "$(1)"; \
		npm --prefix $$p run $(1) --if-present || exit 1; \
	done
endef

# --- Stack --- #

.PHONY: all
all: env up ## Creates .env and starts the whole stack (default)

.PHONY: env
env: ## Creates .env from .env.example with random secrets
	@./scripts/gen-env.sh

.PHONY: up
up: env ## Builds the images and starts every service
	$(COMPOSE) up --build --detach --wait
	@$(MAKE) --no-print-directory urls

.PHONY: down
down: ## Stops the stack, keeps the data
	$(COMPOSE) down

.PHONY: restart
restart: down up ## Restarts the stack

.PHONY: build
build: env ## Builds the images
	$(COMPOSE) build

.PHONY: ps
ps: ## Lists the services and their state
	$(COMPOSE) ps

.PHONY: logs
logs: ## Follows the logs (one service: make logs s=backend)
	$(COMPOSE) logs --follow $(s)

.PHONY: urls
urls: ## Prints the address of each service
	@. ./.env; \
	printf "$(GREEN)Stack ready.$(RESET)\n"; \
	printf "  API      http://localhost:%s\n" "$$BACKEND_PORT"; \
	printf "  Swagger  http://localhost:%s/docs\n" "$$BACKEND_PORT"; \
	printf "  RustFS   http://localhost:%s\n" "$$STORAGE_CONSOLE_PORT"; \
	printf "  Mailpit  http://localhost:%s\n" "$$MAILPIT_UI_PORT"

# --- Development --- #

.PHONY: install
install: ## Installs the dependencies and the git hooks
	npm ci
	@for p in $(PROJECTS); do npm --prefix $$p ci || exit 1; done

.PHONY: dev
dev: env ## Starts the services in Docker and the backend on the host, in watch mode
	@# The backend container would hold the port the host backend needs.
	$(COMPOSE) stop backend
	$(COMPOSE) up --detach --wait postgres redis rustfs mailpit
	$(COMPOSE) run --rm rustfs-init
	$(COMPOSE) run --rm --build migrate
	@set -a; . ./.env; set +a; \
	STORAGE_ENDPOINT=http://localhost:$$STORAGE_PORT SMTP_HOST=localhost \
	REDIS_URL=redis://:$$REDIS_PASSWORD@localhost:$$REDIS_PORT \
	npm --prefix backend run start:dev

# --- Database --- #

.PHONY: migration
migration: ## Creates and applies a migration from the schema (make migration n=add_x)
	@test -n "$(n)" || { echo "Name the migration: make migration n=<name>"; exit 1; }
	npm --prefix backend run db:migrate -- --name $(n)

.PHONY: migrate
migrate: ## Applies the pending migrations to the local database
	npm --prefix backend run db:deploy

.PHONY: studio
studio: ## Opens Prisma Studio, to browse the database
	npm --prefix backend run db:studio

# --- Quality --- #

.PHONY: lint
lint: ## Lints the code
	$(call npm_each,lint)

.PHONY: format
format: ## Formats the code
	$(call npm_each,format)

.PHONY: format-check
format-check: ## Fails if a file is not formatted
	$(call npm_each,format:check)

.PHONY: typecheck
typecheck: ## Type checks the code
	$(call npm_each,typecheck)

.PHONY: test
test: ## Runs the unit tests
	$(call npm_each,test)

.PHONY: cov
cov: ## Runs the unit tests with coverage
	$(call npm_each,test:cov)

.PHONY: test-db
test-db: env ## Creates the test database if needed and applies the migrations to it
	$(COMPOSE) up --detach --wait postgres
	@# The quoted part runs inside the container, with its own POSTGRES_USER.
	$(COMPOSE) exec -T postgres sh -c 'psql -U "$$POSTGRES_USER" -d postgres -tAc \
		"SELECT 1 FROM pg_database WHERE datname = '\''$(TEST_DB)'\''" | grep -q 1 \
		|| createdb -U "$$POSTGRES_USER" $(TEST_DB)'
	@. ./.env; \
	DATABASE_URL=postgresql://$$POSTGRES_USER:$$POSTGRES_PASSWORD@localhost:$$POSTGRES_PORT/$(TEST_DB) \
	npm --prefix backend run --silent db:deploy

.PHONY: e2e
e2e: test-db ## Runs the end-to-end tests, on the test database
	@. ./.env; \
	export TEST_DATABASE_URL=postgresql://$$POSTGRES_USER:$$POSTGRES_PASSWORD@localhost:$$POSTGRES_PORT/$(TEST_DB); \
	for p in $(PROJECTS); do \
		printf "$(YELLOW)› %s: npm run test:e2e$(RESET)\n" "$$p"; \
		npm --prefix $$p run test:e2e --if-present || exit 1; \
	done

.PHONY: check
check: format-check lint typecheck cov e2e secrets ## Everything the CI runs, before a push

# --- Security and load --- #

.PHONY: secrets
secrets: ## Looks for secrets in the files and the git history (gitleaks)
	@if command -v gitleaks > /dev/null 2>&1; then \
		gitleaks git --redact --verbose .; \
	else \
		docker run --rm -v "$(CURDIR)":/repo -w /repo $(GITLEAKS_IMAGE) git --redact --verbose /repo; \
	fi

.PHONY: load
load: ## Runs the load test against the running stack (script: make load t=smoke)
	@. ./.env; \
	if command -v k6 > /dev/null 2>&1; then \
		BASE_URL=http://localhost:$$BACKEND_PORT k6 run tests/load/$(or $(t),smoke).js; \
	else \
		docker run --rm --network host -e BASE_URL=http://localhost:$$BACKEND_PORT \
			-v "$(CURDIR)/tests/load":/scripts $(K6_IMAGE) run /scripts/$(or $(t),smoke).js; \
	fi

# --- Cleaning --- #

.PHONY: clean
clean: ## Stops the stack and removes the build outputs
	$(COMPOSE) down --remove-orphans
	@for p in $(PROJECTS); do rm -rf $$p/dist $$p/coverage; done

.PHONY: fclean
fclean: clean ## Also removes the data volumes, the images and node_modules
	$(COMPOSE) down --volumes --rmi local
	rm -rf node_modules
	@for p in $(PROJECTS); do rm -rf $$p/node_modules; done

.PHONY: re
re: fclean all ## Starts again from scratch (deletes the data)

.PHONY: help
help: ## Lists the commands
	@grep -hE '^[a-z0-9-]+:.*## ' $(MAKEFILE_LIST) \
		| awk 'BEGIN { FS = ":.*## " } { printf "  $(YELLOW)%-14s$(RESET) %s\n", $$1, $$2 }'
