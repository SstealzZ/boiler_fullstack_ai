use std::time::Duration;

use axum::extract::Request;
use axum::http::header;
use axum::http::{HeaderName, HeaderValue, Method, StatusCode};
use axum::middleware::{from_fn, Next};
use axum::response::{IntoResponse, Response};
use axum::Router;
use tower_governor::governor::GovernorConfigBuilder;
use tower_governor::key_extractor::SmartIpKeyExtractor;
use tower_governor::GovernorLayer;
use tower_http::compression::CompressionLayer;
use tower_http::cors::CorsLayer;
use tower_http::set_header::SetResponseHeaderLayer;
use tower_http::timeout::TimeoutLayer;
use tower_http::trace::TraceLayer;

use crate::error::code;
use crate::response::ApiResponse;

/// Per-request timeout applied to the whole HTTP exchange, in seconds.
const REQUEST_TIMEOUT_SECS: u64 = 30;

const NO_SNIFF: HeaderValue = HeaderValue::from_static("nosniff");
const REFERRER_STRICT: HeaderValue = HeaderValue::from_static("strict-origin-when-cross-origin");
const PERMISSIONS_POLICY_VALUE: HeaderValue =
    HeaderValue::from_static("camera=(), microphone=(), geolocation=()");
const FRAME_DENY: HeaderValue = HeaderValue::from_static("DENY");
const FRAME_ANCESTORS_NONE: HeaderValue = HeaderValue::from_static("frame-ancestors 'none'");

/// Attach the global middleware stack to `router`.
///
/// Layers are applied outer-to-inner: tracing wraps the exchange first, then
/// CORS, then compression, with the request timeout closest to the handler.
/// The security headers are applied last so they ride on every response.
///
/// `HSTS` (`Strict-Transport-Security`) is intentionally not set here: it is
/// only honored over HTTPS and belongs on the TLS-terminating edge (reverse
/// proxy / CDN) in front of this API, not on the plain-HTTP origin it serves.
pub fn with_global_layers(router: Router, cors_origins: &[String]) -> Router {
    let router = router
        .layer(TraceLayer::new_for_http())
        .layer(build_cors(cors_origins))
        .layer(CompressionLayer::new())
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            Duration::from_secs(REQUEST_TIMEOUT_SECS),
        ));
    with_security_headers(router)
}

/// Attach the global stack minus the request timeout and compression layer.
///
/// Long Server-Sent-Events streams must bypass the total-exchange
/// [`TimeoutLayer`] (which would abort them mid-event) and [`CompressionLayer`]
/// (which buffers output and defeats real-time push). Tracing, CORS, and the
/// security headers still apply.
pub fn with_streaming_layers(router: Router, cors_origins: &[String]) -> Router {
    let router = router
        .layer(TraceLayer::new_for_http())
        .layer(build_cors(cors_origins));
    with_security_headers(router)
}

/// Apply the shared set of security response headers.
fn with_security_headers(router: Router) -> Router {
    router
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("x-content-type-options"),
            NO_SNIFF,
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("referrer-policy"),
            REFERRER_STRICT,
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("permissions-policy"),
            PERMISSIONS_POLICY_VALUE,
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("x-frame-options"),
            FRAME_DENY,
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("content-security-policy"),
            FRAME_ANCESTORS_NONE,
        ))
}

fn build_cors(cors_origins: &[String]) -> CorsLayer {
    if cors_origins.is_empty() {
        return CorsLayer::permissive();
    }

    let origins: Vec<HeaderValue> = cors_origins
        .iter()
        .filter_map(|origin| origin.trim().parse().ok())
        .collect();
    CorsLayer::new()
        .allow_origin(origins)
        .allow_credentials(true)
        .allow_headers([header::CONTENT_TYPE, header::AUTHORIZATION])
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
        ])
}

/// Maximum credential submissions (login or register) per second, per client IP.
const AUTH_RATE_LIMIT_PER_SECOND: u64 = 5;
/// Credential-submission burst capacity (token bucket) per client IP.
const AUTH_RATE_LIMIT_BURST: u32 = 10;

/// Reshape any governor 429 into the API envelope so the client receives the
/// translatable `error.rate_limited` code instead of the governor's default body.
async fn rewrite_rate_limited(req: Request, next: Next) -> Response {
    let response = next.run(req).await;
    if response.status() == StatusCode::TOO_MANY_REQUESTS {
        return (
            StatusCode::TOO_MANY_REQUESTS,
            ApiResponse::<()>::error(code::RATE_LIMITED).json(),
        )
            .into_response();
    }
    response
}

/// Apply per-IP rate limiting to the auth credential routes.
///
/// `SmartIpKeyExtractor` honors `Forwarded` / `X-Forwarded-For` / `X-Real-IP`
/// and falls back to the peer address, so limiting works behind a reverse
/// proxy that sets those headers. The shared governor config is built once and
/// reused; `run()` serves via `into_make_service_with_connect_info` so the peer
/// address is available when no forwarding header is present.
pub fn with_auth_rate_limit(router: Router) -> Router {
    let config = GovernorConfigBuilder::default()
        .key_extractor(SmartIpKeyExtractor)
        .per_second(AUTH_RATE_LIMIT_PER_SECOND)
        .burst_size(AUTH_RATE_LIMIT_BURST)
        .finish()
        .expect("governor config is statically valid");
    router
        .layer(GovernorLayer::new(config))
        .layer(from_fn(rewrite_rate_limited))
}
