use std::time::Duration;

use axum::http::StatusCode;
use reqwest::{Client, ClientBuilder};
use serde::Serialize;

use crate::error::{code, AppError};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(5);
const READ_TIMEOUT: Duration = Duration::from_secs(60);
const INTERNAL_AUTH_HEADER: &str = "X-Internal-Auth";

/// HTTP client for the internal `back_ai` service.
///
/// Built once at startup and cloned cheaply (`reqwest::Client` is `Arc`-backed
/// and connection-pools per host). No total `timeout` is set: a total deadline
/// would abort long Server-Sent-Events streams. `connect_timeout` bounds TCP/TLS
/// setup and `read_timeout` bounds idle gaps between chunks (resetting per read).
#[derive(Clone)]
pub struct AiClient {
    http: Client,
    base_url: String,
    internal_token: String,
}

impl AiClient {
    /// Build the client from the internal base URL and shared secret token.
    ///
    /// # Errors
    /// Returns [`AppError::Internal`] if the TLS backend cannot initialize.
    pub fn new(base_url: String, internal_token: String) -> Result<Self, AppError> {
        let http = ClientBuilder::new()
            .connect_timeout(CONNECT_TIMEOUT)
            .read_timeout(READ_TIMEOUT)
            .tcp_nodelay(true)
            .build()
            .map_err(|e| AppError::Internal(e.into()))?;
        Ok(Self {
            http,
            base_url,
            internal_token,
        })
    }

    /// Forward a JSON body to `path`, attaching the internal auth header.
    ///
    /// The caller inspects the response `Content-Type` to decide between
    /// streaming (`text/event-stream`) and buffered JSON.
    ///
    /// # Errors
    /// Returns [`AppError::UpstreamAi`] on connect/send failure or non-2xx status.
    pub async fn post<B>(&self, path: &str, body: &B) -> Result<reqwest::Response, AppError>
    where
        B: Serialize + Send,
    {
        let url = format!("{}{path}", self.base_url);
        let response = self
            .http
            .post(&url)
            .header(INTERNAL_AUTH_HEADER, &self.internal_token)
            .header(
                reqwest::header::ACCEPT,
                "text/event-stream, application/json",
            )
            .json(body)
            .send()
            .await
            .map_err(map_reqwest_error)?;
        if !response.status().is_success() {
            return Err(map_upstream_status(&response));
        }
        Ok(response)
    }

    /// Forward a GET request to `path` (no body), attaching the internal auth header.
    ///
    /// Intended for buffered-JSON upstream endpoints (`/ai/health`) that never
    /// stream Server-Sent Events.
    ///
    /// # Errors
    /// Returns [`AppError::UpstreamAi`] on connect/send failure or non-2xx status.
    pub async fn get(&self, path: &str) -> Result<reqwest::Response, AppError> {
        let url = format!("{}{path}", self.base_url);
        let response = self
            .http
            .get(&url)
            .header(INTERNAL_AUTH_HEADER, &self.internal_token)
            .header(reqwest::header::ACCEPT, "application/json")
            .send()
            .await
            .map_err(map_reqwest_error)?;
        if !response.status().is_success() {
            return Err(map_upstream_status(&response));
        }
        Ok(response)
    }
}

/// Map a `reqwest::Error` into the API envelope (502 unreachable / 504 timeout).
fn map_reqwest_error(error: reqwest::Error) -> AppError {
    tracing::error!(error = ?error, "upstream AI request failed");
    if error.is_timeout() {
        return AppError::UpstreamAi {
            status: StatusCode::GATEWAY_TIMEOUT,
            code: code::UPSTREAM_TIMEOUT.to_string(),
        };
    }
    AppError::UpstreamAi {
        status: StatusCode::BAD_GATEWAY,
        code: code::UPSTREAM_UNREACHABLE.to_string(),
    }
}

/// Map a non-2xx upstream HTTP status into a 502 envelope.
fn map_upstream_status(response: &reqwest::Response) -> AppError {
    let upstream = response.status();
    tracing::error!(upstream_status = %upstream, url = %response.url(), "upstream AI non-2xx");
    AppError::UpstreamAi {
        status: StatusCode::BAD_GATEWAY,
        code: code::UPSTREAM_UNREACHABLE.to_string(),
    }
}
