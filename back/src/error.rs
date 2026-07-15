use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};

use crate::response::ApiResponse;

/// Stable, machine-readable error codes emitted in the API envelope.
///
/// The frontend resolves these to translated user-facing messages, so the
/// strings here are a public contract: rename only with a coordinated
/// frontend update.
pub mod code {
    /// The requested resource does not exist.
    pub const NOT_FOUND: &str = "error.not_found";
    /// An unexpected server-side failure.
    pub const INTERNAL: &str = "error.internal";
    /// The client has sent too many requests and was rate limited.
    pub const RATE_LIMITED: &str = "error.rate_limited";
    /// Authentication is missing or invalid.
    pub const UNAUTHORIZED: &str = "auth.unauthorized";
    /// The submitted email is malformed.
    pub const INVALID_EMAIL: &str = "auth.invalid_email";
    /// The submitted password is shorter than the minimum length.
    pub const PASSWORD_TOO_SHORT: &str = "auth.password_too_short";
    /// The email is already associated with an account.
    pub const EMAIL_TAKEN: &str = "auth.email_taken";
    /// The internal AI service could not be reached or returned a non-2xx status.
    pub const UPSTREAM_UNREACHABLE: &str = "error.upstream_unreachable";
    /// The internal AI service did not respond in time.
    pub const UPSTREAM_TIMEOUT: &str = "error.upstream_timeout";
}

/// Application-wide error type for route handlers.
///
/// Handlers return `Result<T, AppError>`; [`IntoResponse`] maps each variant
/// to an HTTP status and a client-safe JSON envelope. Internal detail is
/// logged via `tracing` and never sent to the client.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("resource not found")]
    NotFound,

    #[error("bad request: {message}")]
    BadRequest { message: String },

    #[error("unauthorized")]
    Unauthorized,

    #[error("database error")]
    Database(#[from] sqlx::Error),

    #[error("internal error")]
    Internal(#[from] anyhow::Error),

    #[error("upstream AI service error")]
    UpstreamAi { status: StatusCode, code: String },
}

impl AppError {
    /// Map the error to its HTTP status and a client-facing error code.
    fn status_and_message(&self) -> (StatusCode, String) {
        match self {
            Self::NotFound => (StatusCode::NOT_FOUND, code::NOT_FOUND.to_string()),
            Self::BadRequest { message } => (StatusCode::BAD_REQUEST, message.clone()),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, code::UNAUTHORIZED.to_string()),
            Self::Database(error) => {
                tracing::error!(error = ?error, "database error");
                if matches!(error, sqlx::Error::RowNotFound) {
                    (StatusCode::NOT_FOUND, code::NOT_FOUND.to_string())
                } else {
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        code::INTERNAL.to_string(),
                    )
                }
            }
            Self::Internal(error) => {
                tracing::error!(error = %error, "internal error");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    code::INTERNAL.to_string(),
                )
            }
            Self::UpstreamAi { status, code } => (*status, code.clone()),
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = self.status_and_message();
        (status, ApiResponse::<()>::error(message).json()).into_response()
    }
}
