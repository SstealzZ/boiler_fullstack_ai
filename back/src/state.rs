use std::sync::Arc;

use chrono::Duration;
use sqlx::PgPool;

use crate::auth::token::{JwtKeys, ACCESS_TOKEN_TTL_SECS};

/// Shared application state cloned cheaply into every request via `Arc`.
#[derive(Clone)]
pub struct AppState {
    inner: Arc<AppStateInner>,
}

struct AppStateInner {
    pool: PgPool,
    cors_origins: Vec<String>,
    jwt_keys: JwtKeys,
    access_ttl: Duration,
    ai_client: crate::ai::AiClient,
}

impl AppState {
    /// Build state from a connected pool, the configured CORS origins, and the
    /// JWT signing secret.
    ///
    /// # Arguments
    /// * `pool` - A connected Postgres connection pool.
    /// * `cors_origins` - Allowed CORS origins, consumed by the middleware.
    /// * `jwt_secret` - HMAC secret used to sign and verify access tokens.
    pub fn new(
        pool: PgPool,
        cors_origins: Vec<String>,
        jwt_secret: String,
        ai_client: crate::ai::AiClient,
    ) -> Self {
        Self {
            inner: Arc::new(AppStateInner {
                pool,
                cors_origins,
                jwt_keys: JwtKeys::from_secret(jwt_secret.as_bytes()),
                access_ttl: Duration::seconds(ACCESS_TOKEN_TTL_SECS),
                ai_client,
            }),
        }
    }

    /// Borrow the shared database pool.
    pub fn pool(&self) -> &PgPool {
        &self.inner.pool
    }

    /// Return a clone of the configured CORS origins.
    pub fn cors_origins(&self) -> Vec<String> {
        self.inner.cors_origins.clone()
    }

    /// Borrow the JWT signing and verification keys.
    pub fn jwt_keys(&self) -> &JwtKeys {
        &self.inner.jwt_keys
    }

    /// Return the access-token lifetime.
    pub fn access_ttl(&self) -> Duration {
        self.inner.access_ttl
    }

    /// Borrow the internal AI-service HTTP client.
    pub fn ai_client(&self) -> &crate::ai::AiClient {
        &self.inner.ai_client
    }
}
