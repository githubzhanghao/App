# Database conventions

This project follows well-known open conventions rather than inventing a one-off style.

## References

1. **[SQL Style Guide](https://www.sqlstyle.guide/)** — snake_case for tables and columns; plural table names; explicit primary keys.
2. **[GitLab database guides](https://docs.gitlab.com/ee/development/database/)** — `created_at` / `updated_at` timestamps on every business table; prefer BIGINT ids; soft deletes only when needed (`deleted_at`).
3. **[Twitter Snowflake](https://github.com/twitter-archive/snowflake)** — 64-bit BIGINT primary keys (`id`) generated as snowflakes (time-ordered, distributed-safe).

## Rules applied here

| Rule | Choice |
|------|--------|
| Primary key | `id BIGINT PRIMARY KEY` (snowflake) |
| Timestamps | `created_at`, `updated_at` (UTC, ISO-8601 text or datetime) |
| Soft delete | Optional `deleted_at`; used on tenants when “停用” is reversible archive |
| Naming | snake_case tables & columns; plural nouns (`tenants`, `queue_tickets`) |
| Multi-tenant | Every store-scoped table has `tenant_id`; queries always filter by it |
| Money | Integer **cents** (`amount_cents`) — avoid float |
| Booleans | `INTEGER` 0/1 in SQLite; treat as boolean in app layer |
| No duplicates | One table per entity (e.g. single `users`, single `memberships`) |

## Tenant isolation

- `tenants` ≈ one physical store (MVP: one row per shop).
- Staff, memberships, queue tickets, ledger rows, and store packages all carry `tenant_id`.
- SaaS admins (`saas_admins`) are platform-level and have no `tenant_id`.
