//! Database-backed integration tests for the `/api/auth/*` endpoints.
//!
//! Each test auto-skips when `DATABASE_URL` is unset, mirroring the pattern in
//! `tests/items.rs`, so the suite stays green on a checkout without Postgres.

use axum::body::{to_bytes, Body};
use axum::http::header::{AUTHORIZATION, CONTENT_TYPE, COOKIE};
use axum::http::{HeaderMap, Request, StatusCode};
use serde_json::Value;
use tower::ServiceExt;

mod common;

/// Drive a JSON request through the app and return status, parsed body, and headers.
async fn request(
    app: axum::Router,
    method: &str,
    uri: &str,
    body: Option<Value>,
    cookie: Option<&str>,
    bearer: Option<&str>,
) -> (StatusCode, Value, HeaderMap) {
    let mut builder = Request::builder().method(method).uri(uri);
    if let Some(bearer) = bearer {
        builder = builder.header(AUTHORIZATION, format!("Bearer {bearer}"));
    }
    if let Some(cookie) = cookie {
        builder = builder.header(COOKIE, cookie);
    }
    builder = builder.header("x-forwarded-for", "127.0.0.1");
    let request = match body {
        Some(value) => builder
            .header(CONTENT_TYPE, "application/json")
            .body(Body::from(value.to_string()))
            .unwrap(),
        None => builder.body(Body::empty()).unwrap(),
    };
    let response = app.oneshot(request).await.unwrap();
    let status = response.status();
    let headers = response.headers().clone();
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    let parsed = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).unwrap()
    };
    (status, parsed, headers)
}

#[tokio::test]
async fn register_me_refresh_logout_flow() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let email = format!("user-{}@test.local", uuid::Uuid::new_v4());
    let creds = serde_json::json!({ "email": email, "password": "supersecret" });

    let (status, body, headers) = request(
        app.clone(),
        "POST",
        "/api/auth/register",
        Some(creds),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["success"], true);
    let access = body["data"]["access_token"].as_str().unwrap().to_string();
    let refresh = common::extract_cookie_value(&headers, "refresh_token").unwrap();

    let (status, body, _) = request(
        app.clone(),
        "GET",
        "/api/auth/me",
        None,
        None,
        Some(&access),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["data"]["email"], email);

    let (status, body, headers) = request(
        app.clone(),
        "POST",
        "/api/auth/refresh",
        None,
        Some(&format!("refresh_token={refresh}")),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let rotated = common::extract_cookie_value(&headers, "refresh_token").unwrap();
    assert_ne!(rotated, refresh);
    let _ = body;

    let (status, _, _) = request(
        app.clone(),
        "POST",
        "/api/auth/refresh",
        None,
        Some(&format!("refresh_token={refresh}")),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let (status, _, _) = request(
        app.clone(),
        "POST",
        "/api/auth/logout",
        None,
        Some(&format!("refresh_token={rotated}")),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    let (status, _, _) = request(
        app,
        "POST",
        "/api/auth/refresh",
        None,
        Some(&format!("refresh_token={rotated}")),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn register_rejects_duplicate_email() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let email = format!("dup-{}@test.local", uuid::Uuid::new_v4());
    let creds = serde_json::json!({ "email": email, "password": "supersecret" });

    let (status, _, _) = request(
        app.clone(),
        "POST",
        "/api/auth/register",
        Some(creds.clone()),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    let (status, body, _) =
        request(app, "POST", "/api/auth/register", Some(creds), None, None).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["success"], false);
}

#[tokio::test]
async fn register_rejects_short_password() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let creds = serde_json::json!({ "email": "short@test.local", "password": "x" });
    let (status, _, _) = request(app, "POST", "/api/auth/register", Some(creds), None, None).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn login_rejects_bad_credentials() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let unknown = serde_json::json!({ "email": "missing@test.local", "password": "supersecret" });
    let (status, _, _) = request(
        app.clone(),
        "POST",
        "/api/auth/login",
        Some(unknown),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    let email = format!("ok-{}@test.local", uuid::Uuid::new_v4());
    let register = serde_json::json!({ "email": email, "password": "supersecret" });
    let (status, _, _) = request(
        app.clone(),
        "POST",
        "/api/auth/register",
        Some(register),
        None,
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    let wrong = serde_json::json!({ "email": email, "password": "definitely-wrong" });
    let (status, _, _) = request(app, "POST", "/api/auth/login", Some(wrong), None, None).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn me_without_token_returns_401() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let (status, _, _) = request(app, "GET", "/api/auth/me", None, None, None).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn refresh_without_cookie_returns_401() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let (status, _, _) = request(app, "POST", "/api/auth/refresh", None, None, None).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn logout_without_cookie_is_ok() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let (status, _, _) = request(app, "POST", "/api/auth/logout", None, None, None).await;
    assert_eq!(status, StatusCode::OK);
}

#[tokio::test]
async fn refresh_reuse_revokes_entire_family() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let email = format!("family-{}@test.local", uuid::Uuid::new_v4());
    let creds = serde_json::json!({ "email": email, "password": "supersecret" });

    let (_, _, headers) = request(
        app.clone(),
        "POST",
        "/api/auth/register",
        Some(creds),
        None,
        None,
    )
    .await;
    let r0 = common::extract_cookie_value(&headers, "refresh_token").unwrap();

    let (_, _, headers) = request(
        app.clone(),
        "POST",
        "/api/auth/refresh",
        None,
        Some(&format!("refresh_token={r0}")),
        None,
    )
    .await;
    let r1 = common::extract_cookie_value(&headers, "refresh_token").unwrap();

    let (_, _, headers) = request(
        app.clone(),
        "POST",
        "/api/auth/refresh",
        None,
        Some(&format!("refresh_token={r1}")),
        None,
    )
    .await;
    let r2 = common::extract_cookie_value(&headers, "refresh_token").unwrap();

    // Replaying the already-rotated r0 triggers reuse detection, which revokes
    // every token sharing the family before returning 401.
    let (status, _, _) = request(
        app.clone(),
        "POST",
        "/api/auth/refresh",
        None,
        Some(&format!("refresh_token={r0}")),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);

    // Every sibling in the family is now dead, including the newest token.
    let (status, _, _) = request(
        app.clone(),
        "POST",
        "/api/auth/refresh",
        None,
        Some(&format!("refresh_token={r1}")),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
    let (status, _, _) = request(
        app,
        "POST",
        "/api/auth/refresh",
        None,
        Some(&format!("refresh_token={r2}")),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED);
}

/// Mirrors `AUTH_RATE_LIMIT_BURST` in `back/src/middleware.rs`; kept in sync manually.
const RATE_LIMIT_BURST: usize = 10;

#[tokio::test]
async fn login_is_rate_limited_after_burst() {
    let Some(app) = common::db_app().await else {
        return;
    };
    let creds = serde_json::json!({ "email": "limit-@test.local", "password": "supersecret" });

    let mut saw_rate_limit = false;
    for _ in 0..(RATE_LIMIT_BURST + 5) {
        let (status, body, _) = request(
            app.clone(),
            "POST",
            "/api/auth/login",
            Some(creds.clone()),
            None,
            None,
        )
        .await;
        if status == StatusCode::TOO_MANY_REQUESTS {
            assert_eq!(body["error"], "error.rate_limited");
            saw_rate_limit = true;
            break;
        }
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }
    assert!(
        saw_rate_limit,
        "login was not rate limited after the configured burst"
    );

    // Refresh lives on the unlimited router, so the same IP must not be throttled there.
    let (status, _, _) = request(app, "POST", "/api/auth/refresh", None, None, None).await;
    assert_ne!(status, StatusCode::TOO_MANY_REQUESTS);
}
