use std::time::Duration;

use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;

/// Maximum number of concurrent Postgres connections held by the pool.
const MAX_CONNECTIONS: u32 = 10;

/// Time to wait when acquiring a connection before giving up, in seconds.
const ACQUIRE_TIMEOUT_SECS: u64 = 3;

/// Connect to Postgres and build a ready-to-use connection pool.
///
/// # Arguments
/// * `database_url` - A libpq-style connection string.
///
/// # Errors
/// Returns [`sqlx::Error`] if the pool cannot connect to the database.
pub async fn connect(database_url: &str) -> Result<PgPool, sqlx::Error> {
    let pool = PgPoolOptions::new()
        .max_connections(MAX_CONNECTIONS)
        .acquire_timeout(Duration::from_secs(ACQUIRE_TIMEOUT_SECS))
        .connect(database_url)
        .await?;
    tracing::info!(max_connections = MAX_CONNECTIONS, "postgres pool connected");
    Ok(pool)
}
