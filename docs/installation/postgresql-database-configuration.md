# SDKWork Cloud Router PostgreSQL Configuration

SDKWork Cloud Router uses PostgreSQL for explicit product server development and
production service deployments. Integrated development (`pnpm dev`,
aliases `pnpm dev` and `pnpm dev:server`) uses PostgreSQL by default.
Gateway-backed desktop client commands go through `sdkwork-api-cloud-gateway`;
desktop/runtime local user data remains SQLite by default.

SDKWork Cloud Router supports two PostgreSQL configuration paths:

- Integrated and explicit product server development: `pnpm dev`
  (aliases `pnpm dev`, `pnpm dev:server`) and `pnpm dev:server:postgres` use the
  local PostgreSQL profile from `config/host/postgres.env` when present, otherwise
  `config/host/postgres.env.example` for the Cloud Router backend service runtime. SQLite
  is not a product server profile. Gateway-backed client commands
  (`pnpm dev:desktop`, `pnpm dev:desktop`, and `pnpm dev:desktop`) do
  not start the product backend service.
- Production environment: do not use `config/host/postgres.env`. Use the protected runtime TOML file, process override file, and secret files from the OS-specific release layout.

The development profile intentionally uses split fields instead of a full
connection URL so every application in the SDKWork app stack has the same
integration shape. At explicit product server startup, the dev launcher
assembles the split fields into the runtime-standard
`SDKWORK_DATABASE_URL` and passes that to the Rust services. This does not
change the desktop package default: the desktop local data profile stores
SQLite under `~/.sdkwork/router/data/cloudrouter.sqlite` or
`%USERPROFILE%/.sdkwork/router/data/cloudrouter.sqlite` on Windows. The explicit
SQLite entrypoint is `pnpm dev:desktop:sqlite` and remains client-local.

Workspace desktop development commands are gateway-backed client commands; they
do not start a product backend service. Packaged desktop runtime and
desktop local data profile stores SQLite under `~/.sdkwork/router/data/cloudrouter.sqlite`.

## Release Runtime Paths

| Target | Runtime TOML | Process overrides | Secret/config root | Data directory | Log directory |
| --- | --- | --- | --- | --- | --- |
| Ubuntu/Linux service | `/etc/sdkwork/router/config.toml` | `/etc/sdkwork/router/cloudrouter.env` | `/etc/sdkwork/router` | `/var/lib/sdkwork/router` | `/var/log/sdkwork/router` |
| Linux private runtime assets | N/A | N/A | `/usr/lib/sdkwork/router` for private binaries and portal assets | `/var/lib/sdkwork/router` | `/var/log/sdkwork/router` |
| Linux archive/container root | config is mounted or generated from package template | host/platform managed | `/opt/sdkwork/router` package root | mounted or `/var/lib/sdkwork/router` | mounted or `/var/log/sdkwork/router` |
| Linux desktop | `~/.sdkwork/router/config/config.toml` | user process env only | user profile | `~/.sdkwork/router/data` | user/runtime log location |
| Windows service | `%ProgramData%/sdkwork/router/config.toml` | service process env | `%ProgramData%/sdkwork/router` | `%ProgramData%/sdkwork/router/Data` | service log sink |
| Windows desktop | `%USERPROFILE%/.sdkwork/router/config/config.toml` | user process env | user profile | `%USERPROFILE%/.sdkwork/router/data` | user log sink |
| macOS service | `/Library/Application Support/sdkwork/router/config.toml` | launchd environment | `/Library/Application Support/sdkwork/router` | `/Library/Application Support/sdkwork/router` | `/var/log/sdkwork/router` |
| macOS desktop | `~/.sdkwork/router/config/config.toml` | user process env | user profile | `~/.sdkwork/router/data` | user log sink |

Guides:

- [Development PostgreSQL configuration](./postgresql-development.md)
- [Production PostgreSQL configuration](./postgresql-production.md)

Desktop/runtime local user data remains SQLite by default. Use desktop packages
when validating single-machine local data behavior; there is no product-server
SQLite entrypoint — every server runtime is PostgreSQL-only and fails closed
on a `sqlite:` URL (PRD §3, TECH_ARCHITECTURE §2).

Configuration precedence in development:

1. `SDKWORK_DATABASE_URL`
2. Split fields: `SDKWORK_DATABASE_ENGINE`, `SDKWORK_DATABASE_HOST`, `SDKWORK_DATABASE_PORT`, `SDKWORK_DATABASE_NAME`, `SDKWORK_DATABASE_USERNAME`, `SDKWORK_DATABASE_PASSWORD`, and `SDKWORK_DATABASE_SSL_MODE`
3. Default local PostgreSQL dev database
4. The client-local desktop overlay (`pnpm dev:desktop:sqlite`), which passes
   `--database-url sqlite://target/dev/cloudrouter.sqlite` to the desktop
   workspace only; it never starts a server process and never substitutes for
   the PostgreSQL server authority

Use the default local PostgreSQL profile for normal development, and use split fields for customized `config/host/postgres.env` files. Use `SDKWORK_DATABASE_URL` only as an explicit temporary override.
