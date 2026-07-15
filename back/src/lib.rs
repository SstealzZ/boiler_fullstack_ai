#![deny(clippy::print_stdout, clippy::dbg_macro)]

pub mod ai;
pub mod auth;
pub mod config;
pub mod db;
pub mod error;
pub mod middleware;
pub mod response;
pub mod routes;
pub mod state;

use std::net::SocketAddr;

use axum::Router;
use tracing_subscriber::EnvFilter;

/// Fallback tracing filter when `RUST_LOG` is unset.
const DEFAULT_LOG_LEVEL: &str = "info";

/// The application Router, with the global middleware stack applied.
///
/// Public so integration tests can exercise it without binding a port; callers
/// supply their own [`state::AppState`].
pub fn app(state: state::AppState) -> Router {
    let cors_origins = state.cors_origins();
    let limited = middleware::with_auth_rate_limit(
        routes::auth::auth_limited_router().with_state(state.clone()),
    );
    let standard = routes::router().with_state(state.clone()).merge(limited);
    let standard = middleware::with_global_layers(standard, &cors_origins);
    let ai =
        middleware::with_streaming_layers(routes::ai::router().with_state(state), &cors_origins);
    standard.merge(ai)
}

/// Initialize structured tracing once. Must run before serving requests.
fn init_tracing() {
    let filter =
        EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new(DEFAULT_LOG_LEVEL));
    tracing_subscriber::fmt().with_env_filter(filter).init();
}

/// Starts the axum server with graceful shutdown.
///
/// Loads configuration, initializes tracing, connects the Postgres pool, runs
/// migrations, then binds the configured address.
///
/// # Errors
/// Returns an error if configuration, database, migration, or binding fails.
pub async fn run() -> anyhow::Result<()> {
    let _ = dotenvy::dotenv();
    init_tracing();

    let config = config::Config::from_env()?;
    let pool = db::connect(&config.database_url).await?;
    sqlx::migrate!("./migrations").run(&pool).await?;

    let ai_client = ai::AiClient::new(
        config.back_ai_url.clone(),
        config.back_ai_internal_token.clone(),
    )?;
    let state = state::AppState::new(
        pool,
        config.cors_origins.clone(),
        config.jwt_secret.clone(),
        ai_client,
    );
    let addr = config.socket_addr()?;

    let listener = tokio::net::TcpListener::bind(addr).await?;
    tracing::info!(%addr, "listening");

    axum::serve(
        listener,
        app(state).into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await?;
    Ok(())
}

/// Waits for Ctrl-C (all platforms) or SIGTERM (Unix) for a clean shutdown.
async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install SIGTERM handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}
