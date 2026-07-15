use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use tower::ServiceExt;

mod common;

/// GET /api/ai/health is mounted and gated behind AuthUser: a request with no
/// bearer token is rejected 401 before reaching back_ai. Runs without
/// DATABASE_URL or a live back_ai (the test AiClient targets an unused port).
#[tokio::test]
async fn ai_health_route_requires_auth() {
    let app = back::app(common::test_state());

    let response = app
        .oneshot(
            Request::builder()
                .uri("/api/ai/health")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();

    assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
}
