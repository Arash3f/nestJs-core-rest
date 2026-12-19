# NestJS Core REST

A production-oriented REST API starter built with NestJS, Prisma, PostgreSQL, and TypeScript.
It provides JWT authentication, refresh-token rotation, role-based access control,
centralized error responses, validated configuration, OpenAPI documentation, Docker development,
and unit/end-to-end tests.

[![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Highlights

- Signed access and refresh JWTs with independently configured expiration times and a `type`
  claim, so a refresh token can never authenticate a request and an access token can never be refreshed.
- Refresh-token rotation with only the Argon2id hash stored in PostgreSQL.
- Self-service password change for logged-in users (`changeMyPassword`) plus admin password reset.
- Public member registration plus admin/member authorization guards.
- Immediate authorization checks against the current database role and active state.
- A single application error format with stable module-local codes and English/Persian messages.
- Strict DTO validation with transformation, allow-listing, rejection of unknown properties, and bounded password length (8–128).
- Prisma helpers for bounded pagination (with an `all` escape hatch), schema-validated sorting and a
  stable default order (creation column, then `id`), plus a constraint-aware Prisma error mapper.
- Response serialization: a route only emits the fields its Zod response schema documents.
- `helmet` security headers, a global NUL-character guard, and a 10 MB request body limit.
- Daily log files with a separate `unnatural-errors` file, redacted request logging, and an
  event-loop watchdog that names the requests running when the loop stalled.
- Runtime validation of all required environment variables.
- Swagger UI, raw OpenAPI JSON, and generated Axios/TypeScript client support.
- A committed generated API client, ready for tests and frontend consumption after cloning.
- Auth endpoint throttling, database-backed health checks, boot-time development seeding, Docker
  Compose for development, and a multi-stage, non-root production image.
- Vitest unit and HTTP end-to-end coverage.

## Technology

| Area | Choice |
| --- | --- |
| Runtime | Node.js 22 |
| Framework | NestJS 12 / Express |
| Language | TypeScript 6, strict mode, native ESM |
| Database | PostgreSQL 15+ |
| Data access | Prisma 7 with the PostgreSQL driver adapter |
| Authentication | NestJS JWT and Argon2id |
| Validation | Zod 4 via Nest `StandardSchemaValidationPipe` |
| API documentation | NestJS Swagger / OpenAPI |
| Testing | Vitest, SWC, Axios |
| Tooling | pnpm, oxlint, Prettier, Husky, lint-staged |

## Architecture

```text
HTTP request
  -> helmet headers, body parsers (10 MB)
  -> global TokenGuard (optional JWT authentication, access tokens only)
  -> route guard (logged-in or admin authorization)
  -> global NulCharacterPipe, then StandardSchemaValidationPipe (Zod)
  -> controller
  -> service
  -> PrismaService
  -> PostgreSQL
  <- StandardSchemaSerializerInterceptor (keeps only fields the response schema declares)

Any exception
  -> CoreExceptionFilter (logs it with the redacted request)
  -> normalized JSON error response
```

```text
src/
|-- common/                 Shared guards, decorators, DTOs, pipes, filters, interceptors,
|                           logger, and utilities
|-- modules/
|   |-- auth/               Login, registration, logout, rotation, password changes
|   |-- config/             Typed and validated environment configuration
|   |-- event-loop-monitor/ Watchdog that logs a blocked event loop with the running requests
|   |-- health/             Readiness and process liveness endpoints
|   |-- init/               Optional boot-time development seed
|   |-- prisma/             Database client and reusable query/error helpers
|   `-- user/               Profile and admin user management
|-- app.exception.ts        Domain exception type
|-- app.module.ts           Root dependency graph
|-- app.setup.ts            Global pipes/filters/guards/interceptors, shared by main.ts and e2e
`-- main.ts                 Application bootstrap (logger, Swagger, listen)

tests/
|-- unit/                   Isolated services, guards, pipes, filters, and utilities
`-- e2e/
    |-- helpers/            Shared app bootstrap and API-client helpers
    `-- *.e2e.spec.ts       Auth, user, validation, and health HTTP scenarios
```

## API

Swagger is available outside production at `/api_docs` by default. The raw OpenAPI document is
served at `/docs` by default. Both paths are configurable.

| Method | Path | Access | Success | Purpose |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | Public | 200 | Process and database readiness |
| `GET` | `/health/live` | Public | 200 | Process liveness after startup |
| `POST` | `/auth/logIn` | Public, throttled | 201 | Create an access/refresh token pair |
| `POST` | `/auth/register` | Public, throttled | 201 | Register a member and sign in |
| `POST` | `/auth/refreshToken` | Public, throttled | 201 | Rotate a valid refresh token |
| `POST` | `/auth/logout` | Logged in | 201 | Revoke the stored refresh token |
| `PATCH` | `/auth/changePassword` | Admin | 200 | Replace a user's password and revoke refresh access |
| `PATCH` | `/auth/changeMyPassword` | Logged in | 200 | Replace the caller's password after verifying the current one |
| `GET` | `/user/me` | Logged in | 200 | Read the current profile |
| `POST` | `/user/updateMe` | Logged in | 201 | Change the current user's name or username |
| `GET` | `/user` | Admin | 200 | Filter, sort, and paginate users |
| `POST` | `/user/createUser` | Admin | 201 | Create a member or admin |
| `POST` | `/user/updateUser` | Admin | 201 | Change profile, role, or active state |
| `DELETE` | `/user/:id` | Admin | 200 | Soft-delete a user and revoke refresh access |

`GET /user` supports these query parameters:

| Parameter | Type | Behavior |
| --- | --- | --- |
| `id` | UUID | Exact ID |
| `username` | string | Case-insensitive contains |
| `name` | string | Case-insensitive contains |
| `role` | `Admin` or `Member` | Exact role |
| `active` | boolean | Exact active state |
| `take` | integer | Page size from 0 through 200, default 10 |
| `skip` | integer | Offset from 0, default 0 |
| `sortField` | string | A real scalar field from the Prisma user model |
| `sortDescending` | boolean | Descending by default |

Example:

```http
GET /user?role=Member&active=true&take=20&skip=0&sortField=username&sortDescending=false
Authorization: Bearer <access-token>
```

The list sorts ties by user ID and reads the count and page from the same database snapshot.
Changes between page requests can still shift offset-based pages.

The health response includes database readiness:

```json
{
  "status": "ok",
  "database": "ok",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Domain and framework errors share one JSON shape. Match domain errors by `errorCode` or the stable
`(module, code)` pair. Messages are intended for display.

```json
{
  "path": "/auth/logIn",
  "statusCode": 400,
  "module": "AuthModule",
  "code": 4,
  "errorCode": "AuthModule.4",
  "message": "The username or password is incorrect",
  "persianTranslation": "...",
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Common failure responses include HTTP 400 for invalid input or credentials, HTTP 401 for a missing
or invalid session, and HTTP 403 for denied admin access. Throttled auth routes return HTTP 429
with `Retry-After` in seconds. Readiness returns HTTP 503 when PostgreSQL is unavailable.

Debug and developer fields are removed in production. Unexpected internal errors also receive a
generic production message. Every error is still logged in full (with the request method, user and a
redacted body) to `logs/app-YYYY-MM-DD.log`; errors that are not routine noise (401s from the auth
module, root and Swagger-scanner 404s) are also copied to `logs/app-YYYY-MM-DD.unnatural-errors.log`.

A route only returns the fields its Zod response schema declares via `@SerializeOptions({ schema })`
(and documents with `@ApiResponse({ standardSchema })`); anything else a service selects is dropped.
Omit `@SerializeOptions` (or mark `@RawResponse()`) only when the body cannot be described by a schema.

## Authentication model

1. Login or registration issues an access token and a longer-lived refresh token.
2. Both tokens contain the user ID, username and a `type` claim (`access` / `refresh`) and are
   verified with the configured JWT secret, which must be at least 16 characters.
3. The global token guard verifies a bearer **access** token and attaches the authenticated user to the
   request; a refresh token, or a token without the claim, is ignored.
4. Route guards query the database to enforce the user's current active state and role.
5. Refresh validates the JWT and its `refresh` type, current user state, and stored Argon2id hash
   before rotating the pair. Every newly issued refresh JWT has a unique ID, including tokens
   issued in the same second. The database replaces only the hash that was verified, so one
   concurrent request can consume a refresh token.
6. Logout, password replacement (admin or self-service), and soft deletion clear the stored refresh-token hash.
   Any in-flight rotation that has yet to replace that hash fails with HTTP 401.

The current schema stores one refresh-token hash per user, so a later login replaces the previous
refresh session. Access tokens are stateless and remain valid until expiry unless the user is
deactivated. Use TLS everywhere and keep access-token lifetimes short.

For protected routes, send the access token as `Authorization: Bearer <access-token>` or enter it
through **Authorize** in Swagger UI. Submit the refresh token in the JSON body of
`POST /auth/refreshToken`. Clients that share one session should coordinate a single in-flight
refresh and save both returned tokens together. A 401 on refresh indicates that the supplied
session can no longer be exchanged.

## Getting started

### Prerequisites

- Node.js 22
- pnpm 10.33.0, pinned in `package.json`
- PostgreSQL 15 or newer, unless using Docker
- Docker Engine with Compose, for the container workflow

### Local development

```bash
git clone https://github.com/Arash3f/nestJs-core-rest.git
cd nestJs-core-rest
pnpm install --frozen-lockfile
cp .env.sample .env.dev
```

Set `NODE_ENV=development`, replace `JWT_SECRET`, configure the database values, and review all seed
credentials in `.env.dev`. Never deploy the sample admin/member passwords.

```bash
pnpm run prisma:generate:dev
pnpm run prisma:migrate:dev
pnpm run start:dev
```

Default local URLs:

- API: `http://localhost:3000`
- Swagger UI: `http://localhost:3000/api_docs`
- OpenAPI JSON: `http://localhost:3000/docs`
- Health: `http://localhost:3000/health`

### Docker development

```bash
cp docker/develop/.env.docker.dev.sample docker/develop/.env.docker.dev
cp docker/develop/.docker.dev.sample.env docker/develop/.docker.dev.env
```

Fill both files, ensuring the PostgreSQL credentials and database name match. In the application URL,
the database host must remain `postgres`, the Compose service name.

```bash
docker compose -f docker/develop/docker-compose-develop.yml up -d --build
```

The API is exposed at `http://localhost:3005`, PostgreSQL at host port `5435`, Swagger at
`http://localhost:3005/api_docs`, and health at `http://localhost:3005/health`.

```bash
docker compose -f docker/develop/docker-compose-develop.yml logs -f
docker compose -f docker/develop/docker-compose-develop.yml down
```

To intentionally remove the development database volume as well:

```bash
docker compose -f docker/develop/docker-compose-develop.yml down -v
```

### Production image

`docker/production/Dockerfile` is a multi-stage build: it installs with a cached pnpm store,
generates the Prisma client, compiles with `nest build`, prunes dev dependencies, and runs as an
unprivileged `nestjs` user. Its entrypoint waits for PostgreSQL, runs `prisma migrate deploy`, then
`exec`s the API.

```bash
cp docker/production/.env.docker.prod.sample docker/production/.env.docker.prod
cp docker/production/.docker.prod.sample.env docker/production/.docker.prod.env
```

Set the database credentials in both files and put the matching connection string and generated
JWT secret in `.env.docker.prod`. Keep the hostname in the database URL consistent with the
PostgreSQL service or external database, then start the stack.

```bash
docker compose -f docker/production/docker-compose-production.yml up -d --build
```

The API is exposed at `http://localhost:3006` (Swagger is not served in production). Logs are kept in
the `app_logs` volume. To build only the image:

```bash
docker build -f docker/production/Dockerfile -t nest-core-rest .
```

#### Deployment runbook

1. Provision PostgreSQL and supply deployment secrets through your secret store. Keep `SEED_ON_BOOT=false`
   for routine starts, set `CORS_ORIGINS` to the frontend origins, and choose a connection pool size that
   fits PostgreSQL's connection budget across replicas.
2. Leave `TRUST_PROXY` empty for direct access. Behind a reverse proxy, set it to the IP addresses or CIDR
   ranges of the proxy hops you control. Configure the edge proxy to overwrite forwarding headers and
   limit direct access to the application port. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/)
3. Use `GET /health` as the readiness probe and `GET /health/live` as the liveness probe. A database outage
   takes an already-running instance out of readiness with HTTP 503 while liveness stays up. Set probe
   timeouts for the deployed environment. The connection and statement limits are configured through
   `DATABASE_CONNECT_TIMEOUT_MS` and `DATABASE_STATEMENT_TIMEOUT_MS`. [PostgreSQL client options](https://node-postgres.com/apis/client)
4. Confirm the startup migration succeeds, readiness returns HTTP 200, and the production OpenAPI
   endpoint returns HTTP 404. If startup fails, inspect the container logs and migration status before
   retrying. Keep the prior image available for application rollback and review migration compatibility
   before reusing it.

```bash
docker compose -f docker/production/docker-compose-production.yml logs --tail=100 app
docker compose -f docker/production/docker-compose-production.yml run --rm --no-deps \
  --entrypoint ./node_modules/.bin/prisma app migrate status
curl -fsS http://localhost:3006/health
curl -fsS http://localhost:3006/health/live
```

## Environment variables

The application fails fast when a required value is missing or has the wrong primitive type. The full
templates are `.env.sample` and `.env.test.sample`.

| Group | Variables |
| --- | --- |
| Runtime | `NODE_ENV`, `SERVER_ADDRESS`, `SERVER_PORT`, `TRUST_PROXY` |
| Documentation | `SWAGGER_DOCS_PATH`, `SWAGGER_PATH`, `SWAGGER_TITLE`, `SWAGGER_DESCRIPTION` |
| Browser access | `CORS_ORIGINS` |
| Throttling | `THROTTLE_TTL_MS`, `THROTTLE_LIMIT` |
| JWT | `JWT_SECRET`, `JWT_ACCESS_EXPIRE`, `JWT_REFRESH_EXPIRE` |
| Database | `DATABASE_CONNECTION_URL`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_PORT`, `DATABASE_HOST`, `DATABASE_POOL_MAX` (optional) |
| Database timeouts | `DATABASE_CONNECT_TIMEOUT_MS` (default 5000), `DATABASE_STATEMENT_TIMEOUT_MS` (default 30000) |
| Test provisioning | `TEST_DATABASE_CONNECTION_URL` (E2E only) |
| Seed | `SEED_ON_BOOT`, `SUPER_USER_*`, `MEMBER_USER_*` |
| Password hashing | `PASSWORD_HASH_MEMORY_COST`, `PASSWORD_HASH_TIME_COST`, `PASSWORD_HASH_PARALLELISM` |
| Nest Observe | `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET`, `OBSERVE_SERVICE_ID` (optional) |

Use positive integer seconds for JWT expirations and a generated secret. The configuration rejects
secrets shorter than 16 characters, invalid ports, and invalid throttling and Argon2 parameters.
`DATABASE_POOL_MAX` caps the `pg` pool at 1–200 connections and defaults to 10.
`CORS_ORIGINS` accepts `*` or a comma-separated list. Production logs a warning for `*`.
Nest Observe is enabled when both credentials are present.
`DATABASE_CONNECTION_URL` is the connection string used by Prisma and the API. Set it
explicitly and keep the individual database settings consistent with it.
`THROTTLE_TTL_MS` is in milliseconds and `THROTTLE_LIMIT` is the number of requests allowed
per route and client IP per window. The default throttling store is local to each process.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm run start:dev` | Development server with Rspack watch and process restart, using `.env.dev` |
| `pnpm run start:dev:swc` | Development watch mode with SWC |
| `pnpm run start:build` | Build with `.env.prod` |
| `pnpm run start:prod` | Run `dist/main.js` with `.env.prod` |
| `pnpm run prisma:generate:dev` | Generate the development Prisma client |
| `pnpm run prisma:migrate:dev` | Create/apply development migrations |
| `pnpm run prisma:studio:dev` | Open Prisma Studio |
| `pnpm run prisma:push:dev` | Push the schema without creating a migration |
| `pnpm run test` | Run all unit and end-to-end tests |
| `pnpm run test:unit` | Run unit tests without a PostgreSQL connection |
| `pnpm run test:e2e` | Run HTTP suites with PostgreSQL |
| `pnpm run test:cov` | Run all tests, enforce coverage thresholds, and create reports |
| `pnpm run typecheck` | Type-check the application, scripts, and tests |
| `pnpm run lint` | Apply oxlint fixes |
| `pnpm run format` | Apply Prettier formatting |
| `pnpm run lint:check` and `pnpm run format:check` | Run CI-style checks without editing files |
| `pnpm run api` | Generate the Axios/TypeScript client from a running development API |

## Testing

Use a dedicated PostgreSQL instance for E2E and set `TEST_DATABASE_CONNECTION_URL` in `.env.test`
to a pre-created database whose name ends with `_test`. The test role needs `CREATEDB` on that
instance. Each suite creates its own database, applies real Prisma migrations, starts the Nest app on
a free loopback port, and drops its database during teardown. Between cases, fixture cleanup verifies
the current database and deletes user rows from that suite's database.

```bash
cp .env.test.sample .env.test
# When using the sample connection settings, create this database once on your test server.
createdb -h localhost -p 5432 -U postgres nest_rest_core_test
pnpm run prisma:generate:test
pnpm run test:unit
pnpm run test:e2e
pnpm run test:cov
```

The generated client under `swagger/` is committed, so a fresh clone can compile and run tests without
starting a separate development server. Regenerate and commit it whenever the HTTP contract changes:

```bash
# terminal 1: start the documented API
pnpm run start:dev

# terminal 2: regenerate the committed client after /docs responds
pnpm run api
```

Public Zod DTOs use `.meta({ id: "ModelName" })` to retain stable OpenAPI component names and
TypeScript exports in the generated client. Keep these IDs stable for existing consumers.

The CI workflow provisions PostgreSQL, checks Swagger regeneration, and runs type checking, lint,
format checks and tests. Coverage measures files under `src/`. HTML and LCOV reports are available
from the `coverage-report` Actions artifact. The global minimums are 85% for statements, functions,
and lines, and 80% for branches. To publish to Codecov, configure the GitHub Actions
secret `CODECOV_TOKEN`. When it is configured, an upload failure fails CI.

## Production readiness notes

- The migration history is consolidated into one initial migration. For existing data from an older
  history, back up the database, verify its schema, and baseline the migration before adopting it.
- Disable boot seeding and replace every sample credential and secret.
- Restrict CORS and configure proxy trust for the exact deployment topology.
- Add issuer/audience JWT claims, key rotation, and a session table if concurrent sessions are required.
- Add refresh-token reuse detection and an access-token revocation strategy where the risk model
  requires immediate logout.
- Add request IDs, structured (JSON) logs and log shipping, metrics/tracing, dependency scanning,
  and automated backups.
- Add account recovery, email verification, MFA, audit logs, and explicit account lockout according
  to product requirements.

## Contributing

1. Create a focused branch.
2. Add or update tests with the change.
3. Run Prisma generation, type checking, linting, and the relevant tests.
4. Use the configured gitmoji/Commitizen convention with `pnpm exec cz`.
5. Open a pull request against `develop` or `main`.

The pre-commit hook runs lint-staged for source JavaScript and TypeScript files. CI validates pull
requests targeting `main` or `develop` and pushes to those branches and `chore/**`.

## License

Released under the [MIT License](LICENSE).

## Author

Arash Alfooneh — [@Arash3f](https://github.com/Arash3f)
