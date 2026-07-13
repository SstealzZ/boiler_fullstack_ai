//! CORS preflight checks (no database required).
//!
//! Exercises the restrictive `build_cors` branch by constructing the app with a
//! non-empty origin list; the permissive branch (empty origins) would allow any
//! method and invalidate these assertions.

use axum::body::Body;
use axum::http::header::{
    ACCESS_CONTROL_ALLOW_METHODS, ACCESS_CONTROL_ALLOW_ORIGIN, ACCESS_CONTROL_REQUEST_HEADERS,
    ACCESS_CONTROL_REQUEST_METHOD, ORIGIN,
};
use axum::http::{HeaderMap, Method, Request, StatusCode};
use tower::ServiceExt;

mod common;

const ALLOWED_ORIGIN: &str = "https://example.test";

async fn preflight(app: axum::Router, origin: &str, method: &str) -> (StatusCode, HeaderMap) {
    let request = Request::builder()
        .method(Method::OPTIONS)
        .uri("/api/items")
        .header(ORIGIN, origin)
        .header(ACCESS_CONTROL_REQUEST_METHOD, method)
        .header(ACCESS_CONTROL_REQUEST_HEADERS, "content-type")
        .body(Body::empty())
        .unwrap();
    let response = app.oneshot(request).await.unwrap();
    (response.status(), response.headers().clone())
}

#[tokio::test]
async fn preflight_allows_put_delete_and_patch() {
    let app = back::app(common::test_state_with_cors(vec![
        ALLOWED_ORIGIN.to_string()
    ]));
    for method in ["PUT", "DELETE", "PATCH"] {
        let (status, headers) = preflight(app.clone(), ALLOWED_ORIGIN, method).await;
        assert!(status.is_success(), "preflight {method} returned {status}");
        let allowed = headers
            .get(ACCESS_CONTROL_ALLOW_METHODS)
            .and_then(|value| value.to_str().ok())
            .unwrap_or_default();
        assert!(
            allowed.contains(method),
            "access-control-allow-methods '{allowed}' is missing {method}"
        );
    }
}

#[tokio::test]
async fn preflight_rejects_disallowed_origin() {
    let app = back::app(common::test_state_with_cors(vec![
        ALLOWED_ORIGIN.to_string()
    ]));
    let (_, headers) = preflight(app, "https://evil.test", "PUT").await;
    assert!(
        headers.get(ACCESS_CONTROL_ALLOW_ORIGIN).is_none(),
        "a disallowed origin must not receive an allow-origin header"
    );
}
