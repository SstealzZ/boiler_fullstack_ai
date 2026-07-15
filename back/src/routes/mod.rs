use axum::Router;

use crate::state::AppState;

pub(crate) mod ai;
pub(crate) mod auth;
mod health;
mod items;

/// Builds the global router. Add `.merge(new_group::router())` to wire up
/// future route groups (users, etc.).
///
/// The AI proxy group is intentionally NOT merged here: it is mounted in
/// `app()` under `with_streaming_layers` so its Server-Sent-Events responses
/// bypass the global request timeout and compression layers.
pub fn router() -> Router<AppState> {
    Router::new()
        .merge(health::router())
        .merge(items::router())
        .merge(auth::auth_unlimited_router())
}
