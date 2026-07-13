use axum::extract::FromRequestParts;
use axum::http::header::AUTHORIZATION;
use axum::http::request::Parts;

use crate::auth::token::{verify_access, Claims};
use crate::error::AppError;
use crate::state::AppState;

/// Authenticated principal extracted from a valid `Authorization: Bearer` header.
///
/// Add `AuthUser` to a handler's arguments to require a valid access token:
/// the request never reaches the handler body when verification fails.
#[derive(Debug, Clone, Copy)]
pub struct AuthUser {
    /// Authenticated user id taken from the access-token `sub` claim.
    pub id: uuid::Uuid,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    /// Extract and verify the bearer token from the request headers.
    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let header = parts
            .headers
            .get(AUTHORIZATION)
            .and_then(|value| value.to_str().ok())
            .ok_or(AppError::Unauthorized)?;
        let token = header
            .strip_prefix("Bearer ")
            .ok_or(AppError::Unauthorized)?;
        let Claims { sub, .. } = verify_access(token, state.jwt_keys())?;
        Ok(AuthUser { id: sub })
    }
}
