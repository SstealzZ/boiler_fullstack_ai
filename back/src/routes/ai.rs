use axum::body::Body;
use axum::extract::State;
use axum::http::header;
use axum::http::{HeaderName, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::Value;

use crate::auth::extract::AuthUser;
use crate::error::code;
use crate::error::AppError;
use crate::response::ApiResponse;
use crate::state::AppState;

const SSE_CONTENT_TYPE: &str = "text/event-stream";

/// AI proxy routes, mounted under `/api/ai`.
///
/// Registered in [`crate::lib`] under `with_streaming_layers` so Server-Sent
/// events bypass the global timeout and compression layers.
pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/ai/completions", post(proxy_completion))
        .route("/api/ai/completions/sync", post(proxy_completion_sync))
        .route("/api/ai/embeddings", post(proxy_embeddings))
        .route("/api/ai/health", get(proxy_health))
}

/// Forward a JSON body to the internal AI service and proxy the response.
///
/// Server-Sent-Events responses are piped through byte-for-byte; any other
/// content type is buffered and re-wrapped in the standard `ApiResponse` envelope.
async fn proxy_to_ai(state: &AppState, path: &str, body: Value) -> Result<Response, AppError> {
    let upstream = state.ai_client().post(path, &body).await?;
    let content_type = upstream
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("");
    if is_event_stream(content_type) {
        Ok(stream_sse(upstream))
    } else {
        Ok(buffer_json(upstream).await)
    }
}

/// Forward a bodyless GET to the internal AI service and buffer the JSON
/// response into the API envelope. Used by `/ai/health`, which never streams.
async fn proxy_get_to_ai(state: &AppState, path: &str) -> Result<Response, AppError> {
    let upstream = state.ai_client().get(path).await?;
    Ok(buffer_json(upstream).await)
}

/// Build a transparent streaming response from the upstream SSE body.
///
/// `bytes_stream()` yields `Result<Bytes, reqwest::Error>`; `Body::from_stream`
/// accepts it directly because `reqwest::Error` is `Send + Sync + std::error::Error`.
fn stream_sse(upstream: reqwest::Response) -> Response {
    let status = upstream.status();
    let content_type = upstream.headers().get(header::CONTENT_TYPE).cloned();
    let cache_control = upstream.headers().get(header::CACHE_CONTROL).cloned();
    let mut response = Response::new(Body::from_stream(upstream.bytes_stream()));
    *response.status_mut() = status;
    let headers = response.headers_mut();
    if let Some(content_type) = content_type {
        headers.insert(header::CONTENT_TYPE, content_type);
    }
    if let Some(cache_control) = cache_control {
        headers.insert(header::CACHE_CONTROL, cache_control);
    }
    headers.insert(
        HeaderName::from_static("x-accel-buffering"),
        HeaderValue::from_static("no"),
    );
    response
}

/// Buffer the upstream JSON and wrap it in the API envelope.
async fn buffer_json(upstream: reqwest::Response) -> Response {
    match upstream.json::<Value>().await {
        Ok(payload) => ApiResponse::success(payload).json().into_response(),
        Err(error) => {
            tracing::error!(error = ?error, "upstream AI JSON decode failed");
            AppError::UpstreamAi {
                status: StatusCode::BAD_GATEWAY,
                code: code::UPSTREAM_UNREACHABLE.to_string(),
            }
            .into_response()
        }
    }
}

/// Case-insensitive prefix match on a Content-Type, tolerating `; charset=`.
fn is_event_stream(content_type: &str) -> bool {
    content_type
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .eq_ignore_ascii_case(SSE_CONTENT_TYPE)
}

async fn proxy_completion(
    AuthUser { .. }: AuthUser,
    State(state): State<AppState>,
    Json(body): Json<Value>,
) -> Result<Response, AppError> {
    proxy_to_ai(&state, "/ai/completions", body).await
}

async fn proxy_completion_sync(
    AuthUser { .. }: AuthUser,
    State(state): State<AppState>,
    Json(body): Json<Value>,
) -> Result<Response, AppError> {
    proxy_to_ai(&state, "/ai/completions/sync", body).await
}

async fn proxy_embeddings(
    AuthUser { .. }: AuthUser,
    State(state): State<AppState>,
    Json(body): Json<Value>,
) -> Result<Response, AppError> {
    proxy_to_ai(&state, "/ai/embeddings", body).await
}

async fn proxy_health(
    AuthUser { .. }: AuthUser,
    State(state): State<AppState>,
) -> Result<Response, AppError> {
    proxy_get_to_ai(&state, "/ai/health").await
}
