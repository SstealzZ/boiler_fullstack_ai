use axum::Router;

use crate::state::AppState;

pub(crate) mod auth;
mod health;
mod items;

/// Builds the global router. Add `.merge(new_group::router())` to wire up
/// future route groups (users, etc.).
pub fn router() -> Router<AppState> {
    Router::new()
        .merge(health::router())
        .merge(items::router())
        .merge(auth::auth_unlimited_router())
}
