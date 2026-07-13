use axum::extract::State;
use axum::{routing::get, Json, Router};
use serde::Serialize;
use sqlx::FromRow;

use crate::error::AppError;
use crate::response::ApiResponse;
use crate::state::AppState;

/// Default and maximum number of rows returned by `GET /api/items`.
const DEFAULT_ITEM_LIMIT: i64 = 50;

pub fn router() -> Router<AppState> {
    Router::new().route("/api/items", get(list_items))
}

#[derive(Debug, FromRow, Serialize)]
pub struct Item {
    pub id: uuid::Uuid,
    pub name: String,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

/// `GET /api/items` -> 200 OK + envelope wrapping the most recent items.
///
/// # Errors
/// Returns [`AppError::Database`] (500) if the query fails.
async fn list_items(
    State(state): State<AppState>,
) -> Result<Json<ApiResponse<Vec<Item>>>, AppError> {
    let items: Vec<Item> = sqlx::query_as::<_, Item>(
        "SELECT id, name, created_at FROM items ORDER BY created_at DESC LIMIT $1",
    )
    .bind(DEFAULT_ITEM_LIMIT)
    .fetch_all(state.pool())
    .await?;
    Ok(Json(ApiResponse::success(items)))
}
