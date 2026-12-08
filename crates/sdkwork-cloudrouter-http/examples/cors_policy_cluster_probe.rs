//! Manual cluster probe for the admin-managed CORS policy.
//!
//! Proves the property a multi-instance deployment relies on: a save committed in
//! one process is applied by **every** instance that is listening, without a
//! restart and without waiting for the cache TTL.
//!
//! It only touches a `cors_smoke` schema, so it never changes a deployment's
//! policy row.
//!
//! ```text
//! export SDKWORK_CORS_SMOKE_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/db
//!
//! CORS_PROBE_MODE=seed   cargo run -p sdkwork-cloudrouter-http --example cors_policy_cluster_probe
//! CORS_PROBE_MODE=watch CORS_PROBE_LABEL=instance-a cargo run -q -p sdkwork-cloudrouter-http --example cors_policy_cluster_probe &
//! CORS_PROBE_MODE=watch CORS_PROBE_LABEL=instance-b cargo run -q -p sdkwork-cloudrouter-http --example cors_policy_cluster_probe &
//! sleep 1
//! CORS_PROBE_MODE=update cargo run -p sdkwork-cloudrouter-http --example cors_policy_cluster_probe
//! ```
//!
//! Both watchers must print `applied` and exit successfully.

use std::time::Duration;

use sdkwork_cloudrouter_http::{
    ensure_cors_policy_change_listener, CloudRouterCorsPolicySource, CORS_POLICY_CHANGE_CHANNEL,
};
use sdkwork_web_core::CorsPolicy;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use sqlx::{Executor, PgPool};

const SCHEMA: &str = "cors_smoke";

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let url = std::env::var("SDKWORK_CORS_SMOKE_DATABASE_URL")
        .map_err(|_| "SDKWORK_CORS_SMOKE_DATABASE_URL must point at a PostgreSQL database")?;
    let label = std::env::var("CORS_PROBE_LABEL").unwrap_or_else(|_| "probe".to_owned());
    let mode = std::env::var("CORS_PROBE_MODE").unwrap_or_else(|_| "watch".to_owned());

    let options: PgConnectOptions = url.parse()?;
    let options = options.options([("search_path", SCHEMA)]);
    let pool = PgPoolOptions::new()
        .max_connections(2)
        .connect_with(options)
        .await?;
    ensure_schema(&pool).await?;

    match mode.as_str() {
        "seed" => {
            sqlx::query("DELETE FROM cors_smoke.stg_cors_policy")
                .execute(&pool)
                .await?;
            sqlx::query(
                "INSERT INTO cors_smoke.stg_cors_policy \
                 (id, tenant_id, environment, allowed_origins, version) \
                 VALUES (1, '0', 'production', '[\"https://seed.example.com\"]'::jsonb, 1)",
            )
            .execute(&pool)
            .await?;
            println!("{label}: seeded");
        }
        "update" => {
            sqlx::query(
                "UPDATE cors_smoke.stg_cors_policy \
                 SET allowed_origins = '[\"https://cluster.example.com\"]'::jsonb, \
                     version = version + 1, updated_at = NOW() \
                 WHERE tenant_id = '0' AND environment = 'production'",
            )
            .execute(&pool)
            .await?;
            sqlx::query("SELECT pg_notify($1, $2)")
                .bind(CORS_POLICY_CHANGE_CHANNEL)
                .bind("2")
                .execute(&pool)
                .await?;
            println!("{label}: updated");
        }
        _ => {
            ensure_cors_policy_change_listener(pool.clone());
            let source = CloudRouterCorsPolicySource::new(
                CorsPolicy::default(),
                "production".to_owned(),
                pool.clone(),
            );
            for _ in 0..60 {
                let origins = source.effective_policy().await.allowed_origins();
                println!("{label}: {origins:?}");
                if origins
                    .iter()
                    .any(|origin| origin == "https://cluster.example.com")
                {
                    println!("{label}: applied");
                    return Ok(());
                }
                tokio::time::sleep(Duration::from_millis(200)).await;
            }
            return Err(format!("{label}: timed out waiting for the notified policy").into());
        }
    }
    Ok(())
}

async fn ensure_schema(pool: &PgPool) -> Result<(), sqlx::Error> {
    pool.execute("CREATE SCHEMA IF NOT EXISTS cors_smoke")
        .await?;
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS cors_smoke.stg_cors_policy (\
           id BIGINT PRIMARY KEY, tenant_id TEXT NOT NULL, environment TEXT NOT NULL, \
           allow_all_origins BOOLEAN NOT NULL DEFAULT FALSE, \
           allowed_origins JSONB NOT NULL DEFAULT '[]'::jsonb, \
           allowed_methods JSONB NOT NULL DEFAULT '[]'::jsonb, \
           allowed_headers JSONB NOT NULL DEFAULT '[]'::jsonb, \
           expose_headers JSONB NOT NULL DEFAULT '[]'::jsonb, \
           max_age_seconds INTEGER, \
           allow_private_network BOOLEAN NOT NULL DEFAULT FALSE, \
           allow_credentials BOOLEAN NOT NULL DEFAULT TRUE, \
           version BIGINT NOT NULL DEFAULT 1, \
           updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), \
           UNIQUE (tenant_id, environment))",
    )
    .execute(pool)
    .await?;
    Ok(())
}
