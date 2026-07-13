use axum::Json;
use serde::Serialize;

/// Consistent JSON envelope for every API response.
///
/// On success `success` is `true` and `data` carries the payload; on error
/// `success` is `false` and `error` carries a client-safe message.
#[derive(Debug, Serialize)]
pub struct ApiResponse<T: Serialize> {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<T>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

impl<T: Serialize> ApiResponse<T> {
    /// Build a success envelope wrapping `data`.
    pub fn success(data: T) -> Self {
        Self {
            success: true,
            data: Some(data),
            error: None,
        }
    }

    /// Build an error envelope with a client-safe `message`.
    pub fn error(message: impl Into<String>) -> Self {
        Self {
            success: false,
            data: None,
            error: Some(message.into()),
        }
    }

    /// Wrap the envelope in an axum `Json` responder.
    pub fn json(self) -> Json<Self> {
        Json(self)
    }
}
