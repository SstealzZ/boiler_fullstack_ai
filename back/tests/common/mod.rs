#![allow(dead_code)]

use axum::http::header::SET_COOKIE;
use axum::http::HeaderMap;
use back::ai::AiClient;
use back::state::AppState;

/// JWT signing secret reused across tests; never used outside the test binary.
const TEST_JWT_SECRET: &str = "test-secret-not-for-production-do-not-use-32+chars";

/// Build an [`AppState`] with explicit CORS origins, backed by a lazily-connected
/// pool that is never used. Lets pool-free routes (such as `/health`) run in
/// tests with no live database, and exercises the restrictive CORS branch.
pub fn test_state_with_cors(cors_origins: Vec<String>) -> AppState {
    let pool = sqlx::postgres::PgPoolOptions::new()
        .connect_lazy("postgres://test:test@127.0.0.1:1/test")
        .expect("lazy pool must construct");
    AppState::new(
        pool,
        cors_origins,
        TEST_JWT_SECRET.to_string(),
        test_ai_client(),
    )
}

/// Build an `AiClient` pointed at an unused port so proxy routes fail fast in tests.
fn test_ai_client() -> AiClient {
    AiClient::new(
        "http://127.0.0.1:1/".to_string(),
        "test-internal-token".to_string(),
    )
    .expect("ai client must construct")
}

/// Build an [`AppState`] with no CORS origins (permissive mode).
pub fn test_state() -> AppState {
    test_state_with_cors(Vec::new())
}

/// Build a router wired to a live pool when `DATABASE_URL` is set; otherwise
/// `None` so database-backed tests skip gracefully.
pub async fn db_app() -> Option<axum::Router> {
    db_app_with_cors(Vec::new()).await
}

/// Build a router with explicit CORS origins wired to a live pool when
/// `DATABASE_URL` is set; otherwise `None` so database-backed tests skip.
pub async fn db_app_with_cors(cors_origins: Vec<String>) -> Option<axum::Router> {
    let url = std::env::var("DATABASE_URL").ok()?;
    let pool = sqlx::postgres::PgPoolOptions::new()
        .max_connections(2)
        .connect(&url)
        .await
        .ok()?;
    sqlx::migrate!("./migrations").run(&pool).await.ok()?;
    Some(back::app(AppState::new(
        pool,
        cors_origins,
        TEST_JWT_SECRET.to_string(),
        test_ai_client(),
    )))
}

/// Extract the value of cookie `name` from the first matching `Set-Cookie` header.
pub fn extract_cookie_value(headers: &HeaderMap, name: &str) -> Option<String> {
    let prefix = format!("{name}=");
    for header in headers.get_all(SET_COOKIE).iter() {
        let Ok(raw) = header.to_str() else {
            continue;
        };
        if let Some(rest) = raw.strip_prefix(&prefix) {
            return rest.split(';').next().map(str::to_string);
        }
    }
    None
}
